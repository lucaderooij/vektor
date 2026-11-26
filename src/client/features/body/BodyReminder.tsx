import { useQuery } from '@tanstack/react-query';
import { useLocation } from '@tanstack/react-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  isReminderDue,
  latestEntry,
  reminderFields,
  type BodyEntry,
  type BodyKind,
} from '../../../shared/body.ts';
import type { SettingsPatch } from '../../../shared/settings.ts';
import { fromKg, toKg } from '../../../shared/units.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { NumberStepper } from '../../components/NumberStepper.tsx';
import { formatNumber } from '../../components/stepper-math.ts';
import type { OpBody } from '../../sync/ops.ts';
import { useQueuedAction } from '../../sync/useQueuedAction.ts';
import { useToday } from '../routines/useToday.ts';
import { settingsQuery, useSettings, useUpdateSettings } from '../settings/api.ts';
import { useActiveWorkout } from '../workouts/api.ts';
import { useBodyEntries } from './api.ts';
import { bodyEntriesQuery } from './queries.ts';
import { buildAddBodyEntry } from './entries.ts';
import { BODY_START, BODY_STEPS } from './format.ts';

const KINDS: BodyKind[] = ['weight', 'bodyFat'];

/** True while the user is somewhere a reminder mustn't interrupt, or another pop-up is open. */
const isBusy = (pathname: string) =>
  pathname === '/workout' || document.querySelector('dialog[open]') !== null;

/**
 * The weigh-in reminder (Future 11a): when the app is opened or comes back to the front and a
 * reminder that is on is due, a pop-up asks for the entries due. Never during a workout or over
 * another pop-up. Skip waits a whole interval (on every device: the day is in the settings);
 * closing it otherwise asks again the next time the app is opened.
 */
export function BodyReminder() {
  const { pathname } = useLocation();
  const today = useToday();
  const settings = useSettings();
  const settingsQueryState = useQuery(settingsQuery);
  const entriesQuery = useQuery(bodyEntriesQuery);
  const { data: entries } = useBodyEntries();
  const active = useActiveWorkout();

  // Known once the settings, the entries and whether a workout is in progress are; and not while
  // the settings or entries are being fetched: a device's saved copy may be from before a change.
  const ready =
    settingsQueryState.data !== undefined &&
    !settingsQueryState.isFetching &&
    !entriesQuery.isFetching &&
    entries !== undefined &&
    active.data !== undefined;
  const dueKey =
    ready && active.data === null
      ? KINDS.filter((kind) => isReminderDue(kind, settings, entries, today)).join()
      : '';

  // Each time the app is opened or comes back to the front, it is decided once whether to ask:
  // a reminder turned on, or a day passing, while the app is open waits for the next time.
  const [opening, setOpening] = useState(0);
  const decided = useRef(-1);
  const [shown, setShown] = useState<BodyKind[] | null>(null);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') setOpening((n) => n + 1);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // Decided a frame later: a pop-up the screen opens as it loads is open by then.
  useEffect(() => {
    if (!ready || decided.current === opening) return;
    const frame = requestAnimationFrame(() => {
      decided.current = opening;
      if (dueKey !== '' && !isBusy(pathname)) setShown(dueKey.split(',') as BodyKind[]);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [ready, opening, dueKey, pathname]);

  const close = useCallback(() => {
    setShown(null);
  }, []);

  // A kind that is no longer due (an entry came in from another device, say) isn't asked for.
  const asked = ready ? (shown ?? []).filter((kind) => dueKey.split(',').includes(kind)) : shown;
  if (asked === null || asked.length === 0 || entries === undefined) return null;
  return (
    <ReminderDialog
      key={asked.join()}
      kinds={asked}
      entries={entries}
      today={today}
      onClose={close}
    />
  );
}

interface DialogProps {
  kinds: BodyKind[];
  entries: BodyEntry[];
  today: string;
  onClose: () => void;
}

function ReminderDialog({ kinds, entries, today, onClose }: DialogProps) {
  const { t } = useTranslation();
  const { weightUnit } = useSettings();
  const updateSettings = useUpdateSettings();
  const add = useQueuedAction((ops: OpBody[]) => ({ ops, result: undefined }));
  const start = (kind: BodyKind) => {
    const latest = latestEntry(entries, kind);
    if (!latest) return BODY_START[kind][weightUnit];
    const value = kind === 'weight' ? fromKg(latest.value, weightUnit) : latest.value;
    return Number(formatNumber(value, BODY_STEPS[kind][weightUnit]));
  };
  const [values, setValues] = useState(() => new Map(kinds.map((kind) => [kind, start(kind)])));

  const title =
    kinds.length > 1
      ? t('body.reminderBoth')
      : kinds[0] === 'weight'
        ? t('body.reminderWeight')
        : t('body.reminderBodyFat');

  const addEntries = () => {
    const ops = kinds.map((kind) => {
      const value = values.get(kind) ?? start(kind);
      return buildAddBodyEntry(entries, {
        kind,
        measuredOn: today,
        value: kind === 'weight' ? toKg(value, weightUnit) : value,
      });
    });
    add.mutate(ops, { onSuccess: onClose });
  };

  const skip = () => {
    const patch: SettingsPatch = {};
    for (const kind of kinds) patch[reminderFields(kind).skippedOn] = today;
    updateSettings.mutate(patch, { onSuccess: onClose });
  };

  const pending = add.isPending || updateSettings.isPending;

  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      actions={
        <>
          <Button disabled={pending} onClick={skip}>
            {t('body.skip')}
          </Button>
          <Button variant="primary" disabled={pending} onClick={addEntries}>
            {t('body.addEntry')}
          </Button>
        </>
      }
    >
      <div className={`grid gap-3 pt-3 ${kinds.length > 1 ? 'grid-cols-2' : ''}`}>
        {kinds.map((kind) => {
          const label =
            kind === 'weight'
              ? t('body.valueWeight', { unit: weightUnit })
              : t('body.valueBodyFat');
          return (
            <NumberStepper
              key={kind}
              label={label}
              shortLabel={kind === 'weight' ? weightUnit : '%'}
              increaseLabel={t('common.increase', { name: label })}
              decreaseLabel={t('common.decrease', { name: label })}
              value={values.get(kind) ?? start(kind)}
              options={BODY_STEPS[kind][weightUnit]}
              inputMode="decimal"
              onChange={(next) => {
                if (next !== null) setValues((m) => new Map(m).set(kind, next));
              }}
            />
          );
        })}
      </div>
    </Dialog>
  );
}
