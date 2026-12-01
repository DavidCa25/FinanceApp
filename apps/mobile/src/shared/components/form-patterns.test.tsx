import {
  AmountDisplay,
  EntryHeader,
  FormGroup,
  SegmentRow,
  SelectRow,
  SwitchRow,
  TextRow,
  ThemeProvider,
  type VisualStyle,
} from '@nido/ui';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { type ReactElement, useState } from 'react';
import { Text } from 'react-native';

const renderIn = (style: VisualStyle, ui: ReactElement) =>
  render(
    <ThemeProvider initialVisualStyle={style} initialPreference="dark">
      {ui}
    </ThemeProvider>,
  );

const CATEGORIES = [
  { value: 'groceries', label: 'Súper', icon: 'cart', color: '#2BC4B4' },
  { value: 'food', label: 'Comida', icon: 'fork', color: '#FF9F43' },
] as const;

function CaptureForm() {
  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState<'groceries' | 'food'>('groceries');
  const [split, setSplit] = useState<'personal' | 'equal'>('personal');
  const [isPrivate, setIsPrivate] = useState(false);
  return (
    <FormGroup>
      <TextRow label="¿En qué?" value={merchant} onChangeText={setMerchant} />
      <SelectRow label="Categoría" options={CATEGORIES} value={category} onChange={setCategory} />
      <SegmentRow
        label="De quién"
        options={[
          { value: 'personal', label: 'Mío' },
          { value: 'equal', label: 'Mitad' },
        ]}
        value={split}
        onChange={setSplit}
        icon="couple"
      />
      <SwitchRow
        label="Privado"
        hint="Tu pareja no lo ve"
        value={isPrivate}
        onChange={setIsPrivate}
        icon="lock"
      />
      {null}
      <Text>{`${merchant}|${category}|${split}|${isPrivate ? 'privado' : 'compartido'}`}</Text>
    </FormGroup>
  );
}

const STYLES: readonly VisualStyle[] = ['glass', 'premium'];

describe.each(STYLES)('patrones de captura en estilo %s', (style) => {
  test('cada fila muestra su etiqueta y su valor', async () => {
    await renderIn(style, <CaptureForm />);
    expect(screen.getByText('¿En qué?')).toBeTruthy();
    expect(screen.getByText('Categoría')).toBeTruthy();
    expect(screen.getByText('Súper')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Categoría: Súper' })).toBeTruthy();
    expect(screen.getByText('De quién')).toBeTruthy();
    expect(screen.getByText('Tu pareja no lo ve')).toBeTruthy();
  });

  test('el campo de texto, el desplegable, el segmentado y el interruptor cambian el valor', async () => {
    await renderIn(style, <CaptureForm />);
    await fireEvent.changeText(screen.getByLabelText('¿En qué?'), 'Tacos');
    await fireEvent.press(screen.getByRole('button', { name: 'Categoría: Súper' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Comida' }));
    expect(screen.getByRole('button', { name: 'Categoría: Comida' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Mitad' }));
    const privacy = screen.getByRole('switch', { name: 'Privado' });
    expect(privacy).not.toBeChecked();
    await fireEvent.press(privacy);
    expect(screen.getByRole('switch', { name: 'Privado' })).toBeChecked();
    expect(screen.getByText('Tacos|food|equal|privado')).toBeTruthy();
  });

  test('el encabezado cierra y el monto se lee completo', async () => {
    const onClose = jest.fn();
    await renderIn(
      style,
      <>
        <EntryHeader title="Nuevo movimiento" onClose={onClose} closeLabel="Cerrar">
          <Text>Gasto</Text>
        </EntryHeader>
        <AmountDisplay cents={125_050} caption="Hoy · 14:05" accessibilityLabel="Monto $1,250.50" />
      </>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalled();
    expect(screen.getByLabelText('Monto $1,250.50')).toBeTruthy();
    expect(screen.getByText('Hoy · 14:05')).toBeTruthy();
  });
});

test('Cristal pone el título centrado; Premium lo quita y separa el signo de pesos', async () => {
  const header = (
    <>
      <EntryHeader title="Nuevo movimiento" onClose={jest.fn()} closeLabel="Cerrar" />
      <AmountDisplay cents={35_000} />
    </>
  );
  const glass = await renderIn('glass', header);
  expect(screen.getByRole('header', { name: 'Nuevo movimiento' })).toBeTruthy();
  expect(screen.getByText('$350')).toBeTruthy();
  await glass.unmount();

  await renderIn('premium', header);
  expect(screen.queryByText('Nuevo movimiento')).toBeNull();
  expect(screen.getByText('$')).toBeTruthy();
  expect(screen.getByText('350')).toBeTruthy();
});
