import { DEFAULT_VISUAL_STYLE, isVisualStyle, type VisualStyle } from '@nido/ui';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'nido.visual-style';

/** Estilo visual elegido en Ajustes (Premium o Cristal), guardado en el dispositivo. */
export const visualStyleStorage = {
  async load(): Promise<VisualStyle> {
    const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
    return isVisualStyle(stored) ? stored : DEFAULT_VISUAL_STYLE;
  },
  async save(style: VisualStyle): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEY, style).catch(() => undefined);
  },
};
