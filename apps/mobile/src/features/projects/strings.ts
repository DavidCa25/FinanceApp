export const strings = {
  list: {
    title: 'Proyectos',
    intro: 'Agrupen gastos y metas por proyecto o por quien los causa: Wybix, Juliette, la boda…',
    emptyTitle: 'Sin proyectos',
    emptyBody: 'Crea uno y elígelo al registrar un gasto para ver cuánto se lleva.',
    thisMonth: (amount: string) => `Este mes: ${amount}`,
    total: (amount: string) => `Total: ${amount}`,
    addTitle: 'Nuevo proyecto',
    name: 'Nombre',
    namePlaceholder: 'Ej. Wybix',
    emoji: 'Emoji (opcional)',
    private: 'Que mi pareja no lo vea',
    create: 'Crear proyecto',
  },
  detail: {
    total: 'Gastado en total',
    movements: 'Movimientos',
    noMovements: 'Aún no hay gastos en este proyecto. Elígelo al registrar uno.',
    goals: 'Metas del proyecto',
    archive: 'Archivar proyecto',
    archiveQuestion:
      '¿Archivar este proyecto? Sus gastos se conservan, pero ya no podrán elegirlo.',
    archiveConfirm: 'Sí, archivar',
    edit: 'Cambiar nombre o emoji',
    saveChanges: 'Guardar cambios',
    cancel: 'Cancelar',
  },
} as const;
