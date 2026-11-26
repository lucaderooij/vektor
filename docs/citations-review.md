# The yearly citation review

Every source the app shows is checked once a year (the owner's rule, 2026-11-26): is it still valid, has
a newer study improved on it, or has it been disproven? The sources are in the register,
`src/shared/citations.ts`. `src/shared/citations.test.ts` fails when a shown source isn't in it, or when
a source's newest check is more than 13 months old.

## When

- Every year on **26 November**. A local scheduled task (the desktop app's scheduled tasks) starts it.
- When a feature adds a source: it is checked as it is added, and gets its first check then.

## Per source

1. **Retractions and corrections.** Run `node scripts/check-citations.ts`. It asks Crossref's public API
   about every DOI in the register and lists any notice (retraction, correction, expression of concern;
   Crossref holds the Retraction Watch database). Only DOIs are sent. `ok` means no notice; anything else
   is read and judged.
2. **Newer evidence.** Search PubMed and Google Scholar for systematic reviews, meta-analyses and
   position stands (NSCA, ACSM) on the claim the source supports (its `supports`), published since the
   source or since its last check.
3. **Citing papers.** Look at newer papers that cite the source (Google Scholar "Cited by", Crossref's
   count) for any that contradict it or improve on it.
4. **Verdict.** One of:
   - **valid:** the claim, as the app states it, still stands;
   - **improved:** a better source supports it, or a better method exists (name it);
   - **disproven:** the claim no longer stands.

   Judge the claim as the app states it (the strings in `en.json` and `nl.json`), not the paper as a
   whole.

## Recording it

Add a check to the source's `checks` in `src/shared/citations.ts`: `on` (the day the check was done),
`verdict` and a short `note` with what was found and where. Never write a date for a check that wasn't
done.

## Afterwards

- A **report to the owner**: per source the verdict, why, and links to what was found.
- **All valid:** only the register changes. That is merged but not deployed (the app is the same).
- **Improved or disproven:** propose the change to the app (a new source, formula or text) in the
  report. It goes through the normal change flow (CLAUDE.md), "Vektor test" included when it's visible,
  and waits for the owner's approval before anything the app shows changes.
