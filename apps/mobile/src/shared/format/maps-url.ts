/** Liga de Apple Maps a donde se hizo el pago (en iPhone abre Mapas; en otro lado, la web). */
export const mapsUrl = (latitude: number, longitude: number, label: string): string =>
  `https://maps.apple.com/?ll=${latitude},${longitude}&q=${encodeURIComponent(label)}`;
