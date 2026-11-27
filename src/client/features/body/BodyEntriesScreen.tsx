import { ChevronRight } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BodyEntry, BodyKind } from '../../../shared/body.ts';
import { ActionBar } from '../../components/ActionBar.tsx';
import { BackLink } from '../../components/BackLink.tsx';
import { Button } from '../../components/Button.tsx';
import { ScreenHeader } from '../../shell/AppShell.tsx';
import { useToday } from '../routines/useToday.ts';
import { useSettings } from '../settings/api.ts';
import { useBodyEntries } from './api.ts';
import { EntryDialog } from './EntryDialog.tsx';
import { dayLabel, formatBodyValue } from './format.ts';
import { ReminderControls } from './ReminderControls.tsx';

const TEXT = {
  weight: { title: 'body.weight', add: 'body.addWeight', empty: 'body.emptyWeight' },
  bodyFat: { title: 'body.bodyFat', add: 'body.addBodyFat', empty: 'body.emptyBodyFat' },
} as const;

/** Entries shown before "Show all": about a month of weekly weigh-ins. */
const FIRST = 5;

/**
 * A kind's reminder on top, then its entries, newest first (the first five, the rest behind a
 * button), and adding one from the bar at the bottom, like starting a workout on Home (the owner,
 * 2026-11-27).
 */
export function BodyEntriesScreen({ kind }: { kind: BodyKind }) {
  const { t, i18n } = useTranslation();
  const today = useToday();
  const { weightUnit } = useSettings();
  const { data, isError } = useBodyEntries();
  const [open, setOpen] = useState<{ editing: BodyEntry | null } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const text = TEXT[kind];
  const mine = (data ?? []).filter((e) => e.kind === kind).reverse();
  const [all, setAll] = useState(false);
  const listId = useId();

  const openWith = (editing: BodyEntry | null, from: HTMLElement) => {
    opener.current = from;
    setOpen({ editing });
  };

  return (
    <>
      <BackLink to="/settings" label={t('body.back')} />
      <ScreenHeader title={t(text.title)} />

      <ReminderControls kind={kind} />

      <section aria-labelledby={`${kind}-history`}>
        <h2 id={`${kind}-history`} className="label border-t border-line px-5 pt-4 pb-3">
          {t('body.history')}
        </h2>
        {isError ? (
          <p className="border-t border-line px-5 py-6 text-[15px] text-mute">
            {t('body.loadFailed')}
          </p>
        ) : mine.length === 0 ? (
          <p className="border-t border-line px-5 pt-4 pb-12 text-[15px] text-mute">
            {t(text.empty)}
          </p>
        ) : (
          <ul id={listId}>
            {(all ? mine : mine.slice(0, FIRST)).map((entry) => (
              <li key={entry.id} className="border-t border-line">
                <button
                  type="button"
                  onClick={(event) => {
                    openWith(entry, event.currentTarget);
                  }}
                  className="flex min-h-[58px] w-full items-center gap-3.5 px-5 text-left hover:bg-raised"
                >
                  <span className="flex-1 text-base font-medium text-ink">
                    {dayLabel(entry.measuredOn, i18n.language, today)}
                  </span>
                  <span className="text-[15px] text-ink tabular-nums">
                    {formatBodyValue(kind, entry.value, weightUnit)}
                  </span>
                  <ChevronRight
                    size={18}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="text-mute"
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
        {!isError && mine.length > FIRST && (
          <div className="px-5 pt-2 pb-8">
            <Button
              block
              aria-expanded={all}
              aria-controls={listId}
              onClick={() => {
                setAll((was) => !was);
              }}
            >
              {all ? t('body.showFewer') : t('body.showAll', { count: mine.length })}
            </Button>
          </div>
        )}
      </section>

      <ActionBar>
        <Button
          variant="primary"
          block
          onClick={(event) => {
            openWith(null, event.currentTarget);
          }}
        >
          {t(text.add)}
        </Button>
      </ActionBar>

      {open && data && (
        <EntryDialog
          kind={kind}
          entries={data}
          editing={open.editing}
          returnFocusRef={opener}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </>
  );
}
