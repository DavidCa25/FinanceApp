import type { AlertSeverity, SubscriptionKind } from '@nido/domain';

export const severityLabel: Readonly<Record<AlertSeverity, string>> = {
  danger: 'Urgente',
  warning: 'Atención',
  info: 'Para pensar',
};

export const subscriptionKindLabel: Readonly<Record<SubscriptionKind, string>> = {
  streaming: 'Streaming',
  music: 'Música',
  software: 'Apps y nube',
  gym: 'Gimnasio',
  telecom: 'Teléfono e internet',
  other: 'Otra',
};

export const INSTALLMENT_MONTH_OPTIONS = ['3', '6', '9', '12', '18', '24'] as const;

export const strings = {
  alerts: {
    title: 'Avisos',
    emptyTitle: 'Sin avisos',
    emptyBody:
      'Revisamos tus reglas cada 15 minutos. Cuando algo se salga de lo sano, te avisamos aquí.',
    pushTitle: 'Avisos en este iPhone',
    pushOn: 'Activados',
    enable: 'Activar avisos',
    disable: 'Desactivar',
    pushUnsupported:
      'Para recibir avisos, agrega Nido a tu pantalla de inicio (Compartir › Agregar a inicio) y ábrelo desde ahí.',
    rules: 'Ajustar reglas',
  },
  rules: {
    title: 'Reglas de avisos',
    intro: 'Basadas en libros de finanzas personales. Ajústalas a su realidad.',
    creditVsIncome: 'Crédito sobre tu ingreso de la quincena (%)',
    cardLimit: 'Uso del límite de una tarjeta (%)',
    installments: 'Meses sin intereses sobre tu ingreso mensual (%)',
    maxSubscriptions: 'Suscripciones del mismo tipo antes de avisar',
    reminderDays: 'Días antes del pago de tarjeta',
    smallSpendCap: 'Tope de gastos hormiga por quincena ($)',
    smallSpendTicket: 'Una compra cuenta como hormiga hasta ($)',
    save: 'Guardar reglas',
    saved: 'Reglas guardadas.',
  },
  installments: {
    title: 'Meses sin intereses',
    monthly: 'Pagas al mes en MSI',
    emptyTitle: 'Sin compras a meses',
    emptyBody: 'Agrega tus compras a MSI para ver cuánto te comprometen cada mes.',
    progress: (paid: number, total: number) => `${paid} de ${total} pagos`,
    remaining: 'Falta',
    finished: 'Liquidada',
    remove: 'Quitar',
    addTitle: 'Agregar compra a meses',
    description: '¿Qué compraste?',
    descriptionPlaceholder: 'Ej. Pantalla, celular',
    total: 'Total de la compra ($)',
    months: 'Meses',
    firstPayment: 'Primer pago',
    save: 'Agregar',
    simulatorTitle: '¿Y si compro a meses?',
    simulatorAmount: 'Precio ($)',
    simulatorResult: (amount: string) => `Tu compromiso mensual quedaría en ${amount}.`,
  },
  subscriptions: {
    title: 'Suscripciones',
    monthly: 'Suman al mes',
    emptyTitle: 'Sin suscripciones detectadas',
    emptyBody: 'Las detectamos solas cuando el mismo cargo se repite cada mes o cada año.',
    monthlyCadence: 'Cada mes',
    yearlyCadence: 'Cada año',
    next: (date: string) => `Próximo cargo: ${date}`,
    cancelled: 'Ya la cancelé',
    notSubscription: 'No es suscripción',
    hidden: 'Ocultas',
    restore: 'Volver a mostrar',
  },
  birthdays: {
    title: 'Cumpleaños y regalos',
    emptyTitle: 'Sin cumpleaños',
    emptyBody:
      'Agrega a quienes les dan regalo para apartar a tiempo. También salen en tu calendario de iCloud.',
    inDays: (days: number) => (days === 0 ? '¡Hoy!' : days === 1 ? 'Mañana' : `En ${days} días`),
    turning: (age: number) => `cumple ${age}`,
    gift: (amount: string) => `Regalo: ${amount}`,
    remove: 'Quitar',
    addTitle: 'Agregar cumpleaños',
    name: 'Nombre',
    namePlaceholder: 'Ej. Mamá, Juliette',
    date: 'Fecha de nacimiento',
    knowsYear: 'Sé el año',
    relation: 'Relación (opcional)',
    budget: 'Presupuesto de regalo (opcional, $)',
    private: 'Que mi pareja no lo vea',
    save: 'Agregar',
  },
  calendar: {
    title: 'Calendario de iCloud',
    intro:
      'Quincenas, pagos de tarjeta, metas y cumpleaños en el calendario de tu iPhone. Se actualiza solo.',
    create: 'Crear liga del calendario',
    recreate: 'Crear una liga nueva',
    warning: 'Al crear una liga nueva, la anterior deja de funcionar.',
    open: 'Agregar al calendario',
    stepsTitle: 'Si no se abre solo',
    steps: [
      'Copia la liga.',
      'Ajustes › Calendario › Cuentas › Agregar cuenta › Otra › Agregar calendario suscrito.',
      'Pega la liga y guarda.',
    ],
  },
} as const;
