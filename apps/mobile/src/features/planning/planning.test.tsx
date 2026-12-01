import { pesos } from '@nido/application/testing';
import { CalendarDate } from '@nido/domain';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { createTestPorts, renderWithApp, type TestPorts } from '@/test/test-container';
import { BudgetScreen } from './screens/budget-screen';
import { GoalDetailScreen } from './screens/goal-detail-screen';
import { HomeScreen } from './screens/home-screen';
import { IncomeScreen } from './screens/income-screen';

const navigation = {
  onOpenInbox: jest.fn(),
  onOpenGoal: jest.fn(),
  onOpenGoals: jest.fn(),
  onOpenIncomes: jest.fn(),
  onOpenBudget: jest.fn(),
  onOpenAlerts: jest.fn(),
  onOpenAdvisor: jest.fn(),
};

const seedPlaya = async (ports: TestPorts) => {
  const goal = await ports.goals.create({
    name: 'Playa en familia',
    target: pesos(32_000),
    saved: pesos(6_000),
    dueDate: CalendarDate.parse('2027-08-14'),
    scope: 'shared',
    project: 'Pareja',
    milestones: [
      { label: 'Anticipo hotel', amount: pesos(8_000), dueDate: CalendarDate.parse('2027-03-15') },
    ],
  });
  if (!goal.ok) throw new Error('seed');
  return goal.value;
};

describe('Inicio', () => {
  test('sin ingresos invita a registrarlos', async () => {
    await renderWithApp(<HomeScreen {...navigation} />);
    expect(await screen.findByText('Registra tus ingresos')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar ingresos' }));
    expect(navigation.onOpenIncomes).toHaveBeenCalled();
  });

  test('muestra lo disponible de la quincena, pendientes y metas', async () => {
    const ports = createTestPorts('2026-11-30T12:00:00');
    await ports.incomes.save({ name: 'Sueldo', amount: pesos(14_500), kind: 'fixed' });
    await ports.transactions.create({
      kind: 'expense',
      amount: pesos(4_080),
      occurredAt: new Date('2026-11-30T10:00:00'),
      merchant: 'Renta',
      categoryId: 'home',
      accountId: null,
      note: null,
      status: 'confirmed',
      split: 'personal',
      visibility: 'shared',
      source: 'manual',
    });
    await seedPlaya(ports);
    await renderWithApp(<HomeScreen {...navigation} />, ports);
    expect(await screen.findByText('$10,420')).toBeTruthy();
    expect(screen.getByText('Playa en familia')).toBeTruthy();
    expect(screen.getByText('$1,625/quincena')).toBeTruthy();
  });
});

describe('meta y tabulador', () => {
  test('calcula $1,625 por quincena y lo divide entre los dos', async () => {
    const ports = createTestPorts('2026-11-30T12:00:00');
    const goal = await seedPlaya(ports);
    await renderWithApp(<GoalDetailScreen id={goal.id} onBack={jest.fn()} />, ports);
    expect(await screen.findByText('16 días de pago hasta la fecha')).toBeTruthy();
    expect(screen.getAllByText('$1,625').length).toBeGreaterThan(1);
    expect(screen.getByText('↳ Anticipo hotel')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Dividir entre los dos' }));
    expect(screen.getByText('$812.50 cada uno')).toBeTruthy();
  });

  test('registrar un aporte actualiza lo ahorrado', async () => {
    const ports = createTestPorts('2026-11-30T12:00:00');
    const goal = await seedPlaya(ports);
    await renderWithApp(<GoalDetailScreen id={goal.id} onBack={jest.fn()} />, ports);
    await fireEvent.changeText(await screen.findByLabelText('Aportar'), '1625');
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar aporte' }));
    await waitFor(() => expect(ports.goals.items[0]?.saved.toPesos()).toBe(7_625));
  });
});

describe('ingresos y días de pago', () => {
  test('agrega un ingreso y guarda un calendario 10 y 25', async () => {
    const { ports } = await renderWithApp(<IncomeScreen onBack={jest.fn()} />);
    await fireEvent.changeText(await screen.findByLabelText('Nombre'), 'Sueldo');
    await fireEvent.changeText(screen.getByLabelText('Monto por día de pago'), '8,700');
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar ingreso' }));
    await waitFor(() => expect(ports.incomes.items[0]?.amount.toPesos()).toBe(8_700));

    await fireEvent.changeText(screen.getByLabelText('Primer día'), '10');
    await fireEvent.changeText(screen.getByLabelText('Segundo día (31 = último)'), '25');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar días de pago' }));
    await waitFor(() => expect(ports.schedules.items[0]?.record.days).toEqual([10, 25]));
  });
});

describe('presupuesto', () => {
  test('propone 40/30/30 y guarda los montos', async () => {
    const ports = createTestPorts();
    await ports.incomes.save({ name: 'Sueldo', amount: pesos(14_500), kind: 'fixed' });
    await renderWithApp(<BudgetScreen onBack={jest.fn()} />, ports);
    expect(await screen.findByText('Sugerencia 40/30/30', { exact: false })).toBeTruthy();
    expect(screen.getByLabelText('Gastos fijos').props.value).toBe('5075');
    await fireEvent.changeText(screen.getByLabelText('Gastos fijos'), '5000');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar presupuesto' }));
    await waitFor(() => expect(ports.budget.allocations.fixed?.toPesos()).toBe(5_000));
  });
});
