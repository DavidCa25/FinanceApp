import { pesos } from '@nido/application/testing';
import { CalendarDate } from '@nido/domain';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { chooseOption } from '@/test/choose-option';
import { createTestPorts, renderWithApp, type TestPorts } from '@/test/test-container';
import { BudgetScreen } from './screens/budget-screen';
import { GoalDetailScreen } from './screens/goal-detail-screen';
import { GoalFormScreen } from './screens/goal-form-screen';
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
    expect(screen.getByText('$1,625 por día de pago')).toBeTruthy();
  });
});

describe('meta y tabulador', () => {
  test('calcula $1,625 por quincena y lo divide entre los dos', async () => {
    const ports = createTestPorts('2026-11-30T12:00:00');
    const goal = await seedPlaya(ports);
    await renderWithApp(
      <GoalDetailScreen id={goal.id} onBack={jest.fn()} onEdit={jest.fn()} />,
      ports,
    );
    expect(await screen.findByText('16 días de pago hasta la fecha')).toBeTruthy();
    expect(screen.getAllByText('$1,625').length).toBeGreaterThan(1);
    expect(screen.getByText('↳ Anticipo hotel')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Dividir entre los dos' }));
    expect(screen.getByText('$812.50 cada uno')).toBeTruthy();
  });

  test('registrar un aporte actualiza lo ahorrado', async () => {
    const ports = createTestPorts('2026-11-30T12:00:00');
    const goal = await seedPlaya(ports);
    await renderWithApp(
      <GoalDetailScreen id={goal.id} onBack={jest.fn()} onEdit={jest.fn()} />,
      ports,
    );
    await fireEvent.changeText(await screen.findByLabelText('Aportar'), '1625');
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar aporte' }));
    await waitFor(() => expect(ports.goals.items[0]?.saved.toPesos()).toBe(7_625));
  });
});

describe('corregir una meta', () => {
  test('edita el monto y conserva el anticipo', async () => {
    const ports = createTestPorts('2026-11-30T12:00:00');
    const goal = await seedPlaya(ports);
    const onDone = jest.fn();
    await renderWithApp(<GoalFormScreen id={goal.id} onDone={onDone} />, ports);
    const target = await screen.findByLabelText('Monto total');
    expect(screen.getByLabelText('Concepto').props.value).toBe('Anticipo hotel');
    await fireEvent.changeText(target, '40000');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(goal.id));
    expect(ports.goals.items[0]?.target.toPesos()).toBe(40_000);
    expect(ports.goals.items[0]?.saved.toPesos()).toBe(6_000);
    expect(ports.goals.items[0]?.milestones).toHaveLength(1);
  });

  test('quita un aporte equivocado con confirmación', async () => {
    const ports = createTestPorts('2026-11-30T12:00:00');
    const goal = await seedPlaya(ports);
    await renderWithApp(
      <GoalDetailScreen id={goal.id} onBack={jest.fn()} onEdit={jest.fn()} />,
      ports,
    );
    await fireEvent.press(await screen.findByRole('button', { name: 'Quitar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Sí, quitar' }));
    await waitFor(() => expect(ports.goals.items[0]?.saved.toPesos()).toBe(0));
  });

  test('archiva la meta con confirmación', async () => {
    const ports = createTestPorts('2026-11-30T12:00:00');
    const goal = await seedPlaya(ports);
    const onBack = jest.fn();
    await renderWithApp(
      <GoalDetailScreen id={goal.id} onBack={onBack} onEdit={jest.fn()} />,
      ports,
    );
    await fireEvent.press(await screen.findByRole('button', { name: 'Archivar meta' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Sí, archivar' }));
    await waitFor(() => expect(onBack).toHaveBeenCalled());
    expect(ports.goals.items).toHaveLength(0);
  });
});

describe('ingresos y días de pago', () => {
  test('el sueldo mensual se reparte por quincena y guarda un calendario 10 y 25', async () => {
    const { ports } = await renderWithApp(<IncomeScreen onBack={jest.fn()} />);
    await fireEvent.changeText(await screen.findByLabelText('Nombre'), 'Sueldo');
    await fireEvent.changeText(screen.getByLabelText('Monto'), '17,400');
    expect(await screen.findByText(/Te llegarán .*8,700.* por quincena/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar ingreso' }));
    await waitFor(() => expect(ports.incomes.items[0]?.amount.toPesos()).toBe(8_700));

    await fireEvent.changeText(screen.getByLabelText('Primer día'), '10');
    await fireEvent.changeText(screen.getByLabelText('Segundo día (31 = último)'), '25');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar días de pago' }));
    await waitFor(() => expect(ports.schedules.items[0]?.record.days).toEqual([10, 25]));
  });
});

describe('editar un ingreso', () => {
  test('corrige un sueldo capturado por quincena cuando en realidad era mensual', async () => {
    const ports = createTestPorts();
    await ports.incomes.save({ name: 'Sueldo', amount: pesos(13_500), kind: 'fixed' });
    await renderWithApp(<IncomeScreen onBack={jest.fn()} />, ports);
    await fireEvent.press(await screen.findByRole('button', { name: 'Editar' }));
    expect(screen.getByText('Editar Sueldo')).toBeTruthy();
    await chooseOption('¿Cómo es ese monto?', 'Al mes');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(ports.incomes.items[0]?.amount.toPesos()).toBe(6_750));
    expect(ports.incomes.items).toHaveLength(1);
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
