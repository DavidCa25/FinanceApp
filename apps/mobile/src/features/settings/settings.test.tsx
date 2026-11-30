import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '@/test/test-container';
import { MoreScreen } from './screens/more-screen';
import { ShortcutsScreen } from './screens/shortcuts-screen';

describe('atajo de Apple Pay', () => {
  test('crea la clave y muestra la URL una sola vez', async () => {
    const { ports } = await renderWithApp(<ShortcutsScreen onBack={jest.fn()} />);
    await fireEvent.changeText(screen.getByLabelText('Nombre del dispositivo'), 'iPhone de David');
    await fireEvent.press(screen.getByRole('button', { name: 'Crear clave para este iPhone' }));
    expect(await screen.findByText(`nido_${'a'.repeat(48)}`)).toBeTruthy();
    expect(screen.getByText('http://supabase.test/functions/v1/api/ingest/apple-pay')).toBeTruthy();
    expect(await screen.findByText('iPhone de David')).toBeTruthy();
    expect(ports.ingestTokens.items).toHaveLength(1);
  });
});

describe('menú Más', () => {
  test('lleva a cada sección', async () => {
    const onNavigate = jest.fn();
    await renderWithApp(<MoreScreen onNavigate={onNavigate} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Presupuesto' }));
    expect(onNavigate).toHaveBeenCalledWith('budget');
  });
});
