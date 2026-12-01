import { EmptyState, Stack } from '@nido/ui';
import type { ReactNode } from 'react';
import { ActivityIndicator } from 'react-native';
import { AppError, errorMessage } from '../data/result-query';

const isNetworkError = (error: unknown): boolean =>
  error instanceof AppError && error.code === 'NETWORK';

interface QueryLike {
  readonly isPending: boolean;
  readonly error: unknown;
  readonly refetch: () => unknown;
}

/** Muestra carga o error de una consulta; si todo está bien, el contenido. */
export function QueryState({
  query,
  children,
}: {
  readonly query: QueryLike;
  readonly children: ReactNode;
}) {
  if (query.isPending) {
    return (
      <Stack padding="xl" align="center">
        <ActivityIndicator accessibilityLabel="Cargando" />
      </Stack>
    );
  }
  if (query.error) {
    return (
      <EmptyState
        {...(isNetworkError(query.error)
          ? {
              icon: 'offline' as const,
              title: 'Sin conexión',
              body: 'Revisa tu internet. Lo que registres sin señal se guarda y se sube solo.',
            }
          : {
              icon: 'alert' as const,
              tone: 'danger' as const,
              title: 'No pudimos cargar la información.',
              body: errorMessage(query.error),
            })}
        actionLabel="Reintentar"
        onAction={() => query.refetch()}
      />
    );
  }
  return <>{children}</>;
}
