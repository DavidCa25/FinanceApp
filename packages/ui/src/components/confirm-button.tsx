import { useEffect, useState } from 'react';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';
import { Button, type ButtonVariant } from './button';

/** Tiempo que espera la segunda confirmación antes de volver al estado normal. */
const CONFIRM_WINDOW_MS = 5000;

export interface ConfirmButtonProps {
  readonly label: string;
  /** Pregunta que aparece tras el primer toque, ej. «¿Borrar este movimiento?». */
  readonly question: string;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly onConfirm: () => void;
  readonly loading?: boolean;
  readonly variant?: ButtonVariant;
  readonly fullWidth?: boolean;
}

/**
 * Acción destructiva en dos pasos: el primer toque pregunta y el segundo confirma.
 * Funciona igual en web y en nativo (sin diálogos del sistema).
 */
export function ConfirmButton({
  label,
  question,
  confirmLabel,
  cancelLabel = 'Cancelar',
  onConfirm,
  loading = false,
  variant = 'ghost',
  fullWidth = false,
}: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setAsking(false), CONFIRM_WINDOW_MS);
    return () => clearTimeout(timer);
  }, [asking]);

  if (!asking) {
    return (
      <Button
        label={label}
        icon="trash"
        variant={variant}
        onPress={() => setAsking(true)}
        loading={loading}
        fullWidth={fullWidth}
      />
    );
  }
  return (
    <Stack gap="xs">
      <Text variant="caption" tone="danger" accessibilityRole="alert">
        {question}
      </Text>
      <Stack direction="row" gap="xs">
        <Button
          label={confirmLabel}
          variant="danger"
          onPress={() => {
            setAsking(false);
            onConfirm();
          }}
          loading={loading}
        />
        <Button label={cancelLabel} variant="ghost" onPress={() => setAsking(false)} />
      </Stack>
    </Stack>
  );
}
