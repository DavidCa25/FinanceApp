/** Llamadas sin sesión a la API pública (Edge Function `api`). */
export const fetchPushPublicKey = async (apiUrl: string): Promise<string> => {
  const response = await fetch(`${apiUrl}/push/public-key`);
  if (!response.ok) throw new Error('No pudimos preparar los avisos. Intenta de nuevo.');
  const { publicKey } = (await response.json()) as { publicKey: string };
  return publicKey;
};
