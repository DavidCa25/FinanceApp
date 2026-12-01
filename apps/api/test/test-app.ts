import {
  type AdvisorData,
  type AdvisorServerPorts,
  type AlertsJobPorts,
  type CalendarFeedPorts,
  CapturePipeline,
  type CapturePorts,
  GetCalendarFeed,
  GetWidgetSummary,
  IngestApplePayPayment,
  type IngestPorts,
  RunAlertsJob,
  RunDailyJob,
} from '@nido/application';
import { FixedClock } from '@nido/application/testing';
import { Money, ok } from '@nido/domain';
import { createApiApp } from '../src/app';

export const TOKEN = `nido_${'1'.repeat(48)}`;
export const JOB_SECRET = 'secreto-de-pg-cron';
export const CALENDAR_TOKEN = `cal_${'a'.repeat(48)}`;

const clock = new FixedClock('2026-12-06T12:00:00Z');
const owner = async (hash: string) =>
  ok(hash === TOKEN ? { tokenId: 't', userId: 'u', householdId: 'h' } : null);

/** API con puertos falsos en memoria: lo que entra se guarda en `recorded`. */
export const buildTestApp = () => {
  const recorded = {
    applePay: [] as unknown[],
    captured: [] as unknown[],
    events: [] as unknown[],
    jobs: 0,
  };
  const ingestPorts: IngestPorts = {
    hashToken: async (token) => token,
    findTokenOwner: owner,
    markTokenUsed: async () => undefined,
    findAccountByWalletName: async () => ok(null),
    createPendingTransaction: async (draft) => {
      recorded.applePay.push(draft);
      return ok('tx-1');
    },
    saveRawEvent: async () => ok(undefined),
    clock,
  };
  const capturePorts: CapturePorts = {
    hashToken: async (token) => token,
    findTokenOwner: owner,
    markTokenUsed: async () => undefined,
    clock,
    learnedTemplates: async () => ok([]),
    learnedCategories: async () => ok([]),
    findAccountByLast4: async () => ok(null),
    recentCharges: async () => ok([]),
    createCapturedCharge: async (draft) => {
      recorded.captured.push(draft);
      return ok(`tx-${recorded.captured.length}`);
    },
    saveRawEvent: async (event) => {
      recorded.events.push(event);
      return ok(undefined);
    },
    saveDetectedInstallments: async (_household, _user, items) => ok(items.length),
  };
  const alertsPorts: AlertsJobPorts = {
    clock,
    listHouseholdIds: async () => {
      recorded.jobs += 1;
      return ok([]);
    },
    loadHouseholdData: async () => {
      throw new Error('sin hogares');
    },
    saveNewAlerts: async () => ok([]),
    pushTargets: async () => ok([]),
    sendPush: async () => 'sent',
    removePushTarget: async () => undefined,
    markPushed: async () => undefined,
  };
  const calendarPorts: CalendarFeedPorts = {
    clock,
    hashToken: async (token) => token,
    findCalendarOwner: async (hash) =>
      ok(hash === CALENDAR_TOKEN ? { userId: 'u', householdId: 'h' } : null),
    loadCalendarData: async () => ok({ schedules: [], accounts: [], goals: [], people: [] }),
  };
  const advisorData: AdvisorData = {
    householdId: 'h',
    memberIds: ['u'],
    schedules: [],
    incomes: [],
    accounts: [],
    transactions: [],
    installments: [],
    settings: null,
    decisions: new Map(),
    budget: {},
    categoryConcepts: new Map(),
    investedTotal: Money.zero(),
    loansNet: Money.zero(),
    categoryNames: new Map(),
  };
  const advisorPorts: AdvisorServerPorts = {
    clock,
    loadAdvisorData: async () => ok(advisorData),
    tipHistory: async () => ok([]),
    saveTip: async (_user, _household, date, tip) =>
      ok({ ...tip, id: 'tip-1', date, feedback: null, baseline: null }),
  };
  const app = createApiApp({
    dailyJob: new RunDailyJob({
      ...advisorPorts,
      listHouseholdIds: async () => {
        recorded.jobs += 1;
        return ok([]);
      },
      pushTargets: async () => ok([]),
      sendPush: async () => 'sent',
      removePushTarget: async () => undefined,
      markTipPushed: async () => undefined,
      saveNetWorthSnapshot: async () => ok(undefined),
    }),
    widget: new GetWidgetSummary({
      ...advisorPorts,
      hashToken: async (token) => token,
      findTokenOwner: owner,
      markTokenUsed: async () => undefined,
    }),
    ingestApplePay: new IngestApplePayPayment(ingestPorts),
    capture: new CapturePipeline(capturePorts),
    alertsJob: new RunAlertsJob(alertsPorts),
    calendarFeed: new GetCalendarFeed(calendarPorts),
    verifyJobSecret: async (secret) => secret === JOB_SECRET,
    pushPublicKey: async () => 'BPublica',
    now: () => clock.now(),
  });
  return { app, recorded };
};

export const postJson = (
  app: ReturnType<typeof buildTestApp>['app'],
  path: string,
  body: unknown,
  headers: Record<string, string> = { Authorization: `Bearer ${TOKEN}` },
) =>
  app.request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
