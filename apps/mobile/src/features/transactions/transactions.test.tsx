import { pesos } from '@nido/application/testing';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { chooseOption } from '@/test/choose-option';
import { createTestPorts, renderWithApp, type TestPorts } from '@/test/test-container';
import { InboxScreen } from './screens/inbox-screen';
import { MovementsScreen } from './screens/movements-screen';
import { QuickEntryScreen } from './screens/quick-entry-screen';
import { TransactionDetailScreen } from './screens/transaction-detail-screen';

const seedPending = async (ports: TestPorts, merchant: string, amount: number) => {
  const created = await ports.transactions.create({
    kind: 'expense',
    amount: pesos(amount),
    occurredAt: new Date('2026-12-06T09:12:00'),
    merchant,
    categoryId: 'small-spend',
    accountId: null,
    note: null,
    status: 'pending',
    split: 'personal',
    visibility: 'shared',
    source: 'apple_pay',
  });
  if (!created.ok) throw new Error('seed');
  return created.value;
};

describe('registro rápido', () => {
  test('teclea el monto, escribe el comercio y guarda confirmado', async () => {
    const onDone = jest.fn();
    const { ports } = await renderWithApp(<QuickEntryScreen onDone={onDone} />);
    for (const key of ['3', '5', '0'])
      await fireEvent.press(screen.getByRole('button', { name: key }));
    expect(screen.getByLabelText('Monto $350')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('¿En qué?'), 'Superama');
    await fireEvent.press(screen.getByRole('radio', { name: 'Mitad' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(ports.transactions.items[0]).toMatchObject({
      merchant: 'Superama',
      categoryId: 'groceries',
      split: 'equal',
      status: 'confirmed',
    });
  });

  test('no deja guardar sin monto', async () => {
    await renderWithApp(<QuickEntryScreen onDone={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  });
});

describe('bandeja', () => {
  test('confirma con un toque y queda vacía', async () => {
    const ports = createTestPorts();
    await seedPending(ports, 'Starbucks Reforma', 89);
    await renderWithApp(<InboxScreen onOpenTransaction={jest.fn()} onTeach={jest.fn()} />, ports);
    expect(await screen.findByText('Starbucks Reforma')).toBeTruthy();
    expect(screen.getByText('Apple Pay')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Correcto' }));
    expect(await screen.findByText('Todo al día')).toBeTruthy();
    expect(ports.transactions.items[0]?.status).toBe('confirmed');
  });

  test('«Cambiar» abre el detalle del movimiento', async () => {
    const ports = createTestPorts();
    const pending = await seedPending(ports, 'OXXO', 62);
    const onOpen = jest.fn();
    await renderWithApp(<InboxScreen onOpenTransaction={onOpen} onTeach={jest.fn()} />, ports);
    await fireEvent.press(await screen.findByRole('button', { name: 'Cambiar' }));
    expect(onOpen).toHaveBeenCalledWith(pending.id);
  });
});

describe('detalle', () => {
  test('confirma un pendiente corrigiendo categoría y muestra el reparto proporcional', async () => {
    const ports = createTestPorts();
    const pending = await seedPending(ports, 'Superama', 1_000);
    await ports.incomes.save({ name: 'Sueldo', amount: pesos(6_000), kind: 'fixed' });
    ports.incomes.items.push({
      id: 'pareja',
      userId: 'user-2',
      name: 'Sueldo',
      amount: pesos(4_000),
      kind: 'fixed',
    });
    const onDone = jest.fn();
    await renderWithApp(<TransactionDetailScreen id={pending.id} onDone={onDone} />, ports);
    await screen.findByLabelText('Monto');
    await chooseOption('Categoría', 'Súper');
    await fireEvent.press(screen.getByRole('radio', { name: 'Proporcional' }));
    expect(await screen.findByText('A tu pareja le toca $400')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(ports.transactions.items[0]).toMatchObject({
      status: 'confirmed',
      categoryId: 'groceries',
      split: 'proportional',
    });
    // La corrección se aprende: la próxima compra en Superama ya llega como «Súper».
    expect(ports.capture.categories).toEqual([
      { merchantKey: 'superama', categoryId: 'groceries' },
    ]);
  });
});

describe('bandeja: duplicados y avisos por enseñar', () => {
  test('«Es el mismo» descarta el posible duplicado', async () => {
    const ports = createTestPorts();
    const pending = await seedPending(ports, 'Google Cloud', 850);
    const index = ports.transactions.items.findIndex((item) => item.id === pending.id);
    ports.transactions.items[index] = {
      ...pending,
      source: 'email',
      capture: { cardLast4: '8507', originalAmount: null, possibleDuplicateOf: 'tx-otro' },
    };
    await renderWithApp(<InboxScreen onOpenTransaction={jest.fn()} onTeach={jest.fn()} />, ports);
    expect(await screen.findByText('¿Duplicado?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Es el mismo' }));
    expect(await screen.findByText('Todo al día')).toBeTruthy();
    expect(ports.transactions.items[index]?.status).toBe('discarded');
  });

  test('una compra en dólares pide poner el monto en pesos', async () => {
    const ports = createTestPorts();
    const pending = await seedPending(ports, 'Holiday Inn', 2.46);
    ports.transactions.items[0] = {
      ...pending,
      capture: {
        cardLast4: '1234',
        originalAmount: { cents: 246, currency: 'USD' },
        possibleDuplicateOf: null,
      },
    };
    const onOpen = jest.fn();
    await renderWithApp(<InboxScreen onOpenTransaction={onOpen} onTeach={jest.fn()} />, ports);
    expect(await screen.findByText('USD 2.46 · confirma el monto en pesos')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Poner monto en pesos' }));
    expect(onOpen).toHaveBeenCalledWith(pending.id);
  });

  test('los avisos no reconocidos aparecen para enseñarlos o descartarlos', async () => {
    const ports = createTestPorts();
    ports.capture.events.push({
      id: 'e1',
      channel: 'notification',
      source: 'Plata',
      message: 'Plata. Gastaste $120.00 - CINEPOLIS',
      receivedAt: new Date('2026-12-06T10:00:00'),
      status: 'unrecognized',
      transactionId: null,
    });
    const onTeach = jest.fn();
    await renderWithApp(<InboxScreen onOpenTransaction={jest.fn()} onTeach={onTeach} />, ports);
    expect(await screen.findByText('Plata. Gastaste $120.00 - CINEPOLIS')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Enseñar formato' }));
    expect(onTeach).toHaveBeenCalledWith('e1');
    await fireEvent.press(screen.getByRole('button', { name: 'No es un gasto' }));
    await waitFor(() =>
      expect(screen.queryByText('Plata. Gastaste $120.00 - CINEPOLIS')).toBeNull(),
    );
    expect(ports.capture.events[0]?.status).toBe('ignored');
  });
});

describe('movimientos', () => {
  test('lista confirmados agrupados por día y busca por comercio', async () => {
    const ports = createTestPorts();
    for (const merchant of ['Superama', 'Uber']) {
      await ports.transactions.create({
        kind: 'expense',
        amount: pesos(100),
        occurredAt: new Date(),
        merchant,
        categoryId: null,
        accountId: null,
        note: null,
        status: 'confirmed',
        split: 'personal',
        visibility: 'shared',
        source: 'manual',
      });
    }
    await renderWithApp(
      <MovementsScreen onBack={jest.fn()} onOpenTransaction={jest.fn()} />,
      ports,
    );
    expect(await screen.findByText('Superama')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Buscar comercio'), 'uber');
    await waitFor(() => expect(screen.queryByText('Superama')).toBeNull());
    expect(screen.getByText('Uber')).toBeTruthy();
  });
});

describe('ubicación de Apple Pay', () => {
  test('el detalle muestra dónde fue y abre Mapas', async () => {
    const ports = createTestPorts();
    const pending = await seedPending(ports, 'Starbucks Reforma', 89);
    const index = ports.transactions.items.findIndex((item) => item.id === pending.id);
    ports.transactions.items[index] = {
      ...pending,
      location: { latitude: 19.43, longitude: -99.16, label: 'Juárez, CDMX' },
    };
    const openURL = jest.spyOn(require('react-native').Linking, 'openURL').mockResolvedValue(true);
    await renderWithApp(<TransactionDetailScreen id={pending.id} onDone={jest.fn()} />, ports);
    expect(await screen.findByText('Apple Pay · Juárez, CDMX')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver dónde fue' }));
    expect(openURL).toHaveBeenCalledWith(
      'https://maps.apple.com/?ll=19.43,-99.16&q=Ju%C3%A1rez%2C%20CDMX',
    );
  });
});

describe('corregir un movimiento', () => {
  test('corrige monto, comercio y fecha de un movimiento mal leído', async () => {
    const ports = createTestPorts();
    const pending = await seedPending(ports, 'STARBUCKS 0231', 1_250);
    const onDone = jest.fn();
    await renderWithApp(<TransactionDetailScreen id={pending.id} onDone={onDone} />, ports);
    await fireEvent.changeText(await screen.findByLabelText('Monto'), '125');
    await fireEvent.changeText(screen.getByLabelText('Comercio o concepto'), 'Starbucks');
    await fireEvent.changeText(screen.getByLabelText('Fecha'), '2026-12-05');
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const saved = ports.transactions.items[0];
    expect(saved?.amount.toPesos()).toBe(125);
    expect(saved?.merchant).toBe('Starbucks');
    expect(saved?.occurredAt.getDate()).toBe(5);
    expect(saved?.occurredAt.getHours()).toBe(9);
  });

  test('no deja guardar un monto inválido', async () => {
    const ports = createTestPorts();
    const pending = await seedPending(ports, 'OXXO', 62);
    await renderWithApp(<TransactionDetailScreen id={pending.id} onDone={jest.fn()} />, ports);
    await fireEvent.changeText(await screen.findByLabelText('Monto'), '0');
    expect(screen.getByText('Escribe un monto mayor a cero.')).toBeTruthy();
  });

  test('borrar pide confirmación y lo descarta', async () => {
    const ports = createTestPorts();
    const pending = await seedPending(ports, 'Doble cargo', 300);
    const onDone = jest.fn();
    await renderWithApp(<TransactionDetailScreen id={pending.id} onDone={onDone} />, ports);
    await fireEvent.press(await screen.findByRole('button', { name: 'Borrar movimiento' }));
    expect(ports.transactions.items[0]?.status).toBe('pending');
    await fireEvent.press(screen.getByRole('button', { name: 'Sí, borrar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(ports.transactions.items[0]?.status).toBe('discarded');
  });
});
