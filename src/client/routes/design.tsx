import { createFileRoute } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button.tsx';
import { Dialog } from '../components/Dialog.tsx';
import { ListRow } from '../components/ListRow.tsx';
import { NumberStepper } from '../components/NumberStepper.tsx';
import type { StepOptions } from '../components/stepper-math.ts';
import { ScreenHeader } from '../shell/AppShell.tsx';

// Component reference for the design system (DESIGN.md). Not linked from the navigation.
export const Route = createFileRoute('/design')({
  component: DesignScreen,
});

const weightOptions: StepOptions = { step: 2.5, min: 0, max: 999.75, decimals: 2 };
const repsOptions: StepOptions = { step: 1, min: 0, max: 999, decimals: 0 };
const rirOptions: StepOptions = { step: 0.5, min: 0, max: 9, decimals: 1 };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-4 pb-8">
      <h2 className="label px-5 pb-4">{title}</h2>
      {children}
    </section>
  );
}

function DesignScreen() {
  const { t } = useTranslation();
  const [weight, setWeight] = useState<number | null>(42.5);
  const [reps, setReps] = useState<number | null>(8);
  const [rir, setRir] = useState<number | null>(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const deleteButton = useRef<HTMLButtonElement>(null);

  const field = (key: 'weight' | 'reps' | 'rir') => ({
    label:
      key === 'weight'
        ? t('fields.weight.label', { unit: t('units.kg') })
        : t(`fields.${key}.label`),
    shortLabel: key === 'weight' ? t('units.kg') : t(`fields.${key}.short`),
    increaseLabel: t('common.increase', { name: t(`fields.${key}.name`) }),
    decreaseLabel: t('common.decrease', { name: t(`fields.${key}.name`) }),
  });

  return (
    <>
      <ScreenHeader title={t('design.title')} />

      <Section title={t('design.buttons')}>
        <div className="flex flex-col gap-3 px-5">
          <Button variant="primary" block>
            {t('design.primary')}
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary">{t('design.secondary')}</Button>
            <Button variant="ghost">
              <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
              {t('design.ghost')}
            </Button>
            <Button variant="secondary" disabled>
              {t('design.disabled')}
            </Button>
          </div>
        </div>
      </Section>

      <Section title={t('design.rows')}>
        <ul>
          <ListRow
            code="A"
            title={t('design.rowDoneTitle')}
            subtitle={t('design.rowDoneSubtitle')}
            trailing={{ kind: 'done', label: t('common.done') }}
          />
          <ListRow
            code="B"
            title={t('design.rowOpenTitle')}
            subtitle={t('design.rowOpenSubtitle')}
            trailing={{ kind: 'chevron' }}
            onClick={() => undefined}
          />
          <ListRow
            code="C"
            title={t('design.rowPlainTitle')}
            subtitle={t('design.rowPlainSubtitle')}
          />
        </ul>
      </Section>

      <Section title={t('design.steppers')}>
        <div className="grid grid-cols-3 gap-2 px-5">
          <NumberStepper
            {...field('weight')}
            value={weight}
            onChange={setWeight}
            options={weightOptions}
            inputMode="decimal"
          />
          <NumberStepper
            {...field('reps')}
            value={reps}
            onChange={setReps}
            options={repsOptions}
            inputMode="numeric"
          />
          <NumberStepper
            {...field('rir')}
            value={rir}
            onChange={setRir}
            options={rirOptions}
            inputMode="decimal"
            nullable={{ startAt: 2 }}
          />
        </div>
      </Section>

      <Section title={t('design.dialog')}>
        <div className="px-5" data-testid="design-end">
          <Button
            ref={deleteButton}
            variant="danger"
            onClick={() => {
              setDialogOpen(true);
            }}
          >
            {t('design.danger')}
          </Button>
        </div>
        <Dialog
          open={dialogOpen}
          onClose={() => {
            setDialogOpen(false);
          }}
          title={t('design.dialogTitle')}
          description={t('design.dialogBody')}
          returnFocusRef={deleteButton}
          actions={
            <>
              <Button
                autoFocus
                onClick={() => {
                  setDialogOpen(false);
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setDialogOpen(false);
                }}
              >
                {t('common.delete')}
              </Button>
            </>
          }
        />
      </Section>
    </>
  );
}
