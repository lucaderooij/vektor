import type { TFunction } from 'i18next';
import { STUDY_SHARES, type ExerciseLoad, type StudyRowId } from '../../../shared/load.ts';

/** "Weights", or "Bodyweight · 61 % · measured": where a share came from is always said. */
export function loadSummary(load: ExerciseLoad, t: TFunction): string {
  if (load.kind === 'weights') return t('load.weights');
  return t('load.summary', { pct: load.sharePct, origin: t(`load.origin.${load.origin}`) });
}

/** A study row with its share, e.g. "Push-up, feet raised 30 cm · 70 %". */
export function studyRowLabel(row: StudyRowId, t: TFunction): string {
  return t('load.rowOption', { name: t(`load.row.${row}`), pct: STUDY_SHARES[row].pct });
}
