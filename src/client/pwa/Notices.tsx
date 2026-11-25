import { CircleAlert, RefreshCw, Share, X } from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../components/Button.tsx';
import { Dialog } from '../components/Dialog.tsx';
import { outbox, storage } from '../sync/index.ts';
import { SyncTriggers } from '../sync/SyncTriggers.tsx';
import { useOutbox } from '../sync/useOutbox.ts';
import { shouldShowIosInstallHint } from './install-hint.ts';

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

/** A tap in progress when a notice appears is meant for what was there. */
const TAKES_TAPS_AFTER_MS = 500;

let shown = 0;

interface NoticeProps {
  icon: ReactNode;
  children: ReactNode;
  role: 'alert' | 'status' | 'region';
  label?: string;
}

function Notice({ icon, children, role, label }: NoticeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [takesTaps, setTakesTaps] = useState(false);

  // A newer notice goes on top, so the ones already there stay where they are.
  useLayoutEffect(() => {
    shown += 1;
    if (ref.current) ref.current.style.order = String(-shown);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setTakesTaps(true);
    }, TAKES_TAPS_AFTER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  return (
    <div
      ref={ref}
      role={role}
      aria-label={label}
      className={`notice border-t border-line bg-raised text-[15px] ${takesTaps ? 'pointer-events-auto' : ''}`}
    >
      <div className="mx-auto flex max-w-2xl items-start gap-3 px-5 py-3">
        <span className="mt-0.5 flex-none text-violet">{icon}</span>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">{children}</div>
      </div>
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
    <>
      <Notice role="alert" icon={<CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />}>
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
    </>
  );
}

/** IndexedDB couldn't be opened: changes live only as long as this page does. */
function StorageNotice() {
  const { t } = useTranslation();
  const state = useSyncExternalStore(storage.subscribe, storage.state);
  if (state !== 'memory') return null;
  return (
    <Notice role="alert" icon={<CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />}>
      <p>
        <strong className="font-semibold text-ink">{t('pwa.memoryOnly')}</strong>{' '}
        <span className="text-mute">{t('pwa.memoryOnlyBody')}</span>
      </p>
    </Notice>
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
    <Notice role="status" icon={<RefreshCw size={18} strokeWidth={1.75} aria-hidden="true" />}>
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
    <Notice
      role="region"
      label={t('pwa.installTitle')}
      icon={<Share size={18} strokeWidth={1.75} aria-hidden="true" />}
    >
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
  );
}

/**
 * App-wide notices that ask for something, in a bar over the bottom of the screen: they never move
 * the page or its action (ActionBar.tsx). The page ends with as much extra space (app.css), so nothing stays hidden behind it.
 * The connection status is not here but in the title row (ConnectionStatus.tsx).
 */
export function Notices() {
  const bar = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return;
    const root = document.documentElement.style;
    const observer = new ResizeObserver(() => {
      root.setProperty('--notices-height', `${element.offsetHeight}px`);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.removeProperty('--notices-height');
    };
  }, []);

  return (
    <>
      <SyncTriggers />
      <div
        ref={bar}
        className="notices pointer-events-none fixed inset-x-0 bottom-[calc(var(--tab-bar)+var(--action-bar))] z-10 flex max-h-[50dvh] flex-col overflow-y-auto overscroll-contain bg-raised empty:hidden md:left-56 md:pb-[env(safe-area-inset-bottom)]"
      >
        <StorageNotice />
        <RejectedNotice />
        <UpdateNotice />
        <IosInstallHint />
      </div>
    </>
  );
}
