---
version: 1
slug: "src-client-routes-root-tsx"
primary_target: "src/client/routes/__root.tsx"
related_targets: ["src/client/routes/index.tsx"]
---

# App shell and workout screen

Scope: the Vektor app shell (navigation, screen frame) and the active-workout screen it is built
around. Visitor mode: Operate. Audience: the owner, alone in the gym, one hand, glancing between
sets (see PRODUCT.md). Constraints: WCAG 2.2 AA, 44 px targets, 16 px inputs, iOS safe areas,
self-hosted fonts only, every string through i18n.

Memorable moment: the one orange "Now" cell. Unresolved: none for the shell; Workouts and
Exercises screens get their content in steps 5 to 7.

## Direction contract

THESIS: The workout is a quiet, precise catalogue of the session: lettered exercises, numbered
set cells, and exactly one orange "Now". It refuses the category default of stacked rounded
white cards with a blue button.

OWN-WORLD: Near-black ground with a violet cast; the open exercise on a faint violet tint inside a
violet hairline border; hairline rules everywhere instead of cards; radii 4 to 6 px only; Geist, with
large light tabular figures and small tracked uppercase labels; violet letter chips and stepper
signs; orange reserved for Now, the primary action, progress and the done tick. No hand-drawn
or sketched marks.

STORY: Between sets the owner sees which exercise is open and which set is Now, adjusts kg,
reps and RIR with big steppers or by typing, logs the set, and sees progress move; finished
exercises collapse with a tick; tapping another exercise opens it.

FIRST VIEWPORT: Phone: screen title left with small meta right, content in hairline rows, a
full-width bottom tab bar (Workouts, Exercises) with a violet hairline on the active tab, safe
areas respected. Desktop: the same tabs as a left side rail, content in a centred column. On the
workout screen: segmented progress (routines), stacked rows, the open exercise with set cells,
steppers and the orange Log set button.

FORM: The owner adopted the declined challenger pop-culture-shelf-doujin-event-catalog from
re-roll 2 with their own steer (luxurious, purple and orange), then refined it to minimal,
modern, high-end, Night. seed:ec918d5c0a71e2c5.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
