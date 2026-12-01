import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { chooseOption } from '@/test/choose-option';
import { createTestPorts, renderWithApp } from '@/test/test-container';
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

  test('dibuja cada cuenta como su tarjeta, con el diseño de su banco', async () => {
    const ports = createTestPorts();
    await ports.accounts.create({
      kind: 'credit',
      name: 'Azul',
      institution: 'BBVA',
      last4: '1234',
      visibility: 'shared',
    });
    const onEdit = jest.fn();
    await renderWithApp(
      <AccountsScreen onBack={jest.fn()} onAdd={jest.fn()} onEdit={onEdit} />,
      ports,
    );
    expect(await screen.findByText('•••• 1234')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Editar Azul' }));
    expect(onEdit).toHaveBeenCalled();
  });

  test('guarda el diseño elegido y conserva la foto de la tarjeta', async () => {
    const ports = createTestPorts();
    const created = await ports.accounts.create({
      kind: 'credit',
      name: 'Oro',
      visibility: 'shared',
      cardImagePath: 'household-1/oro.jpg',
    });
    if (!created.ok) throw new Error('seed');
    const onDone = jest.fn();
    await renderWithApp(<AccountFormScreen id={created.value.id} onDone={onDone} />, ports);
    await screen.findByLabelText('Nombre');
    await chooseOption('Diseño', 'BBVA Oro');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(ports.accounts.items[0]).toMatchObject({
      cardStyle: 'bbva-oro',
      cardImagePath: 'household-1/oro.jpg',
    });
  });
});
