import type { DeductibleKind, TransactionSource } from '@nido/application';
import type { SplitMode } from '@nido/domain';

export const sourceLabel: Record<TransactionSource, string> = {
  manual: 'Registro manual',
  apple_pay: 'Apple Pay',
  notification: 'Notificación',
  screenshot: 'Captura de pantalla',
  sms: 'SMS',
  email: 'Correo',
  statement: 'Estado de cuenta',
  receipt: 'Ticket',
};

export const kindLabel = { transfer: 'Transferencia', refund: 'Devolución' } as const;

/** Deducciones personales comunes del SAT (la lista completa vive en el dominio). */
export const deductibleOptions: ReadonlyArray<{ value: DeductibleKind | 'none'; label: string }> = [
  { value: 'none', label: 'No' },
  { value: 'medical', label: 'Médico' },
  { value: 'dental', label: 'Dentista' },
  { value: 'education', label: 'Colegiatura' },
  { value: 'insurance', label: 'Seguro médico' },
  { value: 'donation', label: 'Donativo' },
  { value: 'other', label: 'Otro' },
];

export const splitOptions: ReadonlyArray<{ value: SplitMode; label: string }> = [
  { value: 'personal', label: 'Mío' },
  { value: 'equal', label: 'Mitad' },
  { value: 'proportional', label: 'Proporcional' },
];

export const visibilityOptions = [
  { value: 'shared', label: 'Compartido' },
  { value: 'private', label: 'Privado' },
] as const;

export const strings = {
  quickEntry: {
    title: 'Registrar',
    close: 'Cerrar',
    kindLabel: 'Tipo de movimiento',
    expense: 'Gasto',
    income: 'Ingreso',
    transfer: 'Transferencia',
    from: 'De la cuenta',
    to: 'A la cuenta',
    project: 'Proyecto',
    noProject: 'Ninguno',
    queuedTitle: 'Guardado sin señal',
    queuedBody: 'Se guardó en tu iPhone con su hora y se subirá solo cuando vuelva el internet.',
    done: 'Listo',
    merchantLabel: '¿En qué?',
    merchantPlaceholder: 'Ej. Tacos, Superama, gasolina',
    category: 'Categoría',
    account: 'Cuenta',
    noAccount: 'Sin cuenta',
    split: 'De quién',
    visibility: 'Quién lo ve',
    save: 'Guardar',
    amountLabel: (amount: string) => `Monto ${amount}`,
  },
  inbox: {
    title: 'Bandeja',
    pending: (count: number) => (count === 1 ? '1 por confirmar' : `${count} por confirmar`),
    acceptAll: 'Aceptar todo',
    correct: 'Correcto',
    change: 'Cambiar',
    discard: 'Descartar',
    emptyTitle: 'Todo al día',
    emptyBody: 'Lo que llegue de Apple Pay y tus bancos aparecerá aquí para que solo lo confirmes.',
    uncategorized: 'Sin categoría',
    refund: 'Devolución',
    toTeach: 'Avisos por enseñar',
    waitingSignal: (count: number) =>
      count === 1
        ? '1 registro espera señal para subirse.'
        : `${count} registros esperan señal para subirse.`,
    toTeachHint:
      'No entendimos estos avisos. Enséñanos su formato una vez y los siguientes llegarán solos.',
    possibleDuplicate: '¿Duplicado?',
    duplicateQuestion: 'Se parece a otro movimiento. ¿Es el mismo cargo?',
    sameCharge: 'Es el mismo',
    differentCharge: 'Son distintos',
    foreign: (amount: string) => `${amount} · confirma el monto en pesos`,
    confirmInPesos: 'Poner monto en pesos',
  },
  movements: {
    title: 'Movimientos',
    search: 'Buscar comercio',
    searchPlaceholder: 'Ej. Superama',
    emptyTitle: 'Sin movimientos',
    emptyBody: 'Registra un gasto con el botón + o conecta el atajo de Apple Pay.',
  },
  detail: {
    title: 'Detalle',
    save: 'Guardar cambios',
    confirm: 'Confirmar',
    note: 'Nota',
    notePlaceholder: 'Opcional',
    yourShare: 'Te toca',
    partnerShare: 'A tu pareja le toca',
    privateHint: 'Privado: tu pareja no lo ve.',
    deductible: 'Deducible de impuestos',
    receipt: 'Foto del ticket',
    openMap: 'Ver dónde fue',
    addReceipt: 'Agregar foto del ticket',
    replaceReceipt: 'Cambiar foto del ticket',
    merchant: 'Comercio o concepto',
    amount: 'Monto',
    date: 'Fecha',
    account: 'Cuenta',
    noAccount: 'Sin cuenta',
    invalidAmount: 'Escribe un monto mayor a cero.',
    invalidDate: 'Escribe una fecha válida (AAAA-MM-DD).',
    remove: 'Borrar movimiento',
    removeQuestion: '¿Borrar este movimiento? Ya no contará en sus gastos ni en el presupuesto.',
    removeConfirm: 'Sí, borrar',
  },
  loadError: 'No pudimos cargar la información.',
  retry: 'Reintentar',
} as const;
