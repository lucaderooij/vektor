# Step 3 — Design foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The chosen visual world (Night: minimal, high-end, purple and orange) as design tokens, an
app shell with Workouts and Exercises navigation, the base components, i18n wiring and the app
icon, verified on iPhone, Android and desktop with axe.

**Architecture:** Tokens live once, as CSS custom properties in a Tailwind 4 `@theme` block
(`src/client/styles/tokens.css`); a unit test reads that file and checks every text/background
pair against WCAG AA. Components live in `src/client/components/`; the number stepper's maths is a
pure module with unit tests. Routes: `/` redirects to `/workouts`; `/workouts`, `/exercises` and a
`/design` component reference (not in the navigation) render inside the shell. DESIGN.md is
written at the end from the built result (Impeccable documenter).

**Tech Stack:** Tailwind CSS 4 · @fontsource-variable/geist (self-hosted) · lucide-react (icons,
bundled) · native `<dialog>` · TanStack Router · react-i18next · Playwright + axe.

**Spec:** [docs/superpowers/specs/2026-11-22-vektor-design.md](../specs/2026-11-22-vektor-design.md)
(sections 9, 10); [PRODUCT.md](../../../PRODUCT.md); surface brief
`.impeccable/surfaces/src-client-routes-root-tsx.md` (direction contract).

## Global Constraints

- Night palette only in v1 (dark mode is the only mode; light comes with settings later).
- Touch targets ≥ 44 px; inputs ≥ 16 px; `inputmode="decimal"` for kg and RIR, `"numeric"` for
  reps; safe-area insets; `100dvh`.
- All text ≥ 4.5:1 against its background (large text ≥ 3:1), checked by a unit test.
- Radii 4–6 px only; hairlines, no shadows-as-cards, no one-sided coloured bars.
- Every user-facing string through i18n; no runtime CDN (fonts and icons bundled).
- Steppers: weight ±2.5 kg (0–999.75, 2 decimals), reps ±1 (0–999), RIR ±0.5 (0–9, shown as
  RIR; stored later as RPE = 10 − RIR).

## Review Focus

1. Typing `82,5` (iOS NL keyboard comma) into the weight stepper must give 82.5, not NaN.
2. Stepping below the minimum or above the maximum clamps, and floating-point noise
   (`0.1 + 0.2`) never shows (`82.50000001`).
3. An empty or invalid typed value restores the last valid value on blur.
4. The tab bar never covers content and respects the iPhone home indicator.
5. The dialog traps focus, closes on Escape, and returns focus to its trigger.

Tests for 1–3 live in Task 2; 4 and 5 are checked in the e2e/axe pass (Task 4).

---

### Task 1: Tokens, fonts and contrast test

**Files:** Create `src/client/styles/tokens.css`, `src/client/styles/tokens.test.ts`,
`src/shared/contrast.ts`, `src/shared/contrast.test.ts`; modify `src/client/styles/app.css`.

- [ ] Failing tests: `contrastRatio('#000000', '#FFFFFF')` is 21; `contrastRatio('#777777',
  '#FFFFFF')` ≈ 4.48; every pair listed in `tokens.test.ts` (ink, mute, faint, violet, on-orange
  over ground, raised, chip and orange) is ≥ 4.5.
- [ ] Implement WCAG relative luminance in `contrast.ts`; tokens in `@theme`; Geist imported; base
  styles for selection, caret, focus ring, scrollbar and tabular numerals.

### Task 2: Number stepper logic

**Files:** Create `src/client/components/stepper-math.ts` and its test.

**Interfaces:** `stepValue(value: number, direction: 1 | -1, options: StepOptions): number`;
`parseTypedNumber(text: string, options: StepOptions): number | null`;
`formatNumber(value: number, options: StepOptions): string`;
`StepOptions = { step: number; min: number; max: number; decimals: number }`.

- [ ] Failing tests for the Review Focus items 1–3, rounding to `decimals`, clamping, and
  formatting without trailing zeros (`82.5`, `80`, `61.25`).
- [ ] Implement.

### Task 3: Shell, routes and components

**Files:** Create `src/client/components/{Button,NumberStepper,ListRow,Dialog,Icon}.tsx`,
`src/client/shell/AppShell.tsx`, routes `workouts.tsx`, `exercises.tsx`, `design.tsx`; modify
`__root.tsx`, `index.tsx` (redirect), `en.json`; remove the placeholder health query.

- [ ] Shell: bottom tab bar below 768 px, left rail from 768 px; active tab marked with a violet
  hairline and `aria-current="page"`; screen title per route.
- [ ] Workouts and Exercises show their v1 empty states (content arrives in steps 5–7).
- [ ] `/design` shows every component and state.

### Task 4: Icon, e2e and finish

**Files:** Create `public/icon.svg`, `public/apple-touch-icon.png`, `public/icon-192.png`,
`public/icon-512.png`, `public/icon-maskable-512.png` (rendered from the SVG); modify
`index.html`, `e2e/*`.

- [ ] E2E on iphone, android, desktop: `/` lands on Workouts; tabs navigate and set
  `aria-current`; the rail shows on desktop and the tab bar on phones; the tab bar sits above
  the safe area; the dialog opens, traps focus, closes on Escape; the stepper accepts `82,5`;
  axe (WCAG 2.2 AA) passes on every route.
- [ ] Impeccable detector, finish review, DESIGN.md via the documenter; validate, PR, merge.
