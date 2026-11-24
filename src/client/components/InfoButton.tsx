import { Info } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button.tsx';
import { Dialog } from './Dialog.tsx';

interface InfoButtonProps {
  /** What is explained: the explanation's title. */
  title: string;
  body: string;
  /** The reputable source that the explanation is based on. */
  source: string;
}

/**
 * A small i beside what it explains. What explains something is never shown outright (the owner,
 * 2026-11-25): pressing this shows it. Goes right after a word, in a row that centres them.
 */
export function InfoButton({ title, body, source }: InfoButtonProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
  };
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={t('common.about', { name: title })}
        onClick={() => {
          setOpen(true);
        }}
        // 44 px to press, and no more room in its row than the icon and 4 px before it.
        className="pointer-events-auto -my-3.5 -mr-3.5 -ml-2.5 flex size-11 flex-none items-center justify-center rounded-md text-mute hover:text-ink"
      >
        <Info size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open && (
        <Dialog
          open
          onClose={close}
          title={title}
          description={body}
          returnFocusRef={button}
          actions={
            <Button autoFocus onClick={close}>
              {t('common.close')}
            </Button>
          }
        >
          <p className="text-[13px] wrap-anywhere text-mute">{source}</p>
        </Dialog>
      )}
    </>
  );
}
