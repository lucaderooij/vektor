# Citation register Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every source the app shows is in one register with its last check, a test keeps the register
complete and the checks under 13 months old, and a yearly review is scheduled and documented.

**Architecture:** A typed module `src/shared/citations.ts` holds the register. A Vitest test reads the
i18n files' source strings and checks them against it, and checks the dates. A Node script asks
Crossref about retractions and corrections, run only during a review. A local scheduled task starts the
review every 26 November.

**Tech Stack:** TypeScript 6, Vitest, Node 24 (`fetch`, type stripping), Crossref REST API.

**Spec:** `docs/superpowers/specs/2026-11-26-citation-register-design.md`

## Global Constraints

- No new dependency. The script isn't run in CI or by `npm test`.
- Only DOIs go to Crossref, with the User-Agent `vektor-citation-check` (no e-mail).
- A check date is written only for a check that was done.
- Branch `future-11-citation-register`; not visible in the app, so no "Vektor test".

## Review Focus

- A Dutch string that cites a source differently from English (`Reynolds e.a.` vs `Reynolds et al.`):
  the test matches each language's own `cite`, so both must be in the entry.
- A string with two sources (`oneRepMaxSource`): each `;`-separated part matches an entry.
- The overdue rule at its edge: checked 2025-10-26, today 2026-11-26 is 13 months, not overdue;
  2025-10-25 is overdue.
- A source in a future string that isn't keyed `…Source`/`source`: the test only sees those keys, so
  the rule is written in the register's comment for later features.
- Crossref unreachable or a DOI unknown (404): the script reports it per DOI and exits non-zero,
  never "no notices".

---

### Task 1: The first check (research)

- [ ] **Step 1:** For each of the four sources, follow the procedure: Crossref notices (the requests of Task 3's
  script, made by hand), newer systematic reviews and meta-analyses,
  position stands, citing papers that contradict or improve on it.
- [ ] **Step 2:** Write a verdict and a short note with links per source; these become the `checks`
  entries (`on: '2026-11-26'`).
- [ ] **Step 3:** Write the report for the change log: per source the verdict, why and links. A source
  found improved on or disproven is reported with a proposal, and the app is not changed.

### Task 2: The register and its test

**Files:**
- Create: `src/shared/citations.ts`, `src/shared/citations.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type Verdict = 'valid' | 'improved' | 'disproven';
  export interface Check { on: string /* YYYY-MM-DD */; verdict: Verdict; note: string }
  export interface Citation {
    id: string;
    cite: { en: string; nl: string };
    reference: string;
    doi: string | null;
    doiNote?: string;          // required when doi is null
    supports: string;
    usedIn: string[];
    checks: Check[];           // oldest first; at least one
  }
  export const CITATIONS: Citation[];
  export const MAX_MONTHS_SINCE_CHECK = 13;
  export function isOverdue(citation: Citation, today: string): boolean;
  ```

- [ ] **Step 1: Look up the four DOIs** in Crossref (`https://api.crossref.org/works?query.bibliographic=…`)
  for Brzycki 1993, Reynolds et al. 2006, McBride et al. 2009, Zourdos et al. 2016, and confirm each by
  title, journal, volume and pages against the app's strings. A DOI that can't be confirmed is `null`
  with a `doiNote`.
- [ ] **Step 2: Write the failing tests** in `citations.test.ts`:
  - `isOverdue` with `checks: [{ on: '2025-10-26', … }]` is `false` on `'2026-11-26'`; with
    `'2025-10-25'` it is `true`; it uses the newest check.
  - every `…Source`/`source` leaf of `en.json` and `nl.json`, split on `/;\s*/`, has each part start
    with some entry's `cite.en` / `cite.nl`;
  - every entry is cited by at least one such leaf in each language;
  - no entry is overdue on today's date (`new Date()` as `YYYY-MM-DD` in UTC);
  - every `doi` starts with `10.`, every null `doi` has a `doiNote`, ids are unique, `checks` is
    non-empty.
- [ ] **Step 3: Run** `npx vitest run src/shared/citations.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 4: Implement** `citations.ts` with the four entries and Task 1's checks. `cite.nl` for
  Reynolds is `Reynolds e.a. (2006)`; the others as in `nl.json`. Its comment says that a shown source
  goes in a leaf keyed `…Source` or `source`, and in the register.
- [ ] **Step 5: Run** the test. Expected: PASS. Then `npm run lint` and `npm run typecheck`: clean.
- [ ] **Step 6: Commit** `Add the citation register and its test`.

### Task 3: The Crossref script and the review procedure

**Files:**
- Create: `scripts/check-citations.ts`, `docs/citations-review.md`
- Modify: `tsconfig.tools.json` (include `scripts/*.ts`)

**Interfaces:**
- Consumes: `CITATIONS` from Task 2.
- Produces: `node scripts/check-citations.ts` prints one line per DOI: `ok`, or each update notice
  (type, date, DOI of the notice), or `unreachable`/`unknown`; exit 1 when any notice, unknown or
  unreachable.

- [ ] **Step 1: Implement the script.** Per DOI, `GET https://api.crossref.org/works/{doi}` and read
  `message['updated-by']` (and `relation` entries of retraction/correction types) for notices; then
  `GET https://api.crossref.org/works?filter=updates:{doi}` for notices that point at it. Header
  `User-Agent: vektor-citation-check`. Null DOIs are listed as `no DOI: <doiNote>`.
- [ ] **Step 2: Run it** once against the real API. Expected: four lines, `ok` unless a notice exists;
  record what it printed for the report.
- [ ] **Step 3: Write `docs/citations-review.md`:** when (26 November, and when a source is added), the
  four steps of the spec (script; PubMed and Google Scholar for reviews, meta-analyses and NSCA/ACSM
  position stands; citing papers; verdict), how a check is recorded in `checks`, the report's contents,
  and that a change to what the app shows waits for the owner's approval.
- [ ] **Step 4:** `npm run lint`, `npm run typecheck`, `npm run format:check`: clean. Commit
  `Add the Crossref check and the yearly review procedure`.

### Task 4: The reminder, the records and the pull request

- [ ] **Step 1:** Create the local scheduled task (desktop app scheduled tasks), yearly at 09:00 on
  26 November, prompt: "Run the yearly citation review of the Vektor project at C:\Claude
  Projects\Vektor, following docs/citations-review.md, and report to the owner." List it afterwards to
  confirm it exists.
- [ ] **Step 2:** PLAN.md: tick the citation register step; CHANGELOG.md: its change log with the
  report. `bash ci/validate.sh` locally.
- [ ] **Step 3:** Self-review the diff, push, `gh workflow run validate.yml --ref
  future-11-citation-register`, open the pull request with the change log and the run's result, and
  squash-merge when it passes. The app's build is the same (the register isn't imported by the app), so
  it is merged and not deployed, as a change of only documents (CLAUDE.md).
