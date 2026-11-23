import { CloudOff, CloudUpload, WifiOff, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button.tsx';
import { Dialog } from '../components/Dialog.tsx';
import { useOutbox } from '../sync/useOutbox.ts';
import {
  ConnectionStatusContext,
  useConnectionStatus,
  type ConnectionStatus,
} from './connection-status.ts';
import { useConnection } from './useConnection.ts';

/** Saving quickly never flashes "Syncing". */
const SYNCING_AFTER_MS = 2000;

const texts = {
  offline: {
    Icon: WifiOff,
    short: 'pwa.offlineShort',
    title: 'pwa.offline',
    body: 'pwa.offlineBody',
  },
  unreachable: {
    Icon: CloudOff,
    short: 'pwa.unreachableShort',
    title: 'pwa.unreachable',
    body: 'pwa.unreachableBody',
  },
  syncing: { Icon: CloudUpload, short: 'pwa.syncingShort', title: 'pwa.syncing', body: null },
} as const satisfies Record<
  ConnectionStatus['kind'],
  { Icon: LucideIcon; short: string; title: string; body: string | null }
>;

/** True once `value` has stayed true for `ms`. */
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

function useStatusTexts({ kind, pending }: ConnectionStatus) {
  const { t } = useTranslation();
  const { short, title, body } = texts[kind];
  const waiting = pending > 0 ? t('pwa.pending', { count: pending }) : null;
  return {
    short: t(short),
    title: t(title),
    waiting,
    details: [body === null ? null : t(body), waiting].filter((s) => s !== null).join(' '),
  };
}

/** Says it to a screen reader, from a place that is always there (the label is not). */
function Announcement({ status }: { status: ConnectionStatus }) {
  const { title, details } = useStatusTexts(status);
  return (
    <p>
      {title} {details}
    </p>
  );
}

/**
 * Works out the connection status once for the whole app, so it carries over from screen to
 * screen. The title row shows it (ConnectionLabel).
 */
export function ConnectionStatusProvider({ children }: { children: ReactNode }) {
  const connection = useConnection();
  const { pending } = useOutbox();
  const syncing = useSustained(connection === 'ok' && pending > 0, SYNCING_AFTER_MS);
  const kind = connection !== 'ok' ? connection : syncing ? 'syncing' : null;
  const status = useMemo(
    (): ConnectionStatus | null => (kind === null ? null : { kind, pending }),
    [kind, pending],
  );

  return (
    <ConnectionStatusContext value={status}>
      {children}
      <div role="status" aria-live="polite" className="sr-only">
        {status !== null && <Announcement status={status} />}
      </div>
    </ConnectionStatusContext>
  );
}

/**
 * The connection status in a title row. Its place is always there, takes only what the title and
 * the metadata leave over, and never gives way to what is in it: so showing the status moves
 * nothing. When it is narrow, the count goes first, then the word (they wrap out of sight).
 */
export function ConnectionLabel() {
  const status = useConnectionStatus();
  return (
    <span className="connection flex h-4 min-w-4 flex-1 items-center justify-end">
      {/* Keeps the baseline the same with and without a status. */}
      <span aria-hidden="true" className="label">
        &#8203;
      </span>
      {status !== null && <StatusButton status={status} />}
    </span>
  );
}

function StatusButton({ status }: { status: ConnectionStatus }) {
  const { t } = useTranslation();
  const [explaining, setExplaining] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const { short, title, waiting, details } = useStatusTexts(status);
  const { Icon } = texts[status.kind];
  const close = () => {
    setExplaining(false);
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={waiting === null ? short : `${short} · ${waiting}`}
        onClick={() => {
          setExplaining(true);
        }}
        className="label -m-3.5 flex h-11 min-w-11 items-center px-3.5 text-ink hover:text-violet"
      >
        <span className="flex h-4 flex-wrap content-start justify-end gap-x-1 overflow-hidden whitespace-nowrap">
          <Icon
            size={14}
            strokeWidth={1.75}
            aria-hidden="true"
            className="my-px mr-0.5 flex-none"
          />
          <span>{short}</span>
          {status.pending > 0 && <span>· {status.pending}</span>}
        </span>
      </button>
      {explaining && (
        <Dialog
          open
          onClose={close}
          title={title}
          description={details}
          returnFocusRef={button}
          actions={
            <Button autoFocus onClick={close}>
              {t('common.close')}
            </Button>
          }
        />
      )}
    </>
  );
}
