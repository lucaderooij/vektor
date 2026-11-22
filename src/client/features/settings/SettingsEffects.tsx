import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { writeMirror } from './mirror.ts';
import { useSettings } from './api.ts';
import { applyTheme } from './theme.ts';

/** Keeps the page's theme and language in step with the settings, and remembers them here. */
export function SettingsEffects() {
  const settings = useSettings();
  const { i18n } = useTranslation();

  useEffect(() => {
    applyTheme(settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.lang = settings.language;
    if (i18n.language !== settings.language) void i18n.changeLanguage(settings.language);
  }, [settings.language, i18n]);

  useEffect(() => {
    writeMirror(settings);
  }, [settings]);

  return null;
}
