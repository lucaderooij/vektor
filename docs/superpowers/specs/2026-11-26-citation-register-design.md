# Citation register and yearly check (design)

Date: 2026-11-26. Source: the owner's rule in CLAUDE.md (decided 2026-11-26) and the plan they
approved the same day. Calls marked _builder's call_ are the builder's. Not visible in the app, so it
skips "Vektor test" (CLAUDE.md, change flow).

## Intent

The app may only show knowledge from reputable sources with a citation (owner's rule). Science moves:
a source can be retracted, corrected, improved on or disproven. Every cited source is checked once a
year, and nothing can be shown without being on the list that is checked.

## Goals

1. **A register** of every source the app shows: what it supports, where, its full reference and DOI,
   when it was last checked and what that check found.
2. **A test** (in `npm test`, so in Validate) that fails when a source shown in the app (English or
   Dutch) isn't in the register, when a register entry is shown nowhere, or when an entry's last
   check is over 13 months old.
3. **A yearly reminder:** a local scheduled task on the owner's PC that starts the review on
   26 November.
4. **A written procedure** for the review, and a script that asks Crossref about retractions and
   corrections.
5. **The first check** of today's four sources, done in this step, so the register starts true.

## Non-goals

- Checking sources automatically in CI: CI must not depend on an outside service, and the verdict
  needs reading, not a script.
- Changing what the app shows: a review that finds a better or disproving source proposes the change,
  which waits for the owner's approval.

## Anti-goals

- A check date written without the check having been done.
- Sending anything about the owner or the app to Crossref: only DOIs, with a generic User-Agent (no
  e-mail; CLAUDE.md privacy rule).

## Approaches considered (_builder's call_; the owner approved the plan)

| | Approach | Trade-off | |
|---|---|---|---|
| A | Register as a typed module (`src/shared/citations.ts`), checked by a Vitest test against the i18n files | Typed, one place, the test imports it directly; not shipped to the client unless imported | **Chosen** |
| B | Register as Markdown parsed by the test | Easier to read, but parsing is fragile and untyped | Rejected |

## Design

### The register (`src/shared/citations.ts`)

One entry per source:

```ts
{
  id: 'brzycki-1993',
  cite: { en: 'Brzycki (1993)', nl: 'Brzycki (1993)' },      // how the app's strings start it
  reference: 'Brzycki M. Strength testing — predicting a one-rep max from reps-to-fatigue. JOPERD 64(1):88–90, 1993.',
  doi: '10.1080/07303084.1993.10606684',                     // null only with a reason
  supports: 'The estimated 1RM formula.',
  usedIn: ['Personal records', 'Charts'],
  checks: [{ on: '2026-11-26', verdict: 'valid', note: '…' }], // newest last
}
```

Today's sources: Brzycki 1993, Reynolds et al. 2006, McBride et al. 2009, Zourdos et al. 2016. The
builder looks up each DOI in Crossref; a DOI that can't be confirmed is recorded as such, not
guessed.

### The test (`src/shared/citations.test.ts`)

- Every i18n string whose key ends in `Source` or is `source` (en.json and nl.json) is split on `;`;
  each part must start with an entry's `cite` in that language.
- Every entry must be cited by at least one such string in each language.
- Every entry's newest check must be at most 13 months before today. This is meant to fail on its own
  once a check is overdue: the review is then due, and the rule against weakening checks applies.
- DOIs, where present, are well-formed (`10.` prefix).

### The procedure (`docs/citations-review.md`)

Per source:

1. **Retractions and corrections:** `node scripts/check-citations.ts` asks Crossref's public API for
   every DOI in the register and lists any update notice it has (retraction, correction, expression of
   concern; Crossref holds the Retraction Watch database). Network only during the review.
2. **Newer evidence:** search PubMed and Google Scholar for systematic reviews, meta-analyses and
   position stands (NSCA, ACSM) on the claim, published since the source.
3. **Citing papers:** newer papers that cite the source, for any that contradict or improve on it.
4. **Verdict:** valid, improved on (with the better source) or disproven, with a short note and links.

Afterwards: a report to the owner (per source: verdict, why, links). Valid: only a new entry in
`checks` (a document-only change: merged, not deployed). Improved on or disproven: a proposal for the
app, through the normal change flow, waiting for the owner's approval.

### The reminder

A local scheduled task (the desktop app's scheduled tasks), yearly on 26 November at 09:00, whose
prompt starts the review by `docs/citations-review.md`. The owner approved creating it (2026-11-26).
Sources added during the year are checked when they are added, so they get their first `checks` entry
then.

### The first check (this step)

All four sources go through the procedure now; their `checks` entries record what was found. The
report goes to the owner with this step's change log.

## Constraints

No new dependency (the script uses Node's `fetch`). The script isn't run in CI. English and Dutch cites
both covered.

## Left to the builder

Exact field names; the report's layout; how the test reads the i18n files.
