import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '@/test/test-container';
import { MoreScreen } from './screens/more-screen';

describe('menú Más', () => {
  test('lleva a cada sección', async () => {
    const onNavigate = jest.fn();
    await renderWithApp(<MoreScreen onNavigate={onNavigate} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Presupuesto' }));
    expect(onNavigate).toHaveBeenCalledWith('budget');
  });
});
