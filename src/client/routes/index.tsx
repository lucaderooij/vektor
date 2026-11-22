import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { healthQuery } from '../api/health.ts';

export const Route = createFileRoute('/')({
  component: Placeholder,
});

function Placeholder() {
  const { t } = useTranslation();
  const health = useQuery(healthQuery);

  const status = health.isPending
    ? t('placeholder.server.checking')
    : health.isSuccess
      ? t('placeholder.server.ok')
      : t('placeholder.server.unreachable');

  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 p-6">
      <h1 className="text-4xl font-bold tracking-tight">{t('app.name')}</h1>
      <p className="text-lg text-neutral-700">{t('placeholder.tagline')}</p>
      <p role="status" className="text-base text-neutral-700">
        {status}
      </p>
    </main>
  );
}
