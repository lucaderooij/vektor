import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDisplay } from '../settings/useDisplay.ts';
import { useBadges } from './api.ts';
import { recentBadges } from './badges.ts';
import { BadgeLogo } from './BadgeLogo.tsx';
import { badgeName, reachedParts } from './format.ts';
import { useExerciseNames } from './useExerciseNames.ts';

/** As many as Progress shows (the owner). */
const RECENT = 3;
const COLUMNS = ['', 'grid-cols-1', 'grid-cols-2', 'grid-cols-3'];

/** The badges reached most recently on Progress, beside each other; opens all of them. */
export function RecentBadges() {
  const { t, i18n } = useTranslation();
  const { weightUnit } = useDisplay();
  const { data: badges } = useBadges();
  const { names } = useExerciseNames();

  const title = t('badges.title');
  const cells =
    badges === undefined || names === undefined
      ? undefined
      : recentBadges(badges, RECENT).map((badge) => {
          const parts = reachedParts(badge, weightUnit, t, i18n.language);
          return { key: badge.key, name: badgeName(badge, t, names), ...parts };
        });
  const text =
    cells?.length === 0
      ? [t('badges.none')]
      : (cells ?? []).map(({ name, tier, date }) => `${name}: ${tier ?? ''}, ${date ?? ''}.`);

  return (
    <section aria-labelledby="badges-title" className="relative border-b border-line">
      <Link to="/badges" className="absolute inset-0 hover:bg-raised">
        <span className="sr-only">{[title, ...text].join(' ')}</span>
      </Link>
      <div className="pointer-events-none relative px-5 pt-4 pb-5">
        <div className="flex items-center justify-between gap-3.5">
          <h2 id="badges-title" className="label">
            {title}
          </h2>
          <ChevronRight
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 text-mute"
          />
        </div>
        {cells?.length === 0 && (
          <p aria-hidden="true" className="pt-2 text-[15px] text-mute">
            {t('badges.none')}
          </p>
        )}
        {cells !== undefined && cells.length > 0 && (
          <ul
            aria-hidden="true"
            className={`grid gap-4 pt-3.5 text-center ${COLUMNS[cells.length] ?? ''}`}
          >
            {cells.map(({ key, name, tier, date }) => (
              <li key={key} className="min-w-0">
                <BadgeLogo earned size={48} className="mx-auto" />
                {/* Room for the ellipsis: Chrome draws it past the end of a centred line. */}
                <div className="mt-2 line-clamp-2 px-1 text-[13px] wrap-anywhere text-ink">
                  {name}
                </div>
                <div className="text-[13px] text-mute">{tier}</div>
                <div className="text-[13px] text-mute">{date}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
