import { Text, useTheme } from '@nido/ui';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '@/test/test-container';
import { VisualStyleSelector } from './components/visual-style-selector';
import { MoreScreen } from './screens/more-screen';

function CurrentStyle() {
  return <Text>{`estilo:${useTheme().style}`}</Text>;
}

describe('menú Más', () => {
  test('lleva a cada sección', async () => {
    const onNavigate = jest.fn();
    await renderWithApp(<MoreScreen onNavigate={onNavigate} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Presupuesto' }));
    expect(onNavigate).toHaveBeenCalledWith('budget');
  });
});

describe('estilo visual', () => {
  test('se cambia a Cristal desde Ajustes y la app usa sus materiales', async () => {
    await renderWithApp(
      <>
        <VisualStyleSelector />
        <CurrentStyle />
      </>,
    );
    expect(screen.getByText('estilo:premium')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Cristal' }));
    expect(screen.getByText('estilo:glass')).toBeTruthy();
  });
});
