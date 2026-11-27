import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ageOn, latestEntry, type BodyKind } from '../../../shared/body.ts';
import { loadOf } from '../../../shared/load.ts';
import type { Sex } from '../../../shared/settings.ts';
import { Segmented } from '../../components/Segmented.tsx';
import { useExercises } from '../exercises/api.ts';
import { useToday } from '../routines/useToday.ts';
import { useSettings, useUpdateSettings } from '../settings/api.ts';
import { useBodyEntries } from './api.ts';
import { BirthDateDialog } from './BirthDateDialog.tsx';
import { dayLabel, formatBodyValue, formatHeight } from './format.ts';
import { HeightDialog } from './HeightDialog.tsx';

const ROW = 'flex min-h-[58px] w-full items-center gap-3.5 px-5 text-left hover:bg-raised';

function RowBody({ title, value }: { title: string; value: string }) {
  return (
    <>
      <span className="flex-none text-base font-medium text-ink">{title}</span>
      <span className="min-w-0 flex-1 truncate text-right text-[15px] text-mute">{value}</span>
      <ChevronRight
        size={18}
        strokeWidth={1.75}
        aria-hidden="true"
        className="flex-none text-mute"
      />
    </>
  );
}

interface ButtonRowProps {
  title: string;
  value: string;
  buttonRef: RefObject<HTMLButtonElement | null>;
  onOpen: () => void;
}

function ButtonRow({ title, value, buttonRef, onOpen }: ButtonRowProps) {
  return (
    <li className="border-t border-line">
      <button ref={buttonRef} type="button" onClick={onOpen} className={ROW}>
        <RowBody title={title} value={value} />
      </button>
    </li>
  );
}

const PAGES: Record<BodyKind, '/settings/weight' | '/settings/body-fat'> = {
  weight: '/settings/weight',
  bodyFat: '/settings/body-fat',
};

function EntriesRow({ kind, title }: { kind: BodyKind; title: string }) {
  const { t, i18n } = useTranslation();
  const { weightUnit } = useSettings();
  const today = useToday();
  const { data } = useBodyEntries();
  const latest = data && latestEntry(data, kind);
  const value = latest
    ? `${formatBodyValue(kind, latest.value, weightUnit)} · ${dayLabel(latest.measuredOn, i18n.language, today)}`
    : t('body.notEntered');
  return (
    <li className="border-t border-line">
      <Link to={PAGES[kind]} className={ROW}>
        <RowBody title={title} value={value} />
      </Link>
    </li>
  );
}

/** The exercises set to Bodyweight, and how many (Future 11b-1). */
function BodyweightRow() {
  const { t } = useTranslation();
  const { data } = useExercises();
  const count = (data ?? []).filter((e) => loadOf(e).kind === 'bodyweight').length;
  return (
    <li className="border-t border-line">
      <Link to="/settings/bodyweight-exercises" className={ROW}>
        <RowBody
          title={t('load.section')}
          value={count === 0 ? t('load.none') : t('load.count', { count })}
        />
      </Link>
    </li>
  );
}

/**
 * Sex, height, birth date, the latest weigh-in and body fat (Future 11a), and the bodyweight
 * exercises with the user's share (Future 11b-1). Every field may be
 * left empty. Anything that needs a sex is hidden while it is not stated (the owner, 2026-11-26);
 * nothing does yet, so the choice has no explanation behind an i.
 */
export function BodyProfileSection(): ReactNode {
  const { t, i18n } = useTranslation();
  const settings = useSettings();
  const update = useUpdateSettings();
  const today = useToday();
  const [open, setOpen] = useState<'height' | 'birthDate' | null>(null);
  const heightRow = useRef<HTMLButtonElement>(null);
  const birthRow = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(null);
  };

  const { heightCm, birthDate, weightUnit, sex } = settings;
  const birth =
    birthDate === null
      ? t('body.notEntered')
      : `${dayLabel(birthDate, i18n.language, today, { year: true })} · ${t('body.age', { count: ageOn(birthDate, today) })}`;

  return (
    <section aria-labelledby="body-profile">
      <h2 id="body-profile" className="label border-t border-line px-5 pt-4 pb-3">
        {t('body.title')}
      </h2>
      <ul>
        <ButtonRow
          title={t('body.height')}
          value={heightCm === null ? t('body.notEntered') : formatHeight(heightCm, weightUnit)}
          buttonRef={heightRow}
          onOpen={() => {
            setOpen('height');
          }}
        />
        <ButtonRow
          title={t('body.birthDate')}
          value={birth}
          buttonRef={birthRow}
          onOpen={() => {
            setOpen('birthDate');
          }}
        />
        <EntriesRow kind="weight" title={t('body.weight')} />
        <EntriesRow kind="bodyFat" title={t('body.bodyFat')} />
        <BodyweightRow />
      </ul>
      <Segmented<Sex>
        legend={t('body.sex')}
        name="sex"
        value={sex}
        onChange={(value) => {
          if (value !== sex) update.mutate({ sex: value });
        }}
        options={[
          { value: 'female', label: t('body.female') },
          { value: 'male', label: t('body.male') },
          { value: 'unstated', label: t('body.unstated') },
        ]}
      />
      {open === 'height' && (
        <HeightDialog heightCm={heightCm} returnFocusRef={heightRow} onClose={close} />
      )}
      {open === 'birthDate' && (
        <BirthDateDialog birthDate={birthDate} returnFocusRef={birthRow} onClose={close} />
      )}
    </section>
  );
}
