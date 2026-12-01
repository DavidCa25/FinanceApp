import { pesos } from '@nido/application/testing';
import { domainError, err } from '@nido/domain';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ProjectDetailScreen, ProjectsScreen } from '@/features/projects';
import { QuickEntryScreen } from '@/features/transactions';
import { chooseOption } from '@/test/choose-option';
import { createTestPorts, renderWithApp } from '@/test/test-container';
import { CategoriesScreen } from './screens/categories-screen';
import { DebtsScreen } from './screens/debts-screen';
import { YourDataSection } from './screens/your-data-section';

const type = async (keys: string) => {
  for (const key of keys) await fireEvent.press(screen.getByRole('button', { name: key }));
};

describe('transferencias y sin internet', () => {
  test('pagar la tarjeta desde débito se registra como transferencia', async () => {
    const ports = createTestPorts();
    await ports.accounts.create({ kind: 'debit', name: 'Nómina', visibility: 'shared' });
    await ports.accounts.create({ kind: 'credit', name: 'Invex', visibility: 'shared' });
    const onDone = jest.fn();
    await renderWithApp(<QuickEntryScreen onDone={onDone} />, ports);
    await fireEvent.press(screen.getByRole('radio', { name: 'Transferencia' }));
    await type('500');
    // «De la cuenta» va primero; «A la cuenta» después.
    const [fromNomina] = await screen.findAllByRole('radio', { name: 'Nómina' });
    if (!fromNomina) throw new Error('cuenta');
    await fireEvent.press(fromNomina);
    const toInvex = screen.getAllByRole('radio', { name: 'Invex' }).at(-1);
    if (!toInvex) throw new Error('cuenta destino');
    await fireEvent.press(toInvex);
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(ports.transactions.items[0]).toMatchObject({ kind: 'transfer', categoryId: null });
  });

  test('sin señal se guarda en el iPhone y lo dice', async () => {
    const ports = createTestPorts();
    ports.transactions.create = async () => err(domainError('NETWORK', 'Sin conexión.'));
    await renderWithApp(<QuickEntryScreen onDone={jest.fn()} />, ports);
    await type('45');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Guardado sin señal')).toBeTruthy();
    expect(ports.offlineQueue.items).toHaveLength(1);
  });
});

describe('proyectos', () => {
  test('crea un proyecto y muestra sus gastos', async () => {
    const ports = createTestPorts();
    await renderWithApp(<ProjectsScreen onBack={jest.fn()} onOpen={jest.fn()} />, ports);
    await fireEvent.changeText(await screen.findByLabelText('Nombre'), 'Wybix');
    await fireEvent.press(screen.getByRole('button', { name: 'Crear proyecto' }));
    expect(await screen.findByText('Wybix')).toBeTruthy();
    const project = ports.projects.items[0];
    if (!project) throw new Error('proyecto');
    await ports.transactions.create({
      kind: 'expense',
      amount: pesos(350),
      occurredAt: new Date('2026-12-05T12:00:00'),
      merchant: 'Croquetas',
      categoryId: null,
      accountId: null,
      note: null,
      status: 'confirmed',
      split: 'personal',
      visibility: 'shared',
      source: 'manual',
      projectId: project.id,
    });
    await renderWithApp(<ProjectDetailScreen id={project.id} onBack={jest.fn()} />, ports);
    expect(await screen.findByText('Croquetas · $350')).toBeTruthy();
  });
});

describe('categorías, deudas y sus datos', () => {
  test('crea y borra una categoría propia', async () => {
    const ports = createTestPorts();
    await renderWithApp(<CategoriesScreen onBack={jest.fn()} />, ports);
    await fireEvent.changeText(await screen.findByLabelText('Nombre'), 'Juliette');
    await fireEvent.press(screen.getByRole('button', { name: 'Crear categoría' }));
    expect(await screen.findByText('Juliette')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Borrar' }));
    expect(screen.getByText('Juliette')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Sí, borrar' }));
    await waitFor(() => expect(screen.queryByText('Juliette')).toBeNull());
  });

  test('plan de deudas con fechas', async () => {
    const ports = createTestPorts();
    const card = await ports.accounts.create({
      kind: 'credit',
      name: 'Invex',
      visibility: 'shared',
      annualRatePercent: 70,
    });
    if (!card.ok) throw new Error('tarjeta');
    await ports.transactions.create({
      kind: 'expense',
      amount: pesos(10_000),
      occurredAt: new Date('2026-12-01T12:00:00'),
      merchant: 'Liverpool',
      categoryId: null,
      accountId: card.value.id,
      note: null,
      status: 'confirmed',
      split: 'personal',
      visibility: 'shared',
      source: 'manual',
    });
    await renderWithApp(<DebtsScreen onBack={jest.fn()} />, ports);
    await fireEvent.changeText(screen.getByLabelText('Abono mensual total ($)'), '2000');
    await fireEvent.press(screen.getByRole('button', { name: 'Ver plan' }));
    expect((await screen.findAllByText(/^Libres de deudas en \d+ meses$/)).length).toBe(2);
    expect(screen.getAllByText(/^Invex: liquidada en el mes \d+$/).length).toBe(2);
  });

  test('borrar la cuenta pide escribir BORRAR', async () => {
    const ports = createTestPorts();
    await renderWithApp(<YourDataSection />, ports);
    const button = screen.getByRole('button', { name: 'Borrar mi cuenta para siempre' });
    expect(button).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Escribe BORRAR para confirmar'), 'borrar');
    await fireEvent.press(screen.getByRole('button', { name: 'Borrar mi cuenta para siempre' }));
    await waitFor(() => expect(ports.lifecycle.deleted).toBe(true));
  });
});

describe('corregir proyectos y categorías', () => {
  test('renombra un proyecto y cambia su emoji', async () => {
    const ports = createTestPorts();
    const created = await ports.projects.create({
      name: 'Wybx',
      emoji: null,
      visibility: 'shared',
    });
    if (!created.ok) throw new Error('seed');
    await renderWithApp(<ProjectDetailScreen id={created.value.id} onBack={jest.fn()} />, ports);
    await fireEvent.press(await screen.findByRole('button', { name: 'Cambiar nombre o emoji' }));
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Wybix');
    await fireEvent.changeText(screen.getByLabelText('Emoji (opcional)'), '🐶');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() =>
      expect(ports.projects.items[0]).toMatchObject({ name: 'Wybix', emoji: '🐶' }),
    );
  });

  test('cambia el concepto de una categoría propia', async () => {
    const ports = createTestPorts();
    await ports.categories.create({ name: 'Gasolina', concept: 'variable', isSmallSpend: false });
    await renderWithApp(<CategoriesScreen onBack={jest.fn()} />, ports);
    await fireEvent.press(await screen.findByRole('button', { name: 'Editar' }));
    expect(screen.getByText('Editar Gasolina')).toBeTruthy();
    await chooseOption('Cuenta en el presupuesto como', 'Fijos');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() =>
      expect(ports.categories.categories.find((item) => item.name === 'Gasolina')?.concept).toBe(
        'fixed',
      ),
    );
  });
});

describe('controles nuevos', () => {
  test('«Es gasto hormiga» es un interruptor', async () => {
    const ports = createTestPorts();
    await renderWithApp(<CategoriesScreen onBack={jest.fn()} />, ports);
    const toggle = await screen.findByRole('switch', { name: 'Es gasto hormiga' });
    expect(toggle.props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(toggle);
    expect(
      screen.getByRole('switch', { name: 'Es gasto hormiga' }).props.accessibilityState,
    ).toMatchObject({
      checked: true,
    });
  });
});
