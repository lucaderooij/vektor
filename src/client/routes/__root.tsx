import { Link, Outlet, createRootRoute } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { BodyReminder } from '../features/body/BodyReminder.tsx';
import { SettingsEffects } from '../features/settings/SettingsEffects.tsx';
import { TimezoneSync } from '../features/settings/TimezoneSync.tsx';
import { AppShell, ScreenHeader } from '../shell/AppShell.tsx';

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootLayout() {
  return (
    <AppShell>
      <SettingsEffects />
      <TimezoneSync />
      <Outlet />
      <BodyReminder />
    </AppShell>
  );
}

function NotFound() {
  const { t } = useTranslation();
  return (
    <>
      <ScreenHeader title={t('notFound.title')} />
      <div className="border-t border-line px-5 pt-6">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center text-violet underline underline-offset-4"
        >
          {t('notFound.home')}
        </Link>
      </div>
    </>
  );
}
