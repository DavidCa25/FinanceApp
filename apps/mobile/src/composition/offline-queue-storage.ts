import type { OfflineQueue, QueuedEntry } from '@nido/application';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'nido.offline-queue';

/** En el teléfono el monto viaja como texto; las fechas, en ISO. */
interface StoredEntry {
  readonly id: string;
  readonly capturedAt: string;
  readonly input: Omit<QueuedEntry['input'], 'occurredAt'>;
}

const read = async (): Promise<StoredEntry[]> => {
  const raw = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredEntry[]) : [];
  } catch {
    return [];
  }
};

const write = (entries: readonly StoredEntry[]) =>
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(entries)).catch(() => undefined);

/** Bandeja de salida en el almacenamiento del teléfono (sobrevive a cerrar la app). */
export const offlineQueueStorage: OfflineQueue = {
  async list() {
    return (await read()).map((entry) => ({
      id: entry.id,
      capturedAt: entry.capturedAt,
      input: { ...entry.input, occurredAt: new Date(entry.capturedAt) },
    }));
  },
  async add(entry) {
    const { occurredAt: _occurredAt, ...input } = entry.input;
    await write([...(await read()), { id: entry.id, capturedAt: entry.capturedAt, input }]);
  },
  async remove(id) {
    await write((await read()).filter((entry) => entry.id !== id));
  },
};

/** Identificador local para lo que espera señal. */
export const newLocalId = (): string =>
  `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
