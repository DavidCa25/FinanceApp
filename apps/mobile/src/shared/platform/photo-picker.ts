/** Elegir o tomar una foto y comprimirla a JPEG. En nativo llega con la fase nativa (expo-image-picker). */
export interface PhotoPicker {
  readonly isSupported: () => boolean;
  readonly pickJpeg: () => Promise<Uint8Array | null>;
}

export const photoPicker: PhotoPicker = {
  isSupported: () => false,
  pickJpeg: async () => null,
};
