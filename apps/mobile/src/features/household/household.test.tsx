import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { createTestPorts, renderWithApp } from '@/test/test-container';
import { HouseholdSetupScreen } from './screens/household-setup-screen';
import { PartnerScreen } from './screens/partner-screen';

describe('hogar', () => {
  test('crear el hogar con su nombre', async () => {
    const { ports } = await renderWithApp(<HouseholdSetupScreen />);
    await fireEvent.changeText(screen.getByLabelText('Nombre del hogar'), 'Casa Casillas');
    await fireEvent.press(screen.getByRole('button', { name: 'Crear hogar' }));
    expect(await screen.findByLabelText('Nombre del hogar')).toBeTruthy();
    expect(ports.households.household?.name).toBe('Casa Casillas');
  });

  test('un código inválido muestra el error sin salir de la pantalla', async () => {
    await renderWithApp(<HouseholdSetupScreen />);
    await fireEvent.changeText(screen.getByLabelText('Código de 6 caracteres'), '12');
    await fireEvent.press(screen.getByRole('button', { name: 'Unirme' }));
    expect(await screen.findByText('El código tiene 6 letras o números.')).toBeTruthy();
  });

  test('genera el código para invitar a la pareja', async () => {
    const { ports } = await renderWithApp(<PartnerScreen onBack={jest.fn()} />);
    await ports.households.create('Casa');
    await fireEvent.press(await screen.findByRole('button', { name: 'Generar código' }));
    expect(await screen.findByText('ABC234')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Compartir código' })).toBeTruthy();
  });
});

describe('nombre del hogar', () => {
  test('se puede cambiar', async () => {
    const ports = createTestPorts();
    await ports.households.create('Casa');
    await renderWithApp(<PartnerScreen onBack={jest.fn()} />, ports);
    await fireEvent.press(await screen.findByRole('button', { name: 'Cambiar nombre' }));
    await fireEvent.changeText(screen.getByLabelText('Nombre del hogar'), 'Casa Casillas');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar nombre' }));
    await waitFor(() => expect(ports.households.household?.name).toBe('Casa Casillas'));
  });
});
