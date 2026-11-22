import { CloudOff, RefreshCw, Share, WifiOff, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../components/Button.tsx';
import { shouldShowIosInstallHint } from './install-hint.ts';
import { useConnection } from './useConnection.ts';

const HINT_DISMISSED_KEY = 'vektor.iosInstallHint.dismissed';

function readDismissed(): boolean {
  try {
    return localStorage.getItem(HINT_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function isStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia('(display-mode: standalone)').matches;
}

function Notice({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 border-b border-line bg-raised px-5 py-3 text-[15px]">
      <span className="mt-0.5 flex-none text-violet">{icon}</span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">{children}</div>
    </div>
  );
}

function ConnectionNotice() {
  const { t } = useTranslation();
  const connection = useConnection();

  return (
    <div role="status" aria-live="polite">
      {connection === 'offline' && (
        <Notice icon={<WifiOff size={18} strokeWidth={1.75} aria-hidden="true" />}>
          <p>
            <strong className="font-semibold text-ink">{t('pwa.offline')}</strong>{' '}
            <span className="text-mute">{t('pwa.offlineBody')}</span>
          </p>
        </Notice>
      )}
      {connection === 'unreachable' && (
        <Notice icon={<CloudOff size={18} strokeWidth={1.75} aria-hidden="true" />}>
          <p>
            <strong className="font-semibold text-ink">{t('pwa.unreachable')}</strong>{' '}
            <span className="text-mute">{t('pwa.unreachableBody')}</span>
          </p>
        </Notice>
      )}
    </div>
  );
}

/** Offered after a deploy; never reloads by itself, so a workout is never interrupted. */
function UpdateNotice() {
  const { t } = useTranslation();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;
  return (
    <Notice icon={<RefreshCw size={18} strokeWidth={1.75} aria-hidden="true" />}>
      <p className="flex-1 text-ink">{t('pwa.updateAvailable')}</p>
      <div className="flex gap-2">
        <Button
          variant="ghost"
          onClick={() => {
            setNeedRefresh(false);
          }}
        >
          {t('pwa.later')}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            void updateServiceWorker(true);
          }}
        >
          {t('pwa.reload')}
        </Button>
      </div>
    </Notice>
  );
}

/** iOS has no install prompt; explain Share → Add to Home Screen until installed or dismissed. */
function IosInstallHint() {
  const { t } = useTranslation();
  const [show, setShow] = useState(() =>
    shouldShowIosInstallHint({
      userAgent: navigator.userAgent,
      standalone: isStandalone(),
      dismissed: readDismissed(),
      maxTouchPoints: navigator.maxTouchPoints,
    }),
  );

  if (!show) return null;
  return (
    <section aria-label={t('pwa.installTitle')}>
      <Notice icon={<Share size={18} strokeWidth={1.75} aria-hidden="true" />}>
        <p className="flex-1">
          <strong className="font-semibold text-ink">{t('pwa.installTitle')}</strong>{' '}
          <span className="text-mute">{t('pwa.installBody')}</span>
        </p>
        <button
          type="button"
          aria-label={t('pwa.dismiss')}
          onClick={() => {
            try {
              localStorage.setItem(HINT_DISMISSED_KEY, '1');
            } catch {
              // Private mode: the hint simply comes back next time.
            }
            setShow(false);
          }}
          className="-my-2 -mr-3 flex size-11 flex-none items-center justify-center text-mute hover:text-ink"
        >
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </Notice>
    </section>
  );
}

/** App-wide notices above the screen: connection, update, install. */
export function Notices() {
  return (
    <div>
      <ConnectionNotice />
      <UpdateNotice />
      <IosInstallHint />
    </div>
  );
}
