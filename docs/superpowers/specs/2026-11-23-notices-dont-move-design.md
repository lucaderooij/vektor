# Notices that don't move the page (design)

Date: 2026-11-23. Chosen by the owner: the connection status in the title row, every other notice
in a bar at the bottom.

## Problem

Notices were the first thing in the page, in normal flow. One that appears or goes away moves
everything under it (measured: 70 px), and a tap in progress lands on something else and is lost
(reproduced in WebKit and Chromium at the top of a page; when scrolled, the browser's scroll
anchoring hid it).

## Rule

A notice never changes the position of anything on the page, and never receives a tap that began
before it was there.

## Connection status: in the title row

Offline, can't reach Vektor, and syncing (after 2 s) are one status, so all three are here.

- `ScreenHeader` always has a slot between the title and the metadata. The slot takes the space
  that is left over and gives nothing back, so what is in it can't move or wrap the title or the
  metadata. Where little is left, the count is hidden first, then the word; the icon always fits.
- Label style in Ink: icon, short word, and the number of waiting changes ("Offline · 3").
- It is a button (44 px target, without taking 44 px in the layout). It opens the existing dialog
  with the full sentences. When the connection returns, the dialog closes.
- The state is worked out once, in the shell (`ConnectionStatus.tsx`), so switching screens doesn't
  restart the 2 seconds. A visually hidden polite live region in the shell says the full sentence,
  because a live region that is new in each header isn't announced reliably.

## The other notices: a bar at the bottom

Storage, refused changes, new version, install hint: what needs an action or a warning.

- Fixed, directly above the tab bar; on desktop at the bottom, right of the rail. Raised Plum with
  a top hairline per notice; no shadow, no animation. At most half the screen, then it scrolls.
- A newer notice goes on top of the ones already there, so those stay where they are.
- Each notice ignores taps for its first 500 ms: a tap in progress goes to the page.
- The page ends with as much extra space as the bar is high (measured), so its last part can be
  scrolled clear of it, and keyboard focus is scrolled clear of the tab bar and the bar.

## Found while building: the status came and went

Measured with the PC off and a change waiting: the notice went away for a second every 15 seconds,
because a check in progress counted as connected; with a PC that gives no answer it said "Syncing"
for as long as that lasted, because each retry restarted the check. So:

- The status follows the last check that finished.
- A failed sync doesn't restart a check in flight; a sync that came through does.
- A check gets 8 seconds (with the one retry: 17 seconds until "Unreachable").

## Not changed

When the other notices show and what they say; sync itself.
