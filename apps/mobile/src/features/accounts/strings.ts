import type { AccountKind, AccountVisibility } from '@nido/application';

export const kindOptions: ReadonlyArray<{ value: AccountKind; label: string }> = [
  { value: 'credit', label: 'Crédito' },
  { value: 'debit', label: 'Débito' },
  { value: 'cash', label: 'Efectivo' },
  { value: 'other', label: 'Otra' },
];

export const visibilityOptions: ReadonlyArray<{ value: AccountVisibility; label: string }> = [
  { value: 'shared', label: 'Compartida' },
  { value: 'totals_only', label: 'Solo totales' },
  { value: 'private', label: 'Privada' },
];

export const strings = {
  list: {
    title: 'Tarjetas y cuentas',
    add: 'Agregar',
    emptyTitle: 'Sin cuentas todavía',
    emptyBody: 'Agrega tus tarjetas para ver cuánto llevas de cada límite y avisarte a tiempo.',
    usage: (spent: string, limit: string, cut: number) => `${spent} de ${limit} · corte día ${cut}`,
    spent: (spent: string) => `${spent} este ciclo`,
    highUsage: (percent: number) => `${percent}% del límite`,
    noLimit: 'Sin límite registrado',
    edit: (name: string) => `Editar ${name}`,
  },
  kindLabel: { credit: 'Crédito', debit: 'Débito', cash: 'Efectivo', other: 'Cuenta' },
  form: {
    newTitle: 'Nueva cuenta',
    editTitle: 'Editar cuenta',
    kind: 'Tipo',
    name: 'Nombre',
    namePlaceholder: 'Ej. BBVA Azul',
    institution: 'Banco',
    institutionPlaceholder: 'Ej. BBVA',
    last4: 'Últimos 4 dígitos',
    walletName: 'Nombre en Apple Wallet',
    walletHint: 'Así reconocemos los pagos que manda el atajo de Apple Pay.',
    limit: 'Límite de crédito',
    statementDay: 'Día de corte',
    paymentDueDay: 'Día límite de pago',
    rate: 'Tasa de interés anual (%)',
    rateHint:
      'Viene en tu estado de cuenta (CAT o tasa anual). Ordena tus deudas para pagar menos intereses.',
    balance: 'Saldo actual',
    balanceHint:
      'Actualízalo de vez en cuando: cuenta para tu fondo de emergencia y tu patrimonio.',
    visibility: 'Quién la ve',
    save: 'Guardar',
    archive: 'Archivar cuenta',
    look: 'Cómo se ve',
    style: 'Diseño',
    photo: 'Usar foto de mi tarjeta',
    replacePhoto: 'Cambiar foto',
    removePhoto: 'Quitar foto',
    photoWarning:
      'Toma la foto del frente. Si tu tarjeta trae el número completo al frente, tápalo antes: Nido solo guarda los últimos 4.',
    photoAfterSave: 'Guarda la cuenta primero; luego podrás ponerle la foto de tu tarjeta.',
  },
} as const;
