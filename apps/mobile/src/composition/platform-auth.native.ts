import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupportedStorage } from '@supabase/supabase-js';

/** Nativo: la sesión se guarda en AsyncStorage; el regreso de Google llega por deep link. */
export const sessionStorage: SupportedStorage = AsyncStorage;
export const detectSessionInUrl = false;

/** Nativo: regresa por la URL configurada. */
export const authRedirectUrl = (configured: string): string => configured;
