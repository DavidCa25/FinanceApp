import { pesos } from '@nido/application/testing';
import { CalendarDate } from '@nido/domain';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { createTestPorts, renderWithApp, type TestPorts } from '@/test/test-container';
import { AlertsScreen } from './screens/alerts-screen';
import { BirthdaysScreen } from './screens/birthdays-screen';
import { CalendarScreen } from './screens/calendar-screen';
import { InstallmentsScreen } from './screens/installments-screen';
import { RulesScreen } from './screens/rules-screen';
import { SubscriptionsScreen } from './screens/subscriptions-screen';

const seedCharge = async (ports: TestPorts, merchant: string, amount: number, isoDate: string) => {
  await ports.transactions.create({
    kind: 'expense',
    amount: pesos(amount),
    occurredAt: new Date(`${isoDate}T12:00:00`),
    merchant,
    categoryId: null,
    accountId: null,
    note: null,
    status: 'confirmed',
    split: 'personal',
    visibility: 'shared',
    source: 'notification',
  });
};

describe('avisos', () => {
  test('muestra los avisos, los marca como leídos y explica cómo activar push', async () => {
    const ports = createTestPorts();
    ports.alerts.items.push({
      id: 'a1',
      ruleId: 'card-near-limit',
      severity: 'danger',
      title: 'BBVA Azul al 102 % del límite',
      body: 'Usado $46,000 de $45,000.',
      createdAt: new Date('2026-12-06T09:00:00'),
      read: false,
    });
    await renderWithApp(<AlertsScreen onBack={jest.fn()} onOpenRules={jest.fn()} />, ports);
    expect(await screen.findByText('BBVA Azul al 102 % del límite')).toBeTruthy();
    expect(screen.getByText('Urgente')).toBeTruthy();
    expect(screen.getByText(/agrega Nido a tu pantalla de inicio/)).toBeTruthy();
    await waitFor(() => expect(ports.alerts.items[0]?.read).toBe(true));
  });

  test('las reglas se ajustan y se guardan', async () => {
    const ports = createTestPorts();
    await renderWithApp(<RulesScreen onBack={jest.fn()} />, ports);
    const field = await screen.findByLabelText('Uso del límite de una tarjeta (%)');
    expect(field.props.value).toBe('70');
    await fireEvent.changeText(field, '60');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar reglas' }));
    expect(await screen.findByText('Reglas guardadas.')).toBeTruthy();
    expect(ports.ruleSettings.settings).toMatchObject({
      cardLimitPercent: 60,
      creditVsIncomePercent: 30,
    });
    expect(ports.ruleSettings.settings?.smallSpendCap.cents).toBe(80_000);
  });
});

describe('meses sin intereses', () => {
  test('agrega una compra a meses y simula otra', async () => {
    const ports = createTestPorts();
    await renderWithApp(<InstallmentsScreen onBack={jest.fn()} />, ports);
    expect(await screen.findByText('Sin compras a meses')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('¿Qué compraste?'), 'Pantalla');
    await fireEvent.changeText(screen.getByLabelText('Total de la compra ($)'), '12000');
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar' }));
    expect(await screen.findByText('Pantalla')).toBeTruthy();
    expect(screen.getByText('1 de 12 pagos · $1,000/mes')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Precio ($)'), '6000');
    expect(await screen.findByText('Tu compromiso mensual quedaría en $2,000.')).toBeTruthy();
    expect(ports.installments.items[0]).toMatchObject({ description: 'Pantalla', months: 12 });
  });
});

describe('suscripciones', () => {
  test('detecta un cargo mensual y se puede marcar como cancelada', async () => {
    const ports = createTestPorts();
    for (const date of ['2026-09-05', '2026-10-05', '2026-11-05'])
      await seedCharge(ports, 'NETFLIX.COM', 299, date);
    await seedCharge(ports, 'Liverpool', 1_500, '2026-11-10');
    await renderWithApp(<SubscriptionsScreen onBack={jest.fn()} />, ports);
    expect(await screen.findByText('NETFLIX.COM')).toBeTruthy();
    expect(screen.queryByText('Liverpool')).toBeNull();
    expect(screen.getByText('Streaming')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Ya la cancelé' }));
    expect(await screen.findByText('Ocultas')).toBeTruthy();
    expect(ports.subscriptionDecisions.decisions.get('netflix com')).toBe('cancelled');
  });
});

describe('cumpleaños y calendario', () => {
  test('agrega un cumpleaños y muestra cuánto falta', async () => {
    const ports = createTestPorts();
    await renderWithApp(<BirthdaysScreen onBack={jest.fn()} />, ports);
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Mamá');
    await fireEvent.changeText(screen.getByLabelText('Fecha de nacimiento'), '1968-12-10');
    await fireEvent.changeText(
      screen.getByLabelText('Presupuesto de regalo (opcional, $)'),
      '1500',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar' }));
    expect(await screen.findByText('Mamá')).toBeTruthy();
    expect(screen.getByText('En 4 días · 10 dic 2026 · cumple 58 · Regalo: $1,500')).toBeTruthy();
  });

  test('crea la liga del calendario para iCloud', async () => {
    await renderWithApp(<CalendarScreen onBack={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Crear liga del calendario' }));
    expect(
      await screen.findByText(
        `webcal://supabase.test/functions/v1/api/calendar/cal_${'1'.padStart(48, '0')}.ics`,
      ),
    ).toBeTruthy();
  });
});

/** El simulador de MSI va antes que el formulario: se toma el último elemento. */
const lastOf = <T,>(items: readonly T[]): T => {
  const last = items.at(-1);
  if (last === undefined) throw new Error('no se encontró el elemento');
  return last;
};

describe('corregir MSI y cumpleaños', () => {
  test('corrige el total y los meses de una compra a MSI', async () => {
    const ports = createTestPorts();
    await ports.installments.create({
      description: 'Pantalla',
      total: pesos(12_000),
      months: 12,
      firstPayment: CalendarDate.parse('2026-10-15'),
      accountId: null,
      visibility: 'shared',
    });
    await renderWithApp(<InstallmentsScreen onBack={jest.fn()} />, ports);
    await fireEvent.press(await screen.findByRole('button', { name: 'Editar' }));
    expect(screen.getByText('Editar Pantalla')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Total de la compra ($)'), '9,000');
    await fireEvent.press(lastOf(screen.getAllByRole('radio', { name: '6 MSI' })));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(ports.installments.items[0]?.months).toBe(6));
    expect(ports.installments.items[0]?.total.toPesos()).toBe(9_000);
    expect(ports.installments.items).toHaveLength(1);
  });

  test('corrige la fecha de un cumpleaños sin año', async () => {
    const ports = createTestPorts();
    await ports.people.save({
      name: 'Mamá',
      relation: null,
      birthMonth: 3,
      birthDay: 10,
      birthYear: null,
      giftBudget: pesos(1_000),
      visibility: 'shared',
    });
    await renderWithApp(<BirthdaysScreen onBack={jest.fn()} />, ports);
    await fireEvent.press(await screen.findByRole('button', { name: 'Editar' }));
    expect(screen.getByLabelText('Fecha de nacimiento').props.value).toBe('2000-03-10');
    await fireEvent.changeText(screen.getByLabelText('Fecha de nacimiento'), '2000-03-12');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(ports.people.items[0]?.birthDay).toBe(12));
    expect(ports.people.items[0]?.birthYear).toBeNull();
  });
});
