import {
  CapturePipeline,
  GetCalendarFeed,
  GetWidgetSummary,
  IngestApplePayPayment,
  RunAlertsJob,
  RunDailyJob,
} from '@nido/application';
import {
  createSupabaseAlertsJobPorts,
  createSupabaseCalendarPorts,
  createSupabaseCapturePorts,
  createSupabaseDailyJobPorts,
  createSupabaseIngestPorts,
  createSupabaseWidgetPorts,
  createSystemClock,
  createVapidKeyStore,
} from '@nido/infrastructure';
import { createClient } from '@supabase/supabase-js';
import { createApiApp } from './app';

export interface ServerConfig {
  readonly supabaseUrl: string;
  readonly serviceKey: string;
}

/** Raíz de composición del backend: conecta los adaptadores con los casos de uso. */
export const createServerApp = (config: ServerConfig) => {
  const admin = createClient(config.supabaseUrl, config.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const clock = createSystemClock();
  const vapidKeys = createVapidKeyStore(admin);
  return createApiApp({
    ingestApplePay: new IngestApplePayPayment(createSupabaseIngestPorts(admin, clock)),
    capture: new CapturePipeline(createSupabaseCapturePorts(admin, clock)),
    // El «sub» de VAPID: una URL de contacto del servidor (la del proyecto).
    alertsJob: new RunAlertsJob(
      createSupabaseAlertsJobPorts(admin, clock, { pushSubject: config.supabaseUrl, vapidKeys }),
    ),
    dailyJob: new RunDailyJob(
      createSupabaseDailyJobPorts(admin, clock, { pushSubject: config.supabaseUrl, vapidKeys }),
    ),
    widget: new GetWidgetSummary(createSupabaseWidgetPorts(admin, clock)),
    calendarFeed: new GetCalendarFeed(createSupabaseCalendarPorts(admin, clock)),
    verifyJobSecret: async (secret) => {
      const { data, error } = await admin.rpc('verify_job_secret', { p_secret: secret });
      return !error && data === true;
    },
    pushPublicKey: async () => (await vapidKeys()).publicKey,
    now: () => clock.now(),
  });
};
