import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppLocale } from '../i18n/translations';

export const LOCALE_STORAGE_KEY = 'ftw.ui.locale.v1';

const VALID_LOCALES: readonly AppLocale[] = ['en', 'hi', 'mr', 'ar'];

export function isValidLocale(val: unknown): val is AppLocale {
  return typeof val === 'string' && VALID_LOCALES.includes(val as AppLocale);
}

export async function loadSavedLocale(): Promise<AppLocale> {
  try {
    const raw = await AsyncStorage.getItem(LOCALE_STORAGE_KEY);
    return isValidLocale(raw) ? raw : 'en';
  } catch {
    return 'en';
  }
}

export async function saveLocale(locale: AppLocale): Promise<void> {
  try {
    await AsyncStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Non-fatal; language stays active for current session.
  }
}
