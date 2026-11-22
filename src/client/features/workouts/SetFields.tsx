import { useTranslation } from 'react-i18next';
import { NumberStepper } from '../../components/NumberStepper.tsx';
import { repsOptions, RIR_START, rirOptions, weightOptions } from './steppers.ts';

export interface SetDraft {
  weightKg: number;
  reps: number;
  rir: number | null;
}

/** The kg, reps and RIR steppers side by side. */
export function SetFields({
  value,
  onChange,
  disabled = false,
}: {
  value: SetDraft;
  onChange: (value: SetDraft) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const labels = (key: 'weight' | 'reps' | 'rir') => ({
    label: t(`fields.${key}.label`),
    shortLabel: t(`fields.${key}.short`),
    increaseLabel: t('common.increase', { name: t(`fields.${key}.name`) }),
    decreaseLabel: t('common.decrease', { name: t(`fields.${key}.name`) }),
  });

  return (
    <div className="grid grid-cols-3 gap-2">
      <NumberStepper
        {...labels('weight')}
        value={value.weightKg}
        onChange={(weightKg) => {
          onChange({ ...value, weightKg: weightKg ?? 0 });
        }}
        options={weightOptions}
        inputMode="decimal"
        disabled={disabled}
      />
      <NumberStepper
        {...labels('reps')}
        value={value.reps}
        onChange={(reps) => {
          onChange({ ...value, reps: reps ?? 0 });
        }}
        options={repsOptions}
        inputMode="numeric"
        disabled={disabled}
      />
      <NumberStepper
        {...labels('rir')}
        value={value.rir}
        onChange={(rir) => {
          onChange({ ...value, rir });
        }}
        options={rirOptions}
        inputMode="decimal"
        nullable={{ startAt: RIR_START }}
        disabled={disabled}
      />
    </div>
  );
}
