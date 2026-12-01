import { pesos } from '@nido/application/testing';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { createTestPorts, renderWithApp, type TestPorts } from '@/test/test-container';
import { AdvisorScreen } from './screens/advisor-screen';
import { LibraryScreen } from './screens/library-screen';
import { WidgetScreen } from './screens/widget-screen';

const seedHousehold = async (ports: TestPorts) => {
  await ports.households.create('Casa');
  await ports.incomes.save({ name: 'Sueldo', amount: pesos(10_000), kind: 'fixed' });
  for (const month of ['2026-09', '2026-10', '2026-11']) {
    await ports.transactions.create({
      kind: 'expense',
      amount: pesos(17_000),
      occurredAt: new Date(`${month}-10T12:00:00`),
      merchant: 'Renta',
      categoryId: 'home',
      accountId: null,
      note: null,
      status: 'confirmed',
      split: 'personal',
      visibility: 'shared',
      source: 'manual',
    });
  }
};

const navigation = { onBack: jest.fn(), onOpenLibrary: jest.fn(), onOpenWidget: jest.fn() };

describe('consejero', () => {
  test('muestra el consejo del día, su salud financiera y aprende de la respuesta', async () => {
    const ports = createTestPorts();
    await seedHousehold(ports);
    await renderWithApp(<AdvisorScreen {...navigation} />, ports);
    expect(await screen.findByText('Consejo del día')).toBeTruthy();
    expect(await screen.findByText('15 %')).toBeTruthy();
    expect(screen.getByText(/^Su número: /)).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Lo voy a intentar' }));
    expect(await screen.findByText(/Medimos cómo va ese número/)).toBeTruthy();
    await waitFor(() => expect(ports.tips.items[0]?.feedback).toBe('will-try'));
  });

  test('la biblioteca cita sus libros y el widget trae el script con la URL de la API', async () => {
    await renderWithApp(<LibraryScreen onBack={jest.fn()} />);
    expect(screen.getByText('Sube tu ahorro con cada aumento')).toBeTruthy();
    expect(screen.getByText('George S. Clason, «El hombre más rico de Babilonia»')).toBeTruthy();
    await renderWithApp(<WidgetScreen onBack={jest.fn()} />);
    expect(screen.getByText(/http:\/\/supabase\.test\/functions\/v1\/api\/widget/)).toBeTruthy();
  });
});
