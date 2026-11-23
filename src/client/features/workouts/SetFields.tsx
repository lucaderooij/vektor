import { useTranslation } from 'react-i18next';
import { fromKg, toKg } from '../../../shared/units.ts';
import { NumberStepper } from '../../components/NumberStepper.tsx';
import { useDisplay } from '../settings/useDisplay.ts';
import { effortToRir, effortValue } from './format.ts';
import { effortOptions, plannedRepsOptions, repsOptions, weightOptions } from './steppers.ts';

/** Always in storage units (kg, RIR); the steppers convert to the user's units at their edge. */
export interface SetDraft {
  weightKg: number;
  reps: number;
  rir: number | null;
}

/** A planned set's values: the weight may be left open. */
export interface PlanDraft extends Omit<SetDraft, 'weightKg'> {
  weightKg: number | null;
}

/** The weight, reps and effort steppers of a logged set, side by side. */
export function SetFields({
  value,
  onChange,
}: {
  value: SetDraft;
  onChange: (value: SetDraft) => void;
}) {
  return (
    <Fields
      value={value}
      onChange={(draft) => {
        onChange({ ...draft, weightKg: draft.weightKg ?? 0 });
      }}
    />
  );
}

/** The same steppers for a planned set: an empty weight is left open, and it has reps to do. */
export function PlanFields({
  value,
  onChange,
  startWeightKg,
}: {
  value: PlanDraft;
  onChange: (value: PlanDraft) => void;
  /** Where + starts from an empty weight. */
  startWeightKg: number;
}) {
  return <Fields value={value} onChange={onChange} plan={{ startWeightKg }} />;
}

function Fields({
  value,
  onChange,
  plan,
}: {
  value: PlanDraft;
  onChange: (value: PlanDraft) => void;
  plan?: { startWeightKg: number };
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
        value={value.weightKg === null ? null : fromKg(value.weightKg, weightUnit)}
        onChange={(weight) => {
          onChange({ ...value, weightKg: weight === null ? null : toKg(weight, weightUnit) });
        }}
        options={weightOptions(weightUnit)}
        inputMode="decimal"
        {...(plan ? { nullable: { startAt: fromKg(plan.startWeightKg, weightUnit) } } : {})}
      />
      <NumberStepper
        label={t('fields.reps.label')}
        shortLabel={t('fields.reps.short')}
        {...accessible(t('fields.reps.name'))}
        value={value.reps}
        onChange={(reps) => {
          onChange({ ...value, reps: reps ?? value.reps });
        }}
        options={plan ? plannedRepsOptions : repsOptions}
        inputMode="numeric"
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
      />
    </div>
  );
}
