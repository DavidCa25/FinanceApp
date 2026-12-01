// Una migración que ya está en main ya se aplicó en la nube: Supabase no la vuelve a correr.
// Cambiarla deja la base de producción sin esos cambios. Todo cambio nuevo va en un archivo nuevo.
import { execFileSync } from 'node:child_process';

const BASE = process.argv[2] ?? 'origin/main';
const MIGRATIONS = 'supabase/migrations/';

const changed = execFileSync('git', ['diff', '--name-status', `${BASE}...HEAD`, '--', MIGRATIONS], {
  encoding: 'utf8',
})
  .split('\n')
  .filter(Boolean)
  .map((line) => line.split('\t'))
  .filter(([status]) => status !== 'A');

if (changed.length > 0) {
  console.error('Estas migraciones ya están en main y no se pueden modificar ni borrar:');
  for (const [status, file] of changed) console.error(`  ${status} ${file}`);
  console.error(
    'Crea una migración nueva con los cambios (ej. supabase/migrations/<fecha>_<nombre>.sql).',
  );
  process.exit(1);
}
console.log('Migraciones: solo se agregan archivos nuevos.');
