import { useTranslation } from 'react-i18next';
import type { Settings } from '../../../shared/settings.ts';
import { Segmented } from '../../components/Segmented.tsx';
import { ScreenHeader } from '../../shell/AppShell.tsx';
import { useSettings, useUpdateSettings } from './api.ts';
import { offsetLabel, timezoneName } from './timezone.ts';

/** Every choice applies at once, on this device first, and syncs to the user's other devices. */
export function SettingsScreen() {
  const { t } = useTranslation();
  const settings = useSettings();
  const update = useUpdateSettings();
  const set =
    <K extends keyof Settings>(key: K) =>
    (value: Settings[K]) => {
      if (value !== settings[key]) update.mutate({ [key]: value });
    };

  return (
    <>
      <ScreenHeader title={t('settings.title')} />

      <Segmented
        legend={t('settings.units')}
        name="weightUnit"
        value={settings.weightUnit}
        onChange={set('weightUnit')}
        options={[
          { value: 'kg', label: t('settings.metric') },
          { value: 'lb', label: t('settings.imperial') },
        ]}
      />

      <Segmented
        legend={t('settings.effort')}
        name="effortUnit"
        value={settings.effortUnit}
        onChange={set('effortUnit')}
        options={[
          { value: 'rir', label: t('fields.rir.short') },
          { value: 'rpe', label: t('fields.rpe.short') },
        ]}
      >
        <p className="mt-3 max-w-[48ch] text-[13px] text-pretty text-mute">
          {t('settings.effortNote')}
        </p>
        <p className="mt-1 max-w-[48ch] text-[13px] text-pretty text-faint">
          {t('settings.effortSource')}
        </p>
      </Segmented>

      <Segmented
        legend={t('settings.theme')}
        name="theme"
        value={settings.theme}
        onChange={set('theme')}
        options={[
          { value: 'dark', label: t('settings.dark') },
          { value: 'light', label: t('settings.light') },
        ]}
      />

      <Segmented
        legend={t('settings.language')}
        name="language"
        value={settings.language}
        onChange={set('language')}
        options={[
          { value: 'en', label: t('settings.english') },
          { value: 'nl', label: t('settings.dutch') },
        ]}
      />

      {/* Read-only: saved from the device on every app load (TimezoneSync). */}
      <section aria-labelledby="settings-timezone" className="border-t border-line px-5 pt-4 pb-8">
        <h2 id="settings-timezone" className="label pb-3">
          {t('settings.timezone')}
        </h2>
        {settings.timezone === null ? (
          <p className="text-[16px] font-medium text-mute">{t('settings.timezoneUnknown')}</p>
        ) : (
          <>
            <p className="text-[16px] font-medium text-ink">{timezoneName(settings.timezone)}</p>
            <p className="mt-1 max-w-[48ch] text-[13px] text-pretty text-mute">
              {offsetLabel(settings.timezone)} · {t('settings.timezoneAuto')}
            </p>
          </>
        )}
      </section>
    </>
  );
}
