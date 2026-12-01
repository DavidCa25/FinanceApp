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

describe('unirme al hogar de mi pareja', () => {
  const partnerHousehold = {
    id: 'household-ana',
    name: 'Casa de Ana',
    defaultSplit: 'proportional' as const,
    members: [{ userId: 'ana', displayName: 'Ana', role: 'owner' as const }],
  };

  test('pide confirmación y después se une al hogar de su pareja', async () => {
    const ports = createTestPorts();
    await ports.households.create('Mi casa');
    ports.households.partnerInvites.set('KQ7N2X', partnerHousehold);
    await renderWithApp(<PartnerScreen onBack={jest.fn()} />, ports);

    await fireEvent.changeText(await screen.findByLabelText('Código de tu pareja'), 'kq7n2x');
    await fireEvent.press(screen.getByRole('button', { name: 'Unirme al hogar de mi pareja' }));
    expect(screen.getByText(/lo privado sigue privado/)).toBeTruthy();
    expect(ports.households.household?.name).toBe('Mi casa');

    await fireEvent.press(screen.getByRole('button', { name: 'Sí, unirme' }));
    await waitFor(() => expect(ports.households.household?.name).toBe('Casa de Ana'));
    expect(await screen.findByText('Ana')).toBeTruthy();
    expect(screen.queryByLabelText('Código de tu pareja')).toBeNull();
  });

  test('muestra el error si el código no sirve', async () => {
    const ports = createTestPorts();
    await ports.households.create('Mi casa');
    await renderWithApp(<PartnerScreen onBack={jest.fn()} />, ports);
    await fireEvent.changeText(await screen.findByLabelText('Código de tu pareja'), 'ZZZZZZ');
    await fireEvent.press(screen.getByRole('button', { name: 'Unirme al hogar de mi pareja' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Sí, unirme' }));
    expect(await screen.findByText('Código inválido.')).toBeTruthy();
  });

  test('no aparece cuando ya están los dos', async () => {
    const ports = createTestPorts();
    ports.households.household = {
      ...partnerHousehold,
      members: [
        ...partnerHousehold.members,
        { userId: 'user-1', displayName: 'David', role: 'member' },
      ],
    };
    await renderWithApp(<PartnerScreen onBack={jest.fn()} />, ports);
    expect(await screen.findByText('Ana')).toBeTruthy();
    expect(screen.queryByLabelText('Código de tu pareja')).toBeNull();
  });
});
