import { type Alert, evaluateAlerts, ok, type Result } from '@nido/domain';
import type { Clock } from '../shared/clock';
import type { DataError } from '../shared/errors';
import { buildHouseholdSnapshot, type HouseholdData } from './household-snapshot';

export interface StoredAlert extends Alert {
  readonly id: string;
}

export interface PushTarget {
  readonly id: string;
  readonly userId: string;
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

export interface PushMessage {
  readonly title: string;
  readonly body: string;
  readonly url: string;
  readonly tag: string;
}

/** `gone`: el navegador ya no acepta avisos en esa suscripción y hay que borrarla. */
export type PushDelivery = 'sent' | 'gone' | 'failed';

export interface AlertsJobPorts {
  readonly clock: Clock;
  readonly listHouseholdIds: () => Promise<Result<string[], DataError>>;
  readonly loadHouseholdData: (householdId: string) => Promise<Result<HouseholdData, DataError>>;
  /** Guarda los avisos nuevos (los repetidos se ignoran por su clave) y devuelve solo los nuevos. */
  readonly saveNewAlerts: (
    householdId: string,
    alerts: readonly Alert[],
  ) => Promise<Result<StoredAlert[], DataError>>;
  readonly pushTargets: (householdId: string) => Promise<Result<PushTarget[], DataError>>;
  readonly sendPush: (target: PushTarget, message: PushMessage) => Promise<PushDelivery>;
  readonly removePushTarget: (id: string) => Promise<void>;
  readonly markPushed: (alertIds: readonly string[]) => Promise<void>;
}

export interface AlertsJobReport {
  readonly households: number;
  readonly newAlerts: number;
  readonly pushesSent: number;
}

const ALERTS_URL = '/avisos';

/** Tarea programada (cada 15 min): revisa las reglas de cada hogar y avisa lo nuevo por push. */
export class RunAlertsJob {
  constructor(private readonly ports: AlertsJobPorts) {}

  async execute(): Promise<Result<AlertsJobReport, DataError>> {
    const households = await this.ports.listHouseholdIds();
    if (!households.ok) return households;
    const today = this.ports.clock.today();
    let newAlerts = 0;
    let pushesSent = 0;

    for (const householdId of households.value) {
      const data = await this.ports.loadHouseholdData(householdId);
      if (!data.ok) return data;
      const { snapshot, thresholds } = buildHouseholdSnapshot(data.value, today);
      const saved = await this.ports.saveNewAlerts(
        householdId,
        evaluateAlerts(snapshot, thresholds),
      );
      if (!saved.ok) return saved;
      if (saved.value.length === 0) continue;
      newAlerts += saved.value.length;
      pushesSent += await this.push(householdId, saved.value);
    }
    return ok({ households: households.value.length, newAlerts, pushesSent });
  }

  private async push(householdId: string, alerts: readonly StoredAlert[]): Promise<number> {
    const targets = await this.ports.pushTargets(householdId);
    if (!targets.ok) return 0;
    let sent = 0;
    for (const alert of alerts) {
      const audience = targets.value.filter(
        (target) => alert.audienceUserId === null || target.userId === alert.audienceUserId,
      );
      for (const target of audience) {
        const delivery = await this.ports.sendPush(target, {
          title: alert.title,
          body: alert.body,
          url: ALERTS_URL,
          tag: alert.dedupeKey,
        });
        if (delivery === 'sent') sent += 1;
        if (delivery === 'gone') await this.ports.removePushTarget(target.id);
      }
    }
    await this.ports.markPushed(alerts.map((alert) => alert.id));
    return sent;
  }
}
