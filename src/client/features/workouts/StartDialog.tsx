import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '../../api/request.ts';
import { Button } from '../../components/Button.tsx';
import { Dialog } from '../../components/Dialog.tsx';

export interface StartChoice {
  key: string;
  name: string;
  about: string;
  onChoose: () => void;
}

interface Props {
  title: string;
  choices: StartChoice[];
  busy: boolean;
  error: Error | null;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/** Choose what to start, in one tap. */
export function StartDialog({ title, choices, busy, error, returnFocusRef, onClose }: Props) {
  const { t } = useTranslation();
  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      returnFocusRef={returnFocusRef}
      actions={<Button onClick={onClose}>{t('common.cancel')}</Button>}
    >
      <ul className="mt-2 max-h-[50dvh] overflow-y-auto border-b border-line">
        {choices.map(({ key, name, about, onChoose }) => (
          <li key={key}>
            <button
              type="button"
              disabled={busy}
              onClick={onChoose}
              className="flex min-h-[58px] w-full min-w-0 flex-col justify-center border-t border-line px-1 text-left hover:bg-ground disabled:opacity-40"
            >
              <span className="w-full truncate text-base font-medium text-ink">{name}</span>{' '}
              <span className="w-full truncate text-[13px] text-mute">{about}</span>
            </button>
          </li>
        ))}
      </ul>
      {error !== null && (
        <p role="alert" className="mt-3 text-[13px] text-danger">
          {t(errorMessageKey(error))}
        </p>
      )}
    </Dialog>
  );
}
