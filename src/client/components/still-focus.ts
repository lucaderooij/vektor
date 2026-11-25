import type { MouseEvent } from 'react';

/*
 * On an iPhone a field that gets focus moves the whole screen, so that the field is in the middle of
 * what the keyboard leaves visible, also when it was visible already; how that goes depends on how
 * far the page is scrolled. It doesn't when the focus says so (preventScroll: WebKit's
 * _zoomToRevealFocusedElement). A dialog gets clear of the keyboard itself (useSeenArea.ts), so
 * there the screen stays still.
 */

/** Only iOS has navigator.standalone. */
const isIos = () => 'standalone' in navigator;

type Typed = HTMLInputElement | HTMLTextAreaElement;

const isTyped = (el: unknown): el is Typed =>
  el instanceof HTMLElement && el.matches('input[type="text"], textarea');

/** Opens a dialog as a modal, which focuses the first thing in it. */
export function showStill(dialog: HTMLDialogElement) {
  const body = dialog.firstElementChild;
  const first = body?.querySelector('a, :is(button, input, select, textarea):enabled');
  if (!isIos() || !(body instanceof HTMLElement) || !isTyped(first)) {
    dialog.showModal();
    return;
  }
  // Opening would focus the field in its own way, and that is the one that counts.
  body.inert = true;
  dialog.showModal();
  body.inert = false;
  first.focus({ preventScroll: true });
}

function focusInstead(event: MouseEvent, field: unknown) {
  // In the field that has focus already, a press only places the caret.
  if (!isIos() || !isTyped(field) || field === document.activeElement) return;
  event.preventDefault();
  field.focus({ preventScroll: true });
}

/** For a press on a field. */
export function pressStill(event: MouseEvent) {
  focusInstead(event, event.target);
}

/** For a click on a field's label. */
export function labelStill(event: MouseEvent) {
  if (event.target instanceof Element) {
    focusInstead(event, event.target.closest('label')?.control);
  }
}
