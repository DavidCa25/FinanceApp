import { type DomainError, domainError } from '@nido/domain';

/** Errores de acceso a datos comunes a todos los repositorios. */
export type DataErrorCode = 'NETWORK' | 'UNAUTHORIZED' | 'NOT_FOUND' | 'VALIDATION' | 'UNKNOWN';
export type DataError = DomainError<DataErrorCode>;

export const validationError = (message: string): DataError => domainError('VALIDATION', message);
