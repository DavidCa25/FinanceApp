import { CalendarDate, ok } from '@nido/domain';
import { describe, expect, it } from 'vitest';
import type { Account } from '../accounts/account';
import { nextBirthday } from '../control/control-use-cases';
import { FixedClock, pesos } from '../testing/in-memory';
import { buildCalendarEvents } from './calendar-feed';
import {
  buildHouseholdSnapshot,
  type HouseholdData,
  type SnapshotTransaction,
} from './household-snapshot';
import {
  type AlertsJobPorts,
  type PushTarget,
  RunAlertsJob,
  type StoredAlert,
} from './run-alerts-job';

const card: Account = {
  id: 'bbva',
  ownerId: 'david',
  kind: 'credit',
  name: 'BBVA Azul',
  creditLimit: pesos(10_000),
  statementDay: 10,
  paymentDueDay: 30,
  visibility: 'private',
};

const spend = (
  amount: number,
  day: string,
  extra: Partial<SnapshotTransaction> = {},
): SnapshotTransaction => ({
  merchant: 'Liverpool',
  amount: pesos(amount),
  occurredAt: new Date(`${day}T18:00:00Z`),
  categoryId: 'shopping',
  accountId: 'bbva',
  kind: 'expense',
  ...extra,
});

const household = (transactions: SnapshotTransaction[]): HouseholdData => ({
  householdId: 'h1',
  memberIds: ['david', 'pareja'],
  schedules: [],
  incomes: [
    { id: 'i1', userId: 'david', name: 'Sueldo', amount: pesos(10_000), kind: 'fixed' },
    { id: 'i2', userId: 'pareja', name: 'Sueldo', amount: pesos(12_000), kind: 'fixed' },
  ],
  accounts: [card],
  transactions,
  installments: [],
  settings: null,
  decisions: new Map(),
  budget: {},
  categoryConcepts: new Map(),
});

const today = CalendarDate.parse('2026-12-08');

describe('foto del hogar para los avisos', () => {
  it('mide cada tarjeta contra el ingreso de su dueño y en su ciclo de corte', () => {
    const { snapshot } = buildHouseholdSnapshot(
      household([
        spend(3_500, '2026-12-02'),
        spend(4_000, '2026-11-20'),
        spend(500, '2026-12-03', { kind: 'refund' }),
      ]),
      today,
    );
    const [bbva] = snapshot.cards;
    expect(snapshot.periodKey).toBe('2026-11-30');
    expect(bbva?.spentThisPeriod.cents).toBe(300_000);
    expect(bbva?.referenceIncome.cents).toBe(1_000_000);
    expect(bbva?.usedOfLimit?.cents).toBe(700_000);
    expect(bbva?.paymentDue?.cents).toBe(0);
    expect(bbva?.privateOwnerId).toBe('david');
    expect(snapshot.monthlyIncome.cents).toBe(4_400_000);
  });
});

describe('tarea de avisos', () => {
  it('guarda lo nuevo y lo manda solo a quien corresponde; borra dispositivos que ya no existen', async () => {
    const pushed: string[] = [];
    const removed: string[] = [];
    const targets: PushTarget[] = [
      { id: 'p1', userId: 'david', endpoint: 'https://push/1', p256dh: 'k', auth: 'a' },
      { id: 'p2', userId: 'pareja', endpoint: 'https://push/2', p256dh: 'k', auth: 'a' },
    ];
    const ports: AlertsJobPorts = {
      clock: new FixedClock('2026-12-08T12:00:00-06:00'),
      listHouseholdIds: async () => ok(['h1']),
      loadHouseholdData: async () => ok(household([spend(8_000, '2026-12-02')])),
      saveNewAlerts: async (_household, alerts) =>
        ok(alerts.map((alert, index): StoredAlert => ({ ...alert, id: `a${index}` }))),
      pushTargets: async () => ok(targets),
      sendPush: async (target, message) => {
        pushed.push(`${target.userId}: ${message.title}`);
        return target.id === 'p1' ? 'sent' : 'gone';
      },
      removePushTarget: async (id) => {
        removed.push(id);
      },
      markPushed: async () => undefined,
    };
    const report = await new RunAlertsJob(ports).execute();
    expect(report.ok && report.value).toEqual({ households: 1, newAlerts: 2, pushesSent: 2 });
    expect(pushed).toEqual([
      'david: BBVA Azul: 80 % de tu ingreso',
      'david: BBVA Azul al 80 % del límite',
    ]);
    expect(removed).toEqual([]);
  });
});

describe('calendario y cumpleaños', () => {
  const person = {
    id: 'p1',
    name: 'Mamá',
    relation: 'Mamá',
    birthMonth: 2,
    birthDay: 29,
    birthYear: 1968,
    giftBudget: pesos(1_500),
    visibility: 'shared' as const,
  };

  it('el próximo cumpleaños del 29 de febrero cae el 28 en años no bisiestos', () => {
    const next = nextBirthday(person, today);
    expect(next.date.toISO()).toBe('2027-02-28');
    expect(next.turning).toBe(59);
  });

  it('el calendario trae quincenas, pagos de tarjeta, metas y cumpleaños', () => {
    const events = buildCalendarEvents(
      {
        schedules: [],
        accounts: [card],
        goals: [
          {
            id: 'g1',
            createdBy: 'david',
            name: 'Playa',
            target: pesos(32_000),
            saved: pesos(0),
            dueDate: CalendarDate.parse('2027-08-14'),
            scope: 'shared',
            project: null,
            milestones: [],
            contributions: [],
          },
        ],
        people: [person],
      },
      'david',
      today,
    );
    const titles = new Set(events.map((event) => event.title));
    expect(titles).toEqual(
      new Set(['💰 Día de pago', '💳 Pagar BBVA Azul', '🎯 Playa', '🎂 Mamá']),
    );
    expect(events.find((event) => event.title === '🎂 Mamá')).toMatchObject({
      yearly: true,
      description: 'Regalo: $1,500',
    });
  });
});
