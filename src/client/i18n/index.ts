import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { readMirror } from '../features/settings/mirror.ts';
import en from './en.json';
import nl from './nl.json';

export const defaultNS = 'translation';
export const resources = { en: { translation: en }, nl: { translation: nl } } as const;

// The language setting (Future 2); the first frame uses the one last shown on this device.
void i18n.use(initReactI18next).init({
  lng: readMirror()?.language ?? 'en',
  fallbackLng: 'en',
  defaultNS,
  resources,
  interpolation: { escapeValue: false }, // React already escapes.
});

export default i18n;
