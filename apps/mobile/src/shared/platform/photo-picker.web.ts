import type { PhotoPicker } from './photo-picker';

/** Lado mayor de la foto: suficiente para leer un ticket y ligera para el plan gratis (≈150 KB). */
const MAX_SIDE = 1280;
const JPEG_QUALITY = 0.6;

const chooseFile = (): Promise<File | null> =>
  new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.setAttribute('capture', 'environment');
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });

const compress = async (file: File): Promise<Uint8Array> => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  );
  if (!blob) throw new Error('No pudimos procesar la foto.');
  return new Uint8Array(await blob.arrayBuffer());
};

/** En la PWA: cámara o fotos del iPhone, comprimidas antes de subir. */
export const photoPicker: PhotoPicker = {
  isSupported: () => typeof document !== 'undefined',
  async pickJpeg() {
    const file = await chooseFile();
    return file ? compress(file) : null;
  },
};
