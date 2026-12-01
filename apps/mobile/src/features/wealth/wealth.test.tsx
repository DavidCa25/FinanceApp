import { pesos } from '@nido/application/testing';
import { fireEvent, screen } from '@testing-library/react-native';
import { TransactionDetailScreen } from '@/features/transactions';
import { createTestPorts, renderWithApp } from '@/test/test-container';
import { AguinaldoScreen } from './screens/aguinaldo-screen';
import { AnnualScreen } from './screens/annual-screen';
import { DeductiblesScreen } from './screens/deductibles-screen';
import { MoneyDateScreen } from './screens/money-date-screen';
import { NetWorthScreen } from './screens/net-worth-screen';

describe('planeación', () => {
  test('gasto anual: cuánto apartar por quincena', async () => {
    const ports = createTestPorts();
    await renderWithApp(<AnnualScreen onBack={jest.fn()} />, ports);
    await fireEvent.changeText(await screen.findByLabelText('Nombre'), 'Predial');
    await fireEvent.changeText(screen.getByLabelText('Monto ($)'), '2400');
    await fireEvent.changeText(screen.getByLabelText('Día'), '31');
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar' }));
    expect(await screen.findByText('$600')).toBeTruthy();
  });

  test('aguinaldo: tres planes', async () => {
    await renderWithApp(<AguinaldoScreen onBack={jest.fn()} />);
    await fireEvent.changeText(screen.getByLabelText('¿Cuánto les llega? ($)'), '20000');
    await fireEvent.press(screen.getByRole('button', { name: 'Ver planes' }));
    expect(await screen.findByText('Equilibrado')).toBeTruthy();
    expect(screen.getByText('Salir de deudas')).toBeTruthy();
    expect(screen.getByText('Ahorrar más')).toBeTruthy();
  });

  test('patrimonio: agregar una inversión lo sube', async () => {
    const ports = createTestPorts();
    await renderWithApp(<NetWorthScreen onBack={jest.fn()} />, ports);
    await fireEvent.changeText(await screen.findByLabelText('Nombre'), 'CETES');
    await fireEvent.changeText(screen.getByLabelText('Valor actual ($)'), '25000');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar inversión' }));
    expect(await screen.findByText('CETES · $25,000')).toBeTruthy();
    expect(ports.investments.items[0]?.kind).toBe('cetes');
  });

  test('deducible: se marca en el detalle y aparece en el resumen del año', async () => {
    const ports = createTestPorts();
    const created = await ports.transactions.create({
      kind: 'expense',
      amount: pesos(800),
      occurredAt: new Date('2026-12-02T12:00:00'),
      merchant: 'Dentista',
      categoryId: 'health',
      accountId: null,
      note: null,
      status: 'confirmed',
      split: 'personal',
      visibility: 'shared',
      source: 'manual',
    });
    if (!created.ok) throw new Error('mov');
    const onDone = jest.fn();
    await renderWithApp(<TransactionDetailScreen id={created.value.id} onDone={onDone} />, ports);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Dentista' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await renderWithApp(<DeductiblesScreen onBack={jest.fn()} />, ports);
    expect(await screen.findByText('Dentista · $800')).toBeTruthy();
  });

  test('cita de dinero: guarda los acuerdos', async () => {
    const ports = createTestPorts();
    await renderWithApp(<MoneyDateScreen onBack={jest.fn()} />, ports);
    await fireEvent.changeText(
      await screen.findByLabelText('Sus acuerdos'),
      'Dos salidas a comer por quincena',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar acuerdos' }));
    expect(await screen.findByText('Dos salidas a comer por quincena')).toBeTruthy();
  });
});
