import type { ViewStyle } from 'react-native';
import type { MaterialRoles } from '../tokens/materials';

/** Propiedades de CSS que react-native-web entiende y que los tipos de React Native no incluyen. */
interface WebMaterialStyle extends ViewStyle {
  readonly backdropFilter?: string;
  readonly WebkitBackdropFilter?: string;
  readonly backgroundImage?: string;
  readonly backgroundAttachment?: string;
}

const SATURATION = '160%';

/** Cristal: desenfoque del fondo y brillo en el borde superior. Premium: nada extra. */
export const glassEffect = (materials: MaterialRoles): ViewStyle => {
  if (materials.blur === 0) return {};
  const filter = `blur(${materials.blur}px) saturate(${SATURATION})`;
  const style: WebMaterialStyle = {
    backdropFilter: filter,
    WebkitBackdropFilter: filter,
    ...(materials.highlight ? { boxShadow: `inset 0 1px 0 ${materials.highlight}` } : {}),
  };
  return style;
};

/** Luces difusas del fondo de pantalla (solo cristal), como un fondo de pantalla de iOS. */
export const backdropEffect = (materials: MaterialRoles): ViewStyle => {
  if (!materials.backdrop) return {};
  const [first, second] = materials.backdrop;
  const style: WebMaterialStyle = {
    backgroundImage: [
      `radial-gradient(420px 420px at 0% 0%, ${first}, transparent 70%)`,
      `radial-gradient(420px 420px at 100% 45%, ${second}, transparent 70%)`,
    ].join(', '),
    backgroundAttachment: 'fixed',
  };
  return style;
};
