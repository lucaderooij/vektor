import { useTranslation } from 'react-i18next';
import { fromKg, toKg } from '../../../shared/units.ts';
import { NumberStepper } from '../../components/NumberStepper.tsx';
import { useDisplay } from '../settings/useDisplay.ts';
import { effortToRir, effortValue } from './format.ts';
import { effortOptions, repsOptions, weightOptions } from './steppers.ts';

/** Always in storage units (kg, RIR); the steppers convert to the user's units at their edge. */
export interface SetDraft {
  weightKg: number;
  reps: number;
  rir: number | null;
}

/** The weight, reps and effort steppers side by side. */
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
  const { weightUnit, effortUnit } = useDisplay();
  const effort = effortOptions(effortUnit);
  const accessible = (name: string) => ({
    increaseLabel: t('common.increase', { name }),
    decreaseLabel: t('common.decrease', { name }),
  });
  const unit = t(`units.${weightUnit}`);

  return (
    <div className="grid grid-cols-3 gap-2">
      <NumberStepper
        label={t('fields.weight.label', { unit })}
        shortLabel={unit}
        {...accessible(t('fields.weight.name'))}
        value={fromKg(value.weightKg, weightUnit)}
        onChange={(weight) => {
          onChange({ ...value, weightKg: toKg(weight ?? 0, weightUnit) });
        }}
        options={weightOptions(weightUnit)}
        inputMode="decimal"
        disabled={disabled}
      />
      <NumberStepper
        label={t('fields.reps.label')}
        shortLabel={t('fields.reps.short')}
        {...accessible(t('fields.reps.name'))}
        value={value.reps}
        onChange={(reps) => {
          onChange({ ...value, reps: reps ?? 0 });
        }}
        options={repsOptions}
        inputMode="numeric"
        disabled={disabled}
      />
      <NumberStepper
        label={t(`fields.${effortUnit}.label`)}
        shortLabel={t(`fields.${effortUnit}.short`)}
        {...accessible(t(`fields.${effortUnit}.name`))}
        value={value.rir === null ? null : effortValue(value.rir, effortUnit)}
        onChange={(shown) => {
          onChange({ ...value, rir: shown === null ? null : effortToRir(shown, effortUnit) });
        }}
        options={effort.options}
        inputMode="decimal"
        nullable={{ startAt: effort.startAt }}
        disabled={disabled}
      />
    </div>
  );
}
