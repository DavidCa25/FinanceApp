import type { BudgetConcept } from '@nido/domain';

export const conceptOptions: ReadonlyArray<{ value: BudgetConcept; label: string }> = [
  { value: 'fixed', label: 'Fijos' },
  { value: 'variable', label: 'Variables' },
  { value: 'fun', label: 'Diversión' },
  { value: 'health', label: 'Salud' },
  { value: 'gifts', label: 'Regalos' },
  { value: 'vacation', label: 'Vacaciones' },
  { value: 'savings', label: 'Ahorro' },
  { value: 'investment', label: 'Inversión' },
];

export const strings = {
  categories: {
    title: 'Categorías',
    intro: 'Además del catálogo, creen las suyas. Cada una cuenta en un concepto del presupuesto.',
    custom: 'Sus categorías',
    builtIn: 'Catálogo',
    empty: 'Todavía no han creado categorías.',
    addTitle: 'Nueva categoría',
    name: 'Nombre',
    namePlaceholder: 'Ej. Juliette, Gasolina del trabajo',
    concept: 'Cuenta en el presupuesto como',
    smallSpend: 'Es gasto hormiga',
    create: 'Crear categoría',
    remove: 'Borrar',
    edit: 'Editar',
    editTitle: (name: string) => `Editar ${name}`,
    saveChanges: 'Guardar cambios',
    cancel: 'Cancelar',
    removeQuestion: '¿Borrar esta categoría? Sus movimientos quedan sin categoría.',
    removeConfirm: 'Sí, borrar',
  },
  debts: {
    title: 'Salir de deudas',
    intro:
      'Sus tarjetas (con su tasa) y lo que deben a otras personas. ¿Cuánto pueden abonar al mes?',
    monthly: 'Abono mensual total ($)',
    calculate: 'Ver plan',
    noDebts: 'No vemos deudas. Registra la tasa de tus tarjetas en Tarjetas y cuentas.',
    never: 'Con ese abono no alcanzan a cubrir los intereses. Prueben con más.',
    avalanche: 'Avalancha (primero la tasa más alta)',
    snowball: 'Bola de nieve (primero la más chica)',
    months: (months: number) => `Libres de deudas en ${months} meses`,
    interest: (amount: string) => `Intereses en total: ${amount}`,
    paidOff: (name: string, months: number) => `${name}: liquidada en el mes ${months}`,
    savings: (amount: string) => `La avalancha les ahorra ${amount} en intereses.`,
  },
  data: {
    title: 'Sus datos',
    export: 'Exportar movimientos (CSV)',
    exported: 'Listo: revisa tus descargas o Archivos.',
    deleteTitle: 'Borrar mi cuenta',
    deleteBody:
      'Se borran tu perfil, tus movimientos, tus cuentas y todo lo tuyo. Si tu pareja sigue en el hogar, lo compartido que registró tu pareja se queda. No se puede deshacer.',
    deleteLabel: 'Escribe BORRAR para confirmar',
    delete: 'Borrar mi cuenta para siempre',
  },
} as const;
