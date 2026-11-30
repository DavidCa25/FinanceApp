import { TextField } from './text-field';

export interface DateFieldProps {
  readonly label: string;
  /** Fecha ISO (AAAA-MM-DD) o vacío. */
  readonly value: string;
  readonly onChange: (isoDate: string) => void;
  readonly error?: string | null;
  readonly min?: string;
}

/** Nativo: campo de texto con formato AAAA-MM-DD. En web se usa el selector de fecha del navegador. */
export function DateField({ label, value, onChange, error }: DateFieldProps) {
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={onChange}
      placeholder="AAAA-MM-DD"
      hint="Formato AAAA-MM-DD"
      error={error ?? null}
      inputMode="numeric"
    />
  );
}
