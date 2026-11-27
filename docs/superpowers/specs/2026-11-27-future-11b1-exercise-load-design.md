# Future 11b-1 — Exercise load: bodyweight and the share (design)

The first half of Future 11b (the owner, 2026-11-27: 11b in two steps, each with its own check in
"Vektor test"). 11b-2 is the charts. What 11b does was approved on 2026-11-26 (PLAN.md, item 11b); this
document settles how its load part is built.

## Intent

The owner wants charts that tell whether the lifts are still going up, also for exercises done with
bodyweight. A pull-up with 10 kg added, or a push-up, moves far more than its added weight; without the
body's share the estimated 1RM and relative strength of those exercises would be wrong or missing. This
step lets the user say how much of their bodyweight an exercise moves, and makes the records use it, so
the charts of 11b-2 can build on it.

## Why the share is the user's, not the exercise's

The knowledge base (item 12) will make exercises shared knowledge, the same for every user and not
editable (the owner, 2026-11-27). A share measured with a bathroom scale is about the user's own body.
So there are two values:

- **The study's value** belongs to the exercise. Until the knowledge base exists it is offered in the
  share dialog from a cited table; later the knowledge base gives it, read-only.
- **The user's share** belongs to the user: saved per user and exercise, apart from the exercise, the
  way favourites are. It is always editable. When the knowledge base arrives no share is lost.

## What is decided

- **Load per exercise:** Weights (the default) or Bodyweight with a share of 1–100 %. Load = share ×
  bodyweight + added weight. Pull-ups, chin-ups and dips are Bodyweight at 100 % (or what is measured).
- **Which bodyweight:** the weigh-in closest to the workout's day, at most 30 days before or after it
  (the owner, 2026-11-26, option B). Without one, that workout's sets of the exercise give no 1RM; a
  weigh-in added on a past date fills it. The 30 days rest on the recommended rates of change, 0.5–1 %
  of bodyweight a week when losing (Helms et al. 2014) and 0.25–0.5 % when gaining (Iraki et al. 2019),
  so at most about 2–4 % off; behind an i.
- **Where it is edited (the owner, 2026-11-27): in two places, one stored value.**
  - **Body profile** in Settings gets a row "Bodyweight exercises" (with how many) that opens a page
    listing every exercise marked Bodyweight, each with its share and where it came from ("Push-up ·
    61 % · measured"). Each opens the share dialog; an add button at the bottom (like the Weight page)
    picks an exercise and opens the dialog.
  - **The exercise's edit dialog** (Exercises) shows its load ("Weights", or "Bodyweight · 61 % ·
    measured") and opens the same share dialog, where it can also be set back to Weights.
  - Both open the same dialog on the same saved value, so the two places never differ.
- **The share dialog** offers, for the exercise:
  1. **The study's value:** the user picks the matching row of the cited table (push-ups, Ebben et al.
     2011: regular 64 %, feet raised 30 cm 70 %, 60 cm 74 %, hands raised 30 cm 55 %, knees 49 %;
     pull-ups and chin-ups 100 %, Sánchez-Moreno et al. 2017). Dips get no starting value.
  2. **Calculated:** when a regular push-up's share is measured, a variant's share is that × variant ÷
     regular (Ebben et al. 2011's values); an estimate of ours on a cited table, and said so behind
     the i.
  3. **Measured:** hands (or the moving part) on a bathroom scale in the start position; the reading ÷
     the latest weigh-in. The most accurate, and said so. Needs a weigh-in.
  4. **Typed:** any whole percentage 1–100.
  The dialog says that one share applies to all the exercise's workouts (a change isn't dated), and that
  a variant (knees) is its own exercise.
- **What uses the load:** the records' estimated 1RM (and in 11b-2 the charts' estimated 1RM, heaviest
  weight and relative strength). Sets over 10 reps give no 1RM (Reynolds et al. 2006), as now. The
  records' heaviest set, the bodyweight-reps record, volume and badges stay on the added weight.
- **Sources:** Ebben et al. 2011, Sánchez-Moreno et al. 2017, Helms et al. 2014 and Iraki et al. 2019 are
  each checked against the full paper and in Crossref, and registered in the citation register, before
  they are shown. A figure that can't be confirmed in the full paper is not offered.
- **Offline:** the share is saved with the server unreachable and syncs later through the outbox, like
  body entries; creates are idempotent; a change to a share whose exercise was deleted on another device
  is reported, not re-created. Deleting an exercise deletes its share.
- **Units, English and Dutch; axe in both themes; the screens fit 320 px**, as every step.

## Approaches

- **A field on the exercise:** simplest now, but the knowledge base makes exercises read-only and the
  same for everyone, so a user's measured share would have nowhere to live. Rejected.
- **Only in Settings:** one place, but the owner wants the share visible and editable at the exercise
  too. Rejected.
- **A per-user table, edited from the body profile and from the exercise (chosen):** a row per user and
  exercise with the load, the share and its origin (study row, calculated, measured or typed). It
  survives the knowledge base and keeps one value behind both screens.

## My calls (for the owner to check)

- Today's exercises are named by the user and the app doesn't know which is a push-up, so the user picks
  the study's row themselves. With the knowledge base the row comes from the exercise.
- "Calculated" needs a share measured for an exercise the user linked to the regular push-up row.
- The share is a whole percentage.
- The exercise marked Bodyweight shows the share's origin, so a guessed value is never mistaken for a
  measured one.

## Not in this step

The charts, their measures, periods and saved charts (11b-2). There the effort measure is RIR by default
(the owner, 2026-11-27: RIR is the primary effort measure), RPE only when chosen in Settings, and its
axis says that lower is harder.

## Left to the builder

The table's columns and API, the sync op, the exact screens within DESIGN.md, and the tests.
