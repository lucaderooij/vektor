import { useTranslation } from 'react-i18next';
import { useDisplay } from '../settings/useDisplay.ts';

/** Effort as shown on a set, in the user's unit: "RIR 2", "RPE 8", or "no RIR" / "no RPE". */
export function useEffortLabel(): (rir: number | null) => string {
  const { t } = useTranslation();
  const display = useDisplay();
  const rpe = display.effortUnit === 'rpe';
  return (rir) =>
    rir === null
      ? t(rpe ? 'workout.noRpe' : 'workout.noRir')
      : t(rpe ? 'workout.rpeValue' : 'workout.rirValue', { value: display.effort(rir) });
}
