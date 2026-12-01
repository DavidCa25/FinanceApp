import type { GetCalendarFeed, RunAlertsJob } from '@nido/application';
import { toICalendar } from '@nido/infrastructure';
import { Hono } from 'hono';

const JOB_HEADER = 'x-nido-job';
const CALENDAR_FILE = /^(cal_[0-9a-f]{48})\.ics$/;
const CALENDAR_NAME = 'Nido';

export interface ServiceDependencies {
  readonly alertsJob: RunAlertsJob;
  readonly calendarFeed: GetCalendarFeed;
  /** ¿La llamada trae el secreto que solo conoce la base de datos (pg_cron)? */
  readonly verifyJobSecret: (secret: string) => Promise<boolean>;
  readonly pushPublicKey: () => Promise<string>;
  readonly now: () => Date;
}

/** Tareas programadas, llave pública de push y calendario para iCloud. */
export const serviceRoutes = (deps: ServiceDependencies) =>
  new Hono()
    .post('/jobs/alerts', async (context) => {
      const secret = context.req.header(JOB_HEADER) ?? '';
      if (!secret || !(await deps.verifyJobSecret(secret))) {
        return context.json(
          { error: 'UNAUTHORIZED', message: 'Solo la base de datos corre esta tarea.' },
          401,
        );
      }
      const report = await deps.alertsJob.execute();
      return report.ok
        ? context.json(report.value)
        : context.json({ error: report.error.code, message: report.error.message }, 500);
    })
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
