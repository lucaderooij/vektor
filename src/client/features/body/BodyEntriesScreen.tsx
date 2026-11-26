import { ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BodyEntry, BodyKind } from '../../../shared/body.ts';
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

/** A kind's entries, newest first, with adding, its reminder, and changing or deleting one. */
export function BodyEntriesScreen({ kind }: { kind: BodyKind }) {
  const { t, i18n } = useTranslation();
  const today = useToday();
  const { weightUnit } = useSettings();
  const { data, isError } = useBodyEntries();
  const [open, setOpen] = useState<{ editing: BodyEntry | null } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const text = TEXT[kind];
  const mine = (data ?? []).filter((e) => e.kind === kind).reverse();

  const openWith = (editing: BodyEntry | null, from: HTMLElement) => {
    opener.current = from;
    setOpen({ editing });
  };

  return (
    <>
      <BackLink to="/settings" label={t('body.back')} />
      <ScreenHeader title={t(text.title)} />
      <div className="px-5 pb-8">
        <Button
          variant="primary"
          block
          onClick={(event) => {
            openWith(null, event.currentTarget);
          }}
        >
          {t(text.add)}
        </Button>
      </div>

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
          <ul>
            {mine.map((entry) => (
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
      </section>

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
