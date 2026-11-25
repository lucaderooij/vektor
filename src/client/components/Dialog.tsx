import { useEffect, useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { labelStill, pressStill, showStill } from './still-focus.ts';
import { useSeenArea } from './useSeenArea.ts';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** Buttons; put `autoFocus` on the safe choice (e.g. Cancel). */
  actions: ReactNode;
  /** Optional body between the description and the actions, e.g. a form field. */
  children?: ReactNode;
  /**
   * Element to focus when the dialog closes. Browsers return focus to the element that was
   * focused before opening, but WebKit (iPhone, Safari) does not focus a button on tap or click.
   */
  returnFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * A modal built on the native <dialog>: the browser traps focus, closes on Escape and returns
 * focus to the element that opened it.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  actions,
  children,
  returnFocusRef,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useSeenArea(ref, open);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      showStill(dialog);
      // Text that scrolls is what Chrome focuses; the (safe) choice comes first.
      if (document.activeElement === dialog.firstElementChild) {
        dialog.querySelector('button')?.focus();
      }
    }
    if (!open && dialog.open) dialog.close();
    opener.current = returnFocusRef?.current ?? null;
  }, [open, returnFocusRef]);

  // A screen that renders its dialog only while needed removes it open: close it and return
  // focus in that same step. Any later, it would take focus from a field already being typed in.
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      if (!dialog?.open) return;
      dialog.close();
      opener.current?.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description === undefined ? undefined : descriptionId}
      onMouseDown={pressStill}
      onClick={labelStill}
      onClose={(event) => {
        // From the cleanup above: the dialog is gone, or (StrictMode's remount) open again.
        const dialog = event.currentTarget;
        if (!dialog.isConnected || dialog.open) return;
        onClose();
        returnFocusRef?.current?.focus();
      }}
      // In the middle of the screen, clear of the on-screen keyboard: see app.css.
      // Takes clicks, breaks lines and isn't bold also when opened from something that doesn't.
      className="pointer-events-auto mx-auto w-[min(100vw-32px,400px)] flex-col rounded-md border border-line bg-raised p-0 font-normal whitespace-normal text-ink outline-none open:flex"
    >
      {/* Scrolls where it doesn't fit; the actions stay. */}
      <div className="flex min-h-0 flex-col gap-2 overflow-y-auto overscroll-contain p-5">
        <h2 id={titleId} className="text-lg font-semibold tracking-[-0.01em] wrap-anywhere">
          {title}
        </h2>
        {description !== undefined && (
          <p id={descriptionId} className="text-[15px] wrap-anywhere text-mute">
            {description}
          </p>
        )}
        {children}
      </div>
      <div className="flex flex-none flex-wrap justify-end gap-2 border-t border-line px-5 py-3">
        {actions}
      </div>
    </dialog>
  );
}
