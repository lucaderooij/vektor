import { useTranslation } from 'react-i18next';
import { InfoButton } from '../../components/InfoButton.tsx';

/** What volume is, with its source, behind an i. */
export function VolumeInfo() {
  const { t } = useTranslation();
  return (
    <InfoButton title={t('volume.title')} body={t('volume.note')} source={t('volume.source')} />
  );
}
