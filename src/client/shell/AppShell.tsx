import { Link, useLocation } from '@tanstack/react-router';
import {
  CalendarDays,
  ChartNoAxesColumn,
  ClipboardList,
  Dumbbell,
  House,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ConnectionLabel, ConnectionStatusProvider } from '../pwa/ConnectionStatus.tsx';
import { Notices } from '../pwa/Notices.tsx';

interface Tab {
  to: '/' | '/workouts' | '/routines' | '/exercises' | '/progress' | '/settings';
  /** Other paths that belong to this tab, such as the workout in progress to Workouts. */
  also?: string[];
  labelKey:
    | 'nav.home'
    | 'nav.workouts'
    | 'nav.routines'
    | 'nav.exercises'
    | 'nav.progress'
    | 'nav.settings';
  Icon: LucideIcon;
}

// Six labels fill a phone; a seventh tab (Knowledge) needs another place.
const tabs: Tab[] = [
  { to: '/', labelKey: 'nav.home', Icon: House },
  { to: '/workouts', labelKey: 'nav.workouts', Icon: ClipboardList, also: ['/workout'] },
  { to: '/routines', labelKey: 'nav.routines', Icon: CalendarDays },
  { to: '/exercises', labelKey: 'nav.exercises', Icon: Dumbbell },
  { to: '/progress', labelKey: 'nav.progress', Icon: ChartNoAxesColumn, also: ['/totals'] },
  { to: '/settings', labelKey: 'nav.settings', Icon: Settings },
];

/**
 * Phones: content above a full-width bottom tab bar that clears the home indicator.
 * From 768 px: a left rail with the wordmark, content in a centred column.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  return (
    <div className="min-h-(--app-height) md:pl-56">
      <nav
        aria-label={t('nav.label')}
        className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-ground pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:left-0 md:w-56 md:border-t-0 md:border-r md:pt-[max(env(safe-area-inset-top),24px)] md:pb-6"
      >
        <p className="hidden px-6 pb-8 text-[13px] font-semibold tracking-[0.32em] text-ink md:block">
          {t('app.name').toUpperCase()}
        </p>
        <ul className="flex md:flex-col md:gap-1 md:px-3">
          {tabs.map(({ to, labelKey, Icon, also = [] }) => {
            const active =
              pathname === to || pathname.startsWith(`${to}/`) || also.includes(pathname);
            return (
              <li
                key={to}
                className="flex-1 max-[479px]:min-w-11 max-[479px]:flex-auto md:flex-none"
              >
                <Link
                  to={to}
                  {...(active ? { 'aria-current': 'page' as const } : {})}
                  className={`group relative flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium text-mute max-[399px]:text-[11px] max-[339px]:text-[10px] hover:text-ink md:min-h-11 md:flex-row md:justify-start md:gap-3 md:rounded-md md:border md:border-transparent md:px-3 md:text-sm [&.is-active]:text-ink before:absolute before:inset-x-0 before:top-0 before:h-px [&.is-active]:before:bg-violet md:before:hidden md:[&.is-active]:border-violet/60 md:[&.is-active]:bg-violet-soft/40 ${active ? 'is-active' : ''}`}
                >
                  <Icon
                    size={20}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="group-[.is-active]:text-violet"
                  />
                  {t(labelKey)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <main className="mx-auto max-w-2xl pt-(--top-inset) pb-[calc(var(--tab-bar)+var(--notices-height))] md:pb-[calc(48px+var(--notices-height))]">
        <ConnectionStatusProvider>{children}</ConnectionStatusProvider>
        <Notices />
      </main>
    </div>
  );
}

/**
 * The screen's title (the page's h1) with optional metadata on the right, and between them the
 * connection status when there is something to say about it.
 */
export function ScreenHeader({ title, meta }: { title: string; meta?: ReactNode }) {
  return (
    <header className="flex items-baseline gap-3 px-5 pt-5 pb-4 md:pt-10">
      <h1 className="text-[22px] font-semibold tracking-[-0.02em] wrap-anywhere">{title}</h1>
      <ConnectionLabel />
      {meta !== undefined && <span className="label">{meta}</span>}
    </header>
  );
}

/** What a list shows before it has anything in it. */
export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <section className="border-t border-line px-5 pt-10 pb-12">
      <h2 className="text-base font-medium text-ink">{title}</h2>
      <p className="mt-1 max-w-[42ch] text-[15px] text-mute">{body}</p>
    </section>
  );
}
