import { useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { cmToFeetInches, feetInchesToCm } from '../../../shared/units.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { NumberStepper } from '../../components/NumberStepper.tsx';
import { useSettings, useUpdateSettings } from '../settings/api.ts';
import { HEIGHT_STEPS } from './format.ts';

/** Where the fields start without a height yet: 175 cm, or 5 ft 9 in. */
const START_CM = 175;
const START_IMPERIAL = { feet: 5, inches: 9 };

interface Props {
  heightCm: number | null;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/** The height in cm, or in feet and inches with imperial; saved, cleared or left. */
export function HeightDialog({ heightCm, returnFocusRef, onClose }: Props) {
  const { t } = useTranslation();
  const { weightUnit } = useSettings();
  const update = useUpdateSettings();
  const imperial = weightUnit === 'lb';
  const [cm, setCm] = useState<number>(Math.round(heightCm ?? START_CM));
  const [feetInches, setFeetInches] = useState(
    heightCm === null ? START_IMPERIAL : cmToFeetInches(heightCm),
  );

  const save = (value: number | null) => {
    update.mutate({ heightCm: value }, { onSuccess: onClose });
  };
  const chosen = imperial ? feetInchesToCm(feetInches.feet, feetInches.inches) : cm;
  const inRange = chosen >= HEIGHT_STEPS.cm.min && chosen <= HEIGHT_STEPS.cm.max;

  const stepper = (label: string, short: string) => ({
    label,
    shortLabel: short,
    increaseLabel: t('common.increase', { name: label }),
    decreaseLabel: t('common.decrease', { name: label }),
    inputMode: 'numeric' as const,
  });

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('body.height')}
      returnFocusRef={returnFocusRef}
      actions={
        <>
          {heightCm !== null && (
            <Button
              className="mr-auto"
              disabled={update.isPending}
              onClick={() => {
                save(null);
              }}
            >
              {t('body.clear')}
            </Button>
          )}
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            variant="primary"
            disabled={update.isPending || !inRange}
            onClick={() => {
              save(chosen);
            }}
          >
            {t('body.save')}
          </Button>
        </>
      }
    >
      <div className="pt-3">
        {imperial ? (
          <div className="grid grid-cols-2 gap-3">
            <NumberStepper
              {...stepper(t('body.feet'), 'ft')}
              value={feetInches.feet}
              options={HEIGHT_STEPS.feet}
              onChange={(feet) => {
                if (feet !== null) setFeetInches((v) => ({ ...v, feet }));
              }}
            />
            <NumberStepper
              {...stepper(t('body.inches'), 'in')}
              value={feetInches.inches}
              options={HEIGHT_STEPS.inches}
              onChange={(inches) => {
                if (inches !== null) setFeetInches((v) => ({ ...v, inches }));
              }}
            />
          </div>
        ) : (
          <NumberStepper
            {...stepper(t('body.heightCm'), 'cm')}
            value={cm}
            options={HEIGHT_STEPS.cm}
            onChange={(value) => {
              if (value !== null) setCm(value);
            }}
          />
        )}
      </div>
    </Dialog>
  );
}
