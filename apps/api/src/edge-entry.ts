import { createServerApp } from './composition';

/** Entrada de la Supabase Edge Function (Deno). Supabase inyecta estas variables solo. */
interface DenoRuntime {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
}

const deno = (globalThis as unknown as { Deno: DenoRuntime }).Deno;

const required = (name: string, value: string | undefined): string => {
  if (!value) throw new Error(`Falta la variable ${name} en la Edge Function.`);
  return value;
};

const app = createServerApp({
  supabaseUrl: required('SUPABASE_URL', deno.env.get('SUPABASE_URL')),
  serviceKey: required(
    'SUPABASE_SERVICE_ROLE_KEY',
    deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? deno.env.get('SUPABASE_SECRET_KEY'),
  ),
});

deno.serve(app.fetch);
