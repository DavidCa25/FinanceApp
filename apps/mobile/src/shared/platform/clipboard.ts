/** Nativo: llegará con la fase nativa (expo-clipboard). Mientras, el texto es seleccionable. */
export const copyText = async (_text: string): Promise<boolean> => false;

export const canCopy = (): boolean => false;
