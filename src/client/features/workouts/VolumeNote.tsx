import { useTranslation } from 'react-i18next';

/** What volume is, with its source. */
export function VolumeNote() {
  const { t } = useTranslation();
  return (
    <p className="px-5 pt-8 text-[13px] text-mute">
      {t('volume.note')} <span className="text-faint">{t('volume.source')}</span>
    </p>
  );
}
