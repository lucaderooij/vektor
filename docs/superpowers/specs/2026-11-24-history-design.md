# Home and History, without the Workouts tab (design)

Date: 2026-11-24. The owner asked for it after the totals (Future 8), got this plan, asked about it,
and approved it with two changes. Marked _owner_ is what the owner asked or decided; the rest was
shown to the owner as the builder's call.

## Intent

Six tabs are one too many: their Dutch labels don't fit a small phone. Home already starts and resumes
a workout, so Workouts is only a list. Home keeps today; a History page answers "when did I do that?".

## Goals

1. **Navigation** (_owner_): Home, Routines, Exercises, Progress, Settings. Labels are 12 px again.
2. **Home** shows only today's workouts (_owner_), newest first, at most three (_owner_), under the
   planned sessions still to do; under them a subtle "All history" (_owner_), always.
3. **History** (`/history`, not in the navigation) sorts and filters all workouts (_owner_).
4. Works offline, with changes not synced yet; English and Dutch; kg or lb.

## Non-goals

- Saving a sort or filter; searching in text; statistics of what was found.
- Details of every workout on the device: the saved copy is rewritten after changes, up to once a
  second.

## Anti-goals

- A result that silently leaves workouts out.
- A workout that can't be reached any more.

## Approaches considered

| Where sorting and filtering happens | Trade-off | |
|---|---|---|
| On the device, over the short row per workout the totals use, with its routine, exercises and counts | Offline, with unsynced changes, over every workout; about 90 kB a year | **Chosen** |
| On the server, in pages | Smaller answers, but not offline, and unsynced changes have no place in a page | Rejected |
| Over the pages loaded so far | Little work, wrong results | Rejected |

| Where the sort and filter are kept | Trade-off | |
|---|---|---|
| In the page's address | Kept when a workout is opened and left, also after a reload; gone when History is opened again | **Chosen** |
| As a setting | A filter set weeks ago hides workouts | Rejected |

## Behaviour

**Rows.** `GET /api/workouts/rows` replaces `/totals` (never deployed): per completed workout what
History and the totals need. Query key `['workouts', 'rows']`. The 30 newest workouts' details are kept
on the device (_owner_; was 20). Before the server's rows are there, History shows the workouts finished
here; the totals stay unknown.

**Sort:** newest (default), oldest, longest, most volume. Equal ones: newest first. Longest and most
volume show that figure in the row.

**Filter,** combined: period (all time, year, month, last 30 days, date range, as on Totals; each
workout on its own date), routine, exercise (with at least one set). A routine is its id while it
exists, under its name of now; one that is gone is the name it had, "(deleted)". Free-form is neither.
A range that isn't valid finds nothing and says why. A value in the address that means nothing is
ignored; a routine or exercise no workout has finds nothing and can be cleared.

**List.** The count ("12 of 152 workouts", or "152 workouts"), then 30 rows; "Show more" adds the next
30 in place (_owner_ asked) and goes when all are shown. Coming back from a workout the same number is
shown at the same place. Another sort or filter starts at 30.

**Back.** A workout's back link, and deleting it, lead to where it was opened: Home or History, with its
sort, filter and place; opened by its address, to History. The router restores the scroll position of
the page one goes back to; that holds for every page.

**Workouts' leftovers.** Finishing or discarding leads to Home. `/workouts` is gone, without a redirect
(_owner_); `/workouts/<id>` stays. "Start from a routine" is Home's Start workout, or the routine
itself. The server's paged list stays for this release, for an app not yet updated, and goes in the
next.

**Not found, empty, failed.** Nothing completed: one sentence and no controls. Nothing matches: "No
workouts match." with Clear above it. Not loaded: the sentence History had.

No migration, no new dependency.

## Changes after the owner's check (2026-11-25)

The check passed; the owner asked for four changes.

1. **At most three sessions on Home** counts the planned ones too. Those still to do come first; today's
   latest workouts fill what is left. A fourth planned one is in Start workout's choices.
2. **Start workout** (or Resume) is always at the bottom of Home, above the navigation bar: fixed there,
   with notices above it, so that neither scrolling nor a notice moves it.
3. **Show more** is as wide as the list's text, 24 px under it and 40 px above the end of the page.
4. **Explanations** (volume on Home, Progress and Totals; RIR and RPE in Settings) are behind a small i
   beside what they explain, and so is every later one. A dialog, as the connection status has: one way
   to explain, with room for the source on a small phone. On Progress the totals are still one link;
   the i lies over it, because a button can't be inside a link.
