import type {
  DataError,
  GetCalendarFeed,
  GetWidgetSummary,
  RunAlertsJob,
  RunDailyJob,
} from '@nido/application';
import type { Result } from '@nido/domain';
import { toICalendar } from '@nido/infrastructure';
import { type Context, Hono } from 'hono';
import { bearerToken } from '../middleware/bearer-token';

const JOB_HEADER = 'x-nido-job';
const CALENDAR_FILE = /^(cal_[0-9a-f]{48})\.ics$/;
const CALENDAR_NAME = 'Nido';
const CENTS_PER_PESO = 100;

export interface ServiceDependencies {
  readonly alertsJob: RunAlertsJob;
  readonly dailyJob: RunDailyJob;
  readonly widget: GetWidgetSummary;
  readonly calendarFeed: GetCalendarFeed;
  /** ¿La llamada trae el secreto que solo conoce la base de datos (pg_cron)? */
  readonly verifyJobSecret: (secret: string) => Promise<boolean>;
  readonly pushPublicKey: () => Promise<string>;
  readonly now: () => Date;
}

interface ScheduledJob {
  execute(): Promise<Result<object, DataError>>;
}

/** Corre una tarea programada solo si la llamada trae el secreto de la base de datos. */
const runJob = async (context: Context, deps: ServiceDependencies, job: ScheduledJob) => {
  const secret = context.req.header(JOB_HEADER) ?? '';
  if (!secret || !(await deps.verifyJobSecret(secret))) {
    return context.json(
      { error: 'UNAUTHORIZED', message: 'Solo la base de datos corre esta tarea.' },
      401,
    );
  }
  const report = await job.execute();
  return report.ok
    ? context.json(report.value)
    : context.json({ error: report.error.code, message: report.error.message }, 500);
};

/** Widget de la pantalla de inicio (Scriptable): disponible de hoy y consejo del día. */
const widgetRoutes = (widget: GetWidgetSummary) =>
  new Hono<{ Variables: { token: string } }>().use(bearerToken).get('/', async (context) => {
    const summary = await widget.execute(context.get('token'));
    if (!summary.ok) {
      const status = summary.error.code === 'INVALID_TOKEN' ? 401 : 500;
      return context.json({ error: summary.error.code, message: summary.error.message }, status);
    }
    return context.json({
      available: summary.value.available.cents / CENTS_PER_PESO,
      dailyAllowance: summary.value.dailyAllowance.cents / CENTS_PER_PESO,
      daysLeft: summary.value.daysLeft,
      tip: summary.value.tip,
    });
  });

/** Tareas programadas, widget, llave pública de push y calendario para iCloud. */
export const serviceRoutes = (deps: ServiceDependencies) =>
  new Hono()
    .post('/jobs/alerts', (context) => runJob(context, deps, deps.alertsJob))
    .post('/jobs/daily', (context) => runJob(context, deps, deps.dailyJob))
    .route('/widget', widgetRoutes(deps.widget))
    .get('/push/public-key', async (context) =>
      context.json({ publicKey: await deps.pushPublicKey() }),
    )
    .get('/calendar/:file', async (context) => {
      const token = CALENDAR_FILE.exec(context.req.param('file'))?.[1];
      if (!token) return context.text('Calendario no encontrado.', 404);
      const events = await deps.calendarFeed.execute(token);
      if (!events.ok) return context.text('No pudimos armar el calendario.', 500);
      if (!events.value) return context.text('Calendario no encontrado.', 404);
      return context.body(toICalendar(events.value, CALENDAR_NAME, deps.now()), 200, {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Cache-Control': 'private, max-age=900',
      });
    });
