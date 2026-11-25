import { useEffect, type RefObject } from 'react';

/**
 * Says on an open dialog what of the screen can be seen, for its place (`dialog` in app.css), and
 * keeps what is in it reachable when that gets small. Before the dialog opens, so that it opens in
 * its place.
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
      if (!dialog) return;
      // Zoomed in, what is seen is a part chosen by hand: then it is as if all was.
      const seen = viewport && Math.abs(viewport.scale - 1) < 0.01 ? viewport : null;
      for (const [name, value] of [
        ['--seen-top', seen?.offsetTop],
        ['--seen-height', seen?.height],
      ] as const) {
        if (value === undefined) dialog.style.removeProperty(name);
        else dialog.style.setProperty(name, `${String(value)}px`);
      }
    }

    say();
    viewport?.addEventListener('resize', say);
    viewport?.addEventListener('scroll', say);
    const body = dialog.firstElementChild;
    const sized = new ResizeObserver(() => {
      if (!body) return;
      letScrollByKey(body);
      keepInView(body);
    });
    if (body) sized.observe(body);
    return () => {
      viewport?.removeEventListener('resize', say);
      viewport?.removeEventListener('scroll', say);
      sized.disconnect();
    };
  }, [ref, open]);
}

/** What scrolls takes focus when nothing in it does: otherwise no key could scroll it. */
function letScrollByKey(body: Element) {
  const reachable = body.querySelector('a, button, input, select, textarea') !== null;
  if (!reachable && body.scrollHeight > body.clientHeight) body.setAttribute('tabindex', '0');
  else body.removeAttribute('tabindex');
}

/** The field being typed in, when what is around it gets too small to show everything. */
function keepInView(body: Element) {
  const field = document.activeElement;
  if (!field || field === body || !body.contains(field)) return;
  const space = body.getBoundingClientRect();
  const { top, bottom } = field.getBoundingClientRect();
  // With its focus ring, and whole: a scroll position may be rounded down.
  const under = Math.ceil(bottom + 2 - space.bottom);
  if (under > 0) body.scrollTop += Math.min(under, Math.floor(top - 2 - space.top));
}
