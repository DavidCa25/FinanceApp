import type { ViewStyle } from 'react-native';
import type { MaterialRoles } from '../tokens/materials';

/**
 * Nativo: sin desenfoque por ahora (llegará con expo-blur en la fase nativa); el cristal se ve
 * como superficie translúcida. En la PWA ver `material-effects.web.ts`.
 */
export const glassEffect = (_materials: MaterialRoles): ViewStyle => ({});

export const backdropEffect = (_materials: MaterialRoles): ViewStyle => ({});
