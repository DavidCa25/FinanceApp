// Empaqueta la API para la Supabase Edge Function (Deno).
// El código propio (dominio, casos de uso, adaptadores) se incluye; las librerías se cargan
// como especificadores `npm:` que Deno resuelve.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(resolve(here, '../package.json'), 'utf8'));
const NPM_PACKAGES = ['hono', 'zod', '@supabase/supabase-js'];

const npmSpecifiers = {
  name: 'npm-specifiers',
  setup(builder) {
    builder.onResolve({ filter: /^[^./]/ }, (args) => {
      const root = NPM_PACKAGES.find(
        (name) => args.path === name || args.path.startsWith(`${name}/`),
      );
      if (!root) return undefined;
      const subpath = args.path.slice(root.length);
      return { path: `npm:${root}@${pkg.dependencies[root]}${subpath}`, external: true };
    });
  },
};

await build({
  entryPoints: [resolve(here, '../src/edge-entry.ts')],
  outfile: resolve(here, '../../../supabase/functions/api/index.js'),
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  plugins: [npmSpecifiers],
  banner: { js: '// Archivo generado por apps/api/scripts/build-edge-function.mjs. No editar.' },
  logLevel: 'info',
});
