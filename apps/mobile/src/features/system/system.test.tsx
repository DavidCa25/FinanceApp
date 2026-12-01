import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '@/test/test-container';
import { CrashScreen } from './screens/crash-screen';
import { NotFoundScreen } from './screens/not-found-screen';

describe('pantallas del sistema', () => {
  test('404: explica que el enlace no existe y lleva al inicio', async () => {
    const onHome = jest.fn();
    await renderWithApp(<NotFoundScreen onHome={onHome} />);
    expect(screen.getByRole('header', { name: 'Esta pantalla no existe' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Regresar' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Ir al inicio' }));
    expect(onHome).toHaveBeenCalled();
  });

  test('error inesperado: muestra el detalle y permite reintentar', async () => {
    const onRetry = jest.fn();
    await renderWithApp(
      <CrashScreen error={new Error('boom')} onRetry={onRetry} onHome={jest.fn()} />,
    );
    expect(screen.getByText('Detalle: boom')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    expect(onRetry).toHaveBeenCalled();
  });
});
