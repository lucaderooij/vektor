import { useEffect, type RefObject } from 'react';

/**
 * Says on an open dialog what of the screen can be seen, for its place (`dialog` in app.css).
 *
 * The on-screen keyboard leaves the page as it is and covers it: it makes the visual viewport
 * smaller, and iOS may move that over the page to show the field. Where the dialog goes follows
 * from that, whatever keyboard it is.
 */
export function useSeenArea(ref: RefObject<HTMLDialogElement | null>, open: boolean) {
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const viewport = window.visualViewport;

    function say() {
      if (!dialog?.open) return;
      // The dialog and the room around it, exactly, wherever it is now (also when it is too tall).
      const { marginTop, height, marginBottom } = getComputedStyle(dialog);
      const screen = parseFloat(marginTop) + parseFloat(height) + parseFloat(marginBottom);
      // Zoomed in, what is seen is a part chosen by hand.
      const seen = viewport && Math.abs(viewport.scale - 1) < 0.01 ? viewport : null;
      dialog.style.setProperty('--screen', `${String(screen)}px`);
      dialog.style.setProperty('--seen-top', `${String(seen?.offsetTop ?? 0)}px`);
      dialog.style.setProperty('--seen-height', `${String(seen?.height ?? screen)}px`);
      const body = dialog.firstElementChild;
      if (body) letScrollByKey(body);
    }

    say();
    viewport?.addEventListener('resize', say);
    viewport?.addEventListener('scroll', say);
    return () => {
      viewport?.removeEventListener('resize', say);
      viewport?.removeEventListener('scroll', say);
    };
  }, [ref, open]);
}

/** What scrolls takes focus when nothing in it does: otherwise no key could scroll it. */
function letScrollByKey(body: Element) {
  const reachable = body.querySelector('a, button, input, select, textarea') !== null;
  if (!reachable && body.scrollHeight > body.clientHeight) body.setAttribute('tabindex', '0');
  else body.removeAttribute('tabindex');
}
