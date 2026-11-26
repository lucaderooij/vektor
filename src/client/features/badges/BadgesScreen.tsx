import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { BackLink } from '../../components/BackLink.tsx';
import { EmptyState, ScreenHeader } from '../../shell/AppShell.tsx';
import { useDisplay } from '../settings/useDisplay.ts';
import { useBadges } from './api.ts';
import { earnedCount, recentBadges, type Badge } from './badges.ts';
import { BadgeLogo } from './BadgeLogo.tsx';
import { badgeName, progressFraction, progressText, reachedText } from './format.ts';
import { useExerciseNames } from './useExerciseNames.ts';

function Row({ badge, name }: { badge: Badge; name: string }) {
  const { t, i18n } = useTranslation();
  const { weightUnit } = useDisplay();
  const earned = earnedCount(badge);
  const all = badge.tiers.length;
  const reached = reachedText(badge, weightUnit, t, i18n.language);
  const progress = progressText(badge, weightUnit, t);

  return (
    <li className="flex gap-3.5 border-t border-line px-5 py-3.5">
      <BadgeLogo earned={earned > 0} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-base font-medium wrap-anywhere text-ink">
            {name}
            <span className="sr-only">, {t('badges.tiers', { earned, all })}.</span>
          </span>
          <span aria-hidden="true" className="text-[13px] whitespace-nowrap text-mute">
            {earned}/{all}
          </span>
        </div>
        {reached !== null && <div className="text-[13px] text-mute">{reached}</div>}
        {progress === null ? (
          <div className="mt-1.5 text-[13px] text-violet">{t('badges.allTiers')}</div>
        ) : (
          <>
            <div aria-hidden="true" className="mt-2.5 h-1 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-violet"
                style={{ width: `${String(progressFraction(badge) * 100)}%` }}
              />
            </div>
            <div className="mt-1.5 text-[13px] text-mute">{progress}</div>
          </>
        )}
      </div>
    </li>
  );
}

interface SectionProps {
  title: string;
  badges: Badge[];
  names: Map<string, string>;
}

function Section({ title, badges, names }: SectionProps) {
  const { t } = useTranslation();
  const id = useId();
  if (badges.length === 0) return null;
  return (
    <section aria-labelledby={id} className="pb-8">
      <h2 id={id} className="label px-5 pb-3">
        {title} · {badges.length}
      </h2>
      <ul className="border-b border-line">
        {badges.map((badge) => (
          <Row key={badge.key} badge={badge} name={badgeName(badge, t, names)} />
        ))}
      </ul>
    </section>
  );
}

/** Every badge: those earned, newest first, and those still to earn, each with its progress. */
export function BadgesScreen() {
  const { t, i18n } = useTranslation();
  const badges = useBadges();
  const { names, isError } = useExerciseNames();

  const known = badges.data !== undefined && names !== undefined;
  const none = badges.data?.find((b) => b.kind === 'workouts')?.amount === 0;
  const earned = recentBadges(badges.data ?? [], Infinity);
  const name = (badge: Badge) => badgeName(badge, t, names ?? new Map<string, string>());
  // The totals' in their order, then the Stronger ones by exercise.
  const toEarn = (badges.data ?? [])
    .filter((b) => earnedCount(b) === 0)
    .sort(
      (a, b) =>
        Number(a.kind === 'stronger') - Number(b.kind === 'stronger') ||
        (a.kind === 'stronger' ? name(a).localeCompare(name(b), i18n.language) : 0),
    );

  return (
    <>
      <BackLink to="/progress" label={t('nav.progress')} />
      <ScreenHeader title={t('badges.title')} />
      {(badges.isError || isError) && (
        <p className="border-y border-line px-5 py-6 text-[15px] text-mute">
          {t('badges.loadFailed')}
        </p>
      )}
      {known && none && <EmptyState title={t('badges.emptyTitle')} body={t('badges.emptyBody')} />}
      {known && !none && (
        <>
          <Section title={t('badges.earned')} badges={earned} names={names} />
          <Section title={t('badges.toEarn')} badges={toEarn} names={names} />
        </>
      )}
    </>
  );
}
