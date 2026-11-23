import { CircleAlert, CloudOff, CloudUpload, RefreshCw, Share, WifiOff, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../components/Button.tsx';
import { Dialog } from '../components/Dialog.tsx';
import { outbox, storage } from '../sync/index.ts';
import { SyncTriggers } from '../sync/SyncTriggers.tsx';
import { useOutbox } from '../sync/useOutbox.ts';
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
    <div className="notice flex items-start gap-3 border-b border-line bg-raised px-5 py-3 text-[15px]">
      <span className="mt-0.5 flex-none text-violet">{icon}</span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">{children}</div>
    </div>
  );
}

/** True once `value` has stayed true for `ms`: a quick sync never flashes a notice. */
function useSustained(value: boolean, ms: number): boolean {
  const [sustained, setSustained] = useState(false);
  useEffect(() => {
    if (!value) return;
    const timer = setTimeout(() => {
      setSustained(true);
    }, ms);
    return () => {
      clearTimeout(timer);
      setSustained(false);
    };
  }, [value, ms]);
  return value && sustained;
}

function ConnectionNotice() {
  const { t } = useTranslation();
  const connection = useConnection();
  const { pending } = useOutbox();
  const syncing = useSustained(connection === 'ok' && pending > 0, 2000);
  const waiting = pending > 0 && (
    <span className="block text-mute">{t('pwa.pending', { count: pending })}</span>
  );

  return (
    <div role="status" aria-live="polite">
      {connection === 'offline' && (
        <Notice icon={<WifiOff size={18} strokeWidth={1.75} aria-hidden="true" />}>
          <p>
            <strong className="font-semibold text-ink">{t('pwa.offline')}</strong>{' '}
            <span className="text-mute">{t('pwa.offlineBody')}</span>
            {waiting}
          </p>
        </Notice>
      )}
      {connection === 'unreachable' && (
        <Notice icon={<CloudOff size={18} strokeWidth={1.75} aria-hidden="true" />}>
          <p>
            <strong className="font-semibold text-ink">{t('pwa.unreachable')}</strong>{' '}
            <span className="text-mute">{t('pwa.unreachableBody')}</span>
            {waiting}
          </p>
        </Notice>
      )}
      {syncing && (
        <Notice icon={<CloudUpload size={18} strokeWidth={1.75} aria-hidden="true" />}>
          <p>
            <strong className="font-semibold text-ink">{t('pwa.syncing')}</strong>{' '}
            <span className="text-mute">{t('pwa.pending', { count: pending })}</span>
          </p>
        </Notice>
      )}
    </div>
  );
}

/** Changes the server refused when they synced: shown until dismissed, never dropped silently. */
function RejectedNotice() {
  const { t } = useTranslation();
  const { rejected } = useOutbox();
  const [confirming, setConfirming] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  if (rejected === 0) return null;
  return (
    <div role="alert">
      <Notice icon={<CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />}>
        <p className="flex-1">
          <strong className="font-semibold text-ink">
            {t('pwa.rejected', { count: rejected })}
          </strong>{' '}
          <span className="text-mute">{t('pwa.rejectedBody', { count: rejected })}</span>
        </p>
        <Button
          ref={opener}
          variant="ghost"
          onClick={() => {
            setConfirming(true);
          }}
        >
          {t('pwa.dismiss')}
        </Button>
      </Notice>
      {/* Discarding can't be undone: the changes exist only on this device. */}
      <Dialog
        open={confirming}
        onClose={() => {
          setConfirming(false);
        }}
        title={t('pwa.discardTitle', { count: rejected })}
        description={t('pwa.discardBody', { count: rejected })}
        returnFocusRef={opener}
        actions={
          <>
            <Button
              autoFocus
              onClick={() => {
                setConfirming(false);
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirming(false);
                void outbox.dismissRejected();
              }}
            >
              {t('pwa.discard')}
            </Button>
          </>
        }
      />
    </div>
  );
}

/** IndexedDB couldn't be opened: changes live only as long as this page does. */
function StorageNotice() {
  const { t } = useTranslation();
  const state = useSyncExternalStore(storage.subscribe, storage.state);
  if (state !== 'memory') return null;
  return (
    <div role="alert">
      <Notice icon={<CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />}>
        <p>
          <strong className="font-semibold text-ink">{t('pwa.memoryOnly')}</strong>{' '}
          <span className="text-mute">{t('pwa.memoryOnlyBody')}</span>
        </p>
      </Notice>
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

/** App-wide notices above the screen: connection and sync, update, install. */
export function Notices() {
  return (
    <div className="notices">
      <SyncTriggers />
      <ConnectionNotice />
      <StorageNotice />
      <RejectedNotice />
      <UpdateNotice />
      <IosInstallHint />
    </div>
  );
}
