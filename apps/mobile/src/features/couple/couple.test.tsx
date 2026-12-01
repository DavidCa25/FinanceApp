import { pesos } from '@nido/application/testing';
import { CalendarDate } from '@nido/domain';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { createTestPorts, renderWithApp } from '@/test/test-container';
import { BalanceScreen } from './screens/balance-screen';
import { LoansScreen } from './screens/loans-screen';

describe('saldo entre ustedes', () => {
  test('dice quién le debe a quién y permite quedar a mano', async () => {
    const ports = createTestPorts();
    await ports.households.create('Casa');
    const household = ports.households.household;
    if (!household) throw new Error('hogar');
    ports.households.household = {
      ...household,
      members: [...household.members, { userId: 'user-2', displayName: 'Ana', role: 'member' }],
    };
    await ports.transactions.create({
      kind: 'expense',
      amount: pesos(1_000),
      occurredAt: new Date('2026-12-05T12:00:00'),
      merchant: 'Superama',
      categoryId: 'groceries',
      accountId: null,
      note: null,
      status: 'confirmed',
      split: 'equal',
      visibility: 'shared',
      source: 'manual',
    });
    await renderWithApp(<BalanceScreen onBack={jest.fn()} />, ports);
    expect(await screen.findByText('Ana le debe a David')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar pago' }));
    expect(await screen.findByText('Están a mano')).toBeTruthy();
    expect(ports.settlements.items[0]).toMatchObject({ fromUser: 'user-2', toUser: 'user-1' });
  });
});

describe('préstamos', () => {
  test('registra un préstamo y un abono', async () => {
    const ports = createTestPorts();
    await renderWithApp(<LoansScreen onBack={jest.fn()} />, ports);
    await fireEvent.changeText(await screen.findByLabelText('¿Con quién?'), 'Luis');
    await fireEvent.changeText(screen.getByLabelText('Monto ($)'), '3000');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar préstamo' }));
    expect(await screen.findByText('Falta $3,000')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Abono ($)'), '1000');
    await fireEvent.press(screen.getByRole('button', { name: 'Abonar' }));
    expect(await screen.findByText('Falta $2,000')).toBeTruthy();
  });
});

describe('corregir préstamos y pagos entre ustedes', () => {
  const seedLoan = async () => {
    const ports = createTestPorts();
    const created = await ports.loans.create({
      counterparty: 'Primo',
      direction: 'lent',
      principal: pesos(3_000),
      dueDate: null,
      visibility: 'shared',
    });
    if (!created.ok) throw new Error('seed');
    await ports.loans.addPayment(created.value.id, pesos(30_000));
    return ports;
  };

  test('corrige el préstamo con el mismo formulario', async () => {
    const ports = await seedLoan();
    await renderWithApp(<LoansScreen onBack={jest.fn()} />, ports);
    await fireEvent.press(await screen.findByRole('button', { name: 'Editar' }));
    expect(screen.getByText('Editar préstamo con Primo')).toBeTruthy();
    const [editedAmount] = screen.getAllByLabelText('Monto ($)');
    if (!editedAmount) throw new Error('sin campo de monto');
    await fireEvent.changeText(editedAmount, '3500');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(ports.loans.items[0]?.principal.toPesos()).toBe(3_500));
  });

  test('deshace un abono equivocado', async () => {
    const ports = await seedLoan();
    await renderWithApp(<LoansScreen onBack={jest.fn()} />, ports);
    await fireEvent.press(await screen.findByRole('button', { name: 'Deshacer' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Sí, deshacer' }));
    await waitFor(() => expect(ports.loans.items[0]?.payments).toHaveLength(0));
  });

  test('borra un pago entre ustedes que registró por error', async () => {
    const ports = createTestPorts();
    await ports.households.create('Casa');
    const household = ports.households.household;
    if (!household) throw new Error('hogar');
    ports.households.household = {
      ...household,
      members: [...household.members, { userId: 'user-2', displayName: 'Ana', role: 'member' }],
    };
    await ports.settlements.create({
      fromUser: 'user-1',
      toUser: 'user-2',
      amount: pesos(500),
      paidOn: CalendarDate.parse('2026-12-01'),
    });
    await renderWithApp(<BalanceScreen onBack={jest.fn()} />, ports);
    await fireEvent.press(await screen.findByRole('button', { name: 'Borrar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Sí, borrar' }));
    await waitFor(() => expect(ports.settlements.items).toHaveLength(0));
  });
});
