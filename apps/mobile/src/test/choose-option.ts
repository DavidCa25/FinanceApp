import { fireEvent, screen } from '@testing-library/react-native';

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Elige una opción como lo haría una persona: abre el desplegable del campo y toca la opción.
 * Si hay varios campos con el mismo nombre, `which` elige el primero o el último.
 */
export const chooseOption = async (
  field: string,
  option: string,
  which: 'first' | 'last' = 'first',
) => {
  const triggers = screen.getAllByRole('button', { name: new RegExp(`^${escapeRegExp(field)}:`) });
  const trigger = which === 'first' ? triggers[0] : triggers.at(-1);
  if (!trigger) throw new Error(`No hay un desplegable «${field}»`);
  await fireEvent.press(trigger);
  await fireEvent.press(screen.getByRole('radio', { name: option }));
};
