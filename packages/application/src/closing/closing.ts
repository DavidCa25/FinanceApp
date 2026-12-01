import type { Result } from '@nido/domain';
import type { DataError } from '../shared/errors';
import type { QuickEntryInput } from '../transactions/transaction-use-cases';

/** Borrar la cuenta de quien tiene sesión (y su hogar si se queda vacío). */
export interface AccountLifecycle {
  deleteMyAccount(): Promise<Result<void, DataError>>;
}

/** Fotos de tickets en almacenamiento privado del hogar. */
export interface ReceiptStorage {
  /** Sube la foto (JPEG ya comprimido) y devuelve su ruta. */
  upload(transactionId: string, jpeg: Uint8Array): Promise<Result<string, DataError>>;
  /** Liga temporal para ver la foto. */
  viewUrl(path: string): Promise<Result<string, DataError>>;
  remove(path: string): Promise<Result<void, DataError>>;
}

/** Registro rápido guardado sin internet, con la hora en que se capturó. */
export interface QueuedEntry {
  readonly id: string;
  readonly input: QuickEntryInput;
  readonly capturedAt: string;
}

/** Bandeja de salida del teléfono: lo que se registró sin señal y falta subir. */
export interface OfflineQueue {
  list(): Promise<QueuedEntry[]>;
  add(entry: QueuedEntry): Promise<void>;
  remove(id: string): Promise<void>;
}

/** Fotos del frente de las tarjetas (espacio privado del hogar). */
export interface CardImageStorage {
  upload(accountId: string, jpeg: Uint8Array): Promise<Result<string, DataError>>;
  viewUrl(path: string): Promise<Result<string, DataError>>;
  remove(path: string): Promise<Result<void, DataError>>;
}
