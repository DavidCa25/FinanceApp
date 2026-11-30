/**
 * Fronteras de la arquitectura limpia (docs/ARQUITECTURA.md, sección 15).
 * La regla de dependencias apunta siempre hacia el dominio.
 */
const layer = (name) => `^packages/${name}/`;
const TEST_FILES = '\\.test\\.tsx?$';
const EXTERNAL_DEPENDENCY_TYPES = [
  'npm',
  'npm-dev',
  'npm-optional',
  'npm-peer',
  'npm-no-pkg',
  'npm-unknown',
  'unknown',
  'undetermined',
];

module.exports = {
  forbidden: [
    {
      name: 'domain-es-puro',
      comment: 'El dominio no depende de ninguna otra capa ni de React.',
      severity: 'error',
      from: { path: layer('domain') },
      to: {
        path: ['^packages/(?!domain/)', '^apps/', 'node_modules/(react|react-native|@supabase)'],
      },
    },
    {
      name: 'nucleo-sin-librerias',
      comment:
        'Dominio y aplicación son TypeScript puro: ninguna librería externa (salvo en pruebas).',
      severity: 'error',
      from: { path: '^packages/(domain|application)/', pathNot: TEST_FILES },
      to: { dependencyTypes: EXTERNAL_DEPENDENCY_TYPES },
    },
    {
      name: 'aplicacion-solo-dominio',
      comment: 'Casos de uso y puertos solo conocen el dominio.',
      severity: 'error',
      from: { path: layer('application') },
      to: {
        path: [
          '^packages/(?!domain/|application/)',
          '^apps/',
          'node_modules/(react|react-native|@supabase)',
        ],
      },
    },
    {
      name: 'infraestructura-hacia-adentro',
      comment: 'Los adaptadores implementan puertos; no conocen UI ni apps.',
      severity: 'error',
      from: { path: layer('infrastructure') },
      to: { path: ['^packages/ui/', '^apps/'] },
    },
    {
      name: 'ui-sin-negocio',
      comment: 'El design system no conoce dominio, aplicación ni infraestructura.',
      severity: 'error',
      from: { path: layer('ui') },
      to: { path: ['^packages/(domain|application|infrastructure)/', '^apps/'] },
    },
    {
      name: 'features-sin-infraestructura',
      comment: 'Las features usan casos de uso; solo la raíz de composición conoce adaptadores.',
      severity: 'error',
      from: { path: '^apps/mobile/src/(features|app)/' },
      to: { path: ['^packages/infrastructure/', 'node_modules/@supabase'] },
    },
    {
      name: 'sin-ciclos',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: ['\\.expo', 'dist'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.depcruise.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
};
