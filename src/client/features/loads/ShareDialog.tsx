import { useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { latestEntry } from '../../../shared/body.ts';
import type { Exercise } from '../../../shared/exercises.ts';
import {
  calculatedShare,
  loadOf,
  measuredShare,
  regularPushUpShare,
  STUDY_ROWS,
  STUDY_SHARES,
  type ExerciseLoad,
  type ShareOrigin,
  type StudyRowId,
} from '../../../shared/load.ts';
import { fromKg, toKg, type WeightUnit } from '../../../shared/units.ts';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { InfoButton } from '../../components/InfoButton.tsx';
import { NumberStepper } from '../../components/NumberStepper.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { SelectField } from '../../components/SelectField.tsx';
import type { StepOptions } from '../../components/stepper-math.ts';
import { useBodyEntries } from '../body/api.ts';
import { formatBodyValue } from '../body/format.ts';
import { useExercises, useSetLoad } from '../exercises/api.ts';
import { useSettings } from '../settings/api.ts';
import { studyRowLabel } from './format.ts';

/** A reading on the scale: as precise as a weigh-in, from almost nothing up to the weigh-in. */
const READING_STEPS: Record<WeightUnit, StepOptions> = {
  kg: { step: 0.1, min: 0.1, max: 400, decimals: 1 },
  lb: { step: 0.2, min: 0.2, max: 880, decimals: 1 },
};

const SHARE_STEPS: StepOptions = { step: 1, min: 1, max: 100, decimals: 0 };

const NO_ROW = 'none';
type RowChoice = StudyRowId | typeof NO_ROW;

interface Props {
  exercise: Exercise;
  /** Starts at Bodyweight: chosen from the bodyweight exercises' page. */
  startBodyweight?: boolean;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/**
 * The user's load of an exercise (Future 11b-1): Weights, or Bodyweight with their share, from the
 * study's table, calculated from their measured regular push-up, measured on a scale, or typed. The
 * same dialog in the body profile and in the exercise, on the same saved value.
 */
export function ShareDialog({ exercise, startBodyweight = false, returnFocusRef, onClose }: Props) {
  const { t } = useTranslation();
  const { weightUnit } = useSettings();
  const { data: entries } = useBodyEntries();
  const { data: exercises } = useExercises();
  const setLoad = useSetLoad();

  const saved = loadOf(exercise);
  const savedShare = saved.kind === 'bodyweight' ? saved : null;
  const weighIn = entries ? latestEntry(entries, 'weight') : null;
  // A regular push-up measured on another exercise; this one's own measurement is what it would scale.
  const regular = regularPushUpShare(
    (exercises ?? []).filter((e) => e.id !== exercise.id).map(loadOf),
  );

  const [kind, setKind] = useState<ExerciseLoad['kind']>(
    startBodyweight ? 'bodyweight' : saved.kind,
  );
  const [row, setRow] = useState<RowChoice>(savedShare?.studyRow ?? NO_ROW);
  const [origin, setOrigin] = useState<ShareOrigin>(savedShare?.origin ?? 'typed');
  const [typed, setTyped] = useState<number>(savedShare?.sharePct ?? 100);
  const [reading, setReading] = useState<number>(() => {
    const kg = weighIn ? (weighIn.value * (savedShare?.sharePct ?? 64)) / 100 : 50;
    return Math.round(fromKg(kg, weightUnit) * 10) / 10;
  });

  const studyRow = row === NO_ROW ? null : row;
  const canCalculate =
    regular !== null &&
    studyRow !== null &&
    studyRow !== 'pushUp' &&
    calculatedShare(regular, studyRow) !== null;
  const origins: ShareOrigin[] = [
    ...(studyRow === null ? [] : (['study'] as const)),
    ...(canCalculate ? (['calculated'] as const) : []),
    'measured',
    'typed',
  ];
  // A choice that is no longer possible (another row) falls back to typing.
  const how: ShareOrigin = origins.includes(origin) ? origin : 'typed';

  const share = ((): number | null => {
    switch (how) {
      case 'study':
        return studyRow && STUDY_SHARES[studyRow].pct;
      case 'calculated':
        return regular !== null && studyRow ? calculatedShare(regular, studyRow) : null;
      case 'measured':
        return weighIn ? measuredShare(toKg(reading, weightUnit), weighIn.value) : null;
      case 'typed':
        return typed;
    }
  })();

  const save = () => {
    const load: ExerciseLoad =
      kind === 'weights'
        ? { kind: 'weights' }
        : { kind: 'bodyweight', sharePct: share ?? 0, origin: how, studyRow };
    setLoad.mutate({ exerciseId: exercise.id, load }, { onSuccess: onClose });
  };

  const stepper = (label: string, short: string) => ({
    label,
    shortLabel: short,
    increaseLabel: t('common.increase', { name: label }),
    decreaseLabel: t('common.decrease', { name: label }),
    inputMode: 'decimal' as const,
  });

  const problem =
    how !== 'measured'
      ? null
      : weighIn === null
        ? t('load.needsWeighIn')
        : toKg(reading, weightUnit) > weighIn.value
          ? t('load.overWeighIn')
          : share === null
            ? t('load.underWeighIn')
            : null;

  return (
    <Dialog
      open
      onClose={onClose}
      title={exercise.name}
      returnFocusRef={returnFocusRef}
      actions={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            variant="primary"
            disabled={setLoad.isPending || (kind === 'bodyweight' && share === null)}
            onClick={save}
          >
            {t('body.save')}
          </Button>
        </>
      }
    >
      <div className="-mx-5 pt-1">
        <Segmented<ExerciseLoad['kind']>
          legend={t('load.title')}
          name="load-kind"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'weights', label: t('load.weights') },
            { value: 'bodyweight', label: t('load.bodyweight') },
          ]}
        />
      </div>
      {kind === 'bodyweight' && (
        // The choice above ends in its section's room; the fields follow closer.
        <div className="-mt-4 flex flex-col gap-4">
          <SelectField<RowChoice>
            label={t('load.studyRow')}
            value={row}
            onChange={(next) => {
              setRow(next);
              // A row picked starts at its study value, unless a measurement is being made.
              if (next !== NO_ROW && how !== 'measured') setOrigin('study');
            }}
            options={[
              { value: NO_ROW, label: t('load.noRow') },
              ...STUDY_ROWS.map((r) => ({ value: r, label: studyRowLabel(r, t) })),
            ]}
          />
          <SelectField<ShareOrigin>
            label={t('load.from')}
            value={how}
            onChange={setOrigin}
            options={origins.map((o) => ({ value: o, label: t(`load.fromOption.${o}`) }))}
            info={
              <InfoButton
                title={t('load.infoTitle')}
                body={t('load.infoBody')}
                source={`${t('load.studySource')} ${t('load.weighInSource')}`}
              />
            }
          />
          {how === 'measured' && weighIn !== null && (
            <div>
              <NumberStepper
                {...stepper(t('load.reading', { unit: weightUnit }), weightUnit)}
                value={reading}
                options={READING_STEPS[weightUnit]}
                onChange={(value) => {
                  if (value !== null) setReading(value);
                }}
              />
              <p className="pt-2 text-center text-[13px] text-mute">
                {t('load.readingOf', {
                  value: formatBodyValue('weight', weighIn.value, weightUnit),
                })}
              </p>
            </div>
          )}
          {how === 'typed' && (
            <NumberStepper
              {...stepper(t('load.share'), '%')}
              inputMode="numeric"
              value={typed}
              options={SHARE_STEPS}
              onChange={(value) => {
                if (value !== null) setTyped(value);
              }}
            />
          )}
          <p
            aria-live="polite"
            className={`min-h-6 text-[15px] ${problem && weighIn !== null ? 'text-danger' : 'text-ink'}`}
          >
            {problem ?? (share === null ? '' : t('load.result', { pct: share }))}
          </p>
          {setLoad.error && (
            <p role="alert" className="text-[13px] text-danger">
              {t(errorMessageKey(setLoad.error))}
            </p>
          )}
        </div>
      )}
    </Dialog>
  );
}
