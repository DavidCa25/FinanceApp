import type { DataError } from '@nido/application';
import type { DomainError, Result } from '@nido/domain';

/** Error que viaja por TanStack Query conservando el código de negocio. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/** Convierte un `Result` en valor o en excepción (TanStack Query maneja errores lanzados). */
export const unwrap = async <T>(
  promise: Promise<Result<T, DomainError | DataError>>,
): Promise<T> => {
  const result = await promise;
  if (!result.ok) throw new AppError(result.error.code, result.error.message);
  return result.value;
};

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Algo salió mal. Intenta de nuevo.';
