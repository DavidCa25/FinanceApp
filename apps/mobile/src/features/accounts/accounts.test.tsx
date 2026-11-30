import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderWithApp } from '@/test/test-container';
import { AccountFormScreen } from './screens/account-form-screen';
import { AccountsScreen } from './screens/accounts-screen';

describe('tarjetas', () => {
  test('agrega una tarjeta de crédito con límite y corte', async () => {
    const onDone = jest.fn();
    const { ports } = await renderWithApp(<AccountFormScreen onDone={onDone} />);
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Stori');
    await fireEvent.changeText(screen.getByLabelText('Límite de crédito'), '12,000');
    await fireEvent.changeText(screen.getByLabelText('Día de corte'), '12');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(ports.accounts.items[0]).toMatchObject({
      name: 'Stori',
      kind: 'credit',
      statementDay: 12,
    });
    expect(ports.accounts.items[0]?.creditLimit?.toPesos()).toBe(12_000);
  });

  test('una cuenta de débito no pide datos de crédito', async () => {
    await renderWithApp(<AccountFormScreen onDone={jest.fn()} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Débito' }));
    expect(screen.queryByLabelText('Límite de crédito')).toBeNull();
  });

  test('muestra el estado vacío con la acción de agregar', async () => {
    const onAdd = jest.fn();
    await renderWithApp(<AccountsScreen onBack={jest.fn()} onAdd={onAdd} onEdit={jest.fn()} />);
    expect(await screen.findByText('Sin cuentas todavía')).toBeTruthy();
  });
});
