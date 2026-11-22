---
name: Vektor
description: A quiet, precise catalogue of the training session, in Night violet and orange.
colors:
  ground: "#0d0a12"
  raised: "#1a1326"
  line: "#352c40"
  control: "#6b6378"
  ink: "#f3f0f7"
  mute: "#a39baf"
  faint: "#8e869b"
  violet: "#a78bfa"
  violet-soft: "#2b1f45"
  orange: "#ff6b1a"
  orange-soft: "#2a160f"
  on-orange: "#0d0a12"
  danger: "#ff7b7b"
typography:
  display:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "36px"
    fontWeight: 300
    lineHeight: 1.15
    letterSpacing: "-0.04em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  title:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    letterSpacing: "-0.01em"
    fontFeature: "tnum"
  row-title:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    fontFeature: "tnum"
  body:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    fontFeature: "tnum"
  meta:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    fontFeature: "tnum"
  label:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: "16px"
    letterSpacing: "0.08em"
    fontFeature: "tnum"
  wordmark:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    letterSpacing: "0.32em"
rounded:
  sm: "4px"
  md: "6px"
spacing:
  gutter: "20px"
  row-gap: "14px"
  stack-sm: "8px"
  stack-md: "12px"
  section-top: "16px"
  section-bottom: "32px"
  rail: "224px"
  column: "672px"
components:
  button-primary:
    backgroundColor: "{colors.orange}"
    textColor: "{colors.on-orange}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.raised}"
  button-secondary-active:
    backgroundColor: "{colors.line}"
  button-ghost:
    textColor: "{colors.violet}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "48px"
  button-ghost-hover:
    backgroundColor: "{colors.raised}"
  button-danger:
    textColor: "{colors.danger}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "48px"
  code-chip:
    backgroundColor: "{colors.violet-soft}"
    textColor: "{colors.violet}"
    rounded: "{rounded.sm}"
    size: "24px"
  done-tick:
    backgroundColor: "{colors.orange}"
    textColor: "{colors.on-orange}"
    size: "22px"
  list-row:
    textColor: "{colors.ink}"
    typography: "{typography.row-title}"
    padding: "0 20px"
    height: "58px"
  list-row-hover:
    backgroundColor: "{colors.raised}"
  number-stepper:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.display}"
    rounded: "{rounded.md}"
  stepper-sign:
    textColor: "{colors.violet}"
    height: "44px"
  dialog:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    width: "min(100vw - 32px, 400px)"
  tab-bar-item:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.mute}"
    height: "56px"
  tab-bar-item-active:
    textColor: "{colors.ink}"
  rail-item-active:
    backgroundColor: "{colors.violet-soft}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "44px"
---

# Design System: Vektor

## Overview

**Creative North Star: "The Night Catalogue"**

Vektor borrows the structure of a doujin event circle catalogue (lettered entries, numbered cells, one item ringed as the one that matters now) and renders it as a minimal, modern, high-end night object. The ground is near-black with a violet cast; structure comes from hairline rules, not cards; type is Geist with large light tabular figures and small tracked uppercase labels. Two accents carry all meaning: violet names things and marks what you can touch, orange marks the single thing that is happening now.

The density is that of a well-set index: rows of fixed height on a 20 px gutter, quiet until something is Now. The whole surface is tuned for one-handed glances between sets on an iPhone in a gym, so every target is at least 44 px and every figure is legible at arm's length. Luxury here means restraint: few colours, precise marks, generous space, nothing decorative.

Night is the only theme in version 1 (a light/dark setting comes later). The world explicitly rejects the category default of stacked rounded white cards with a blue button, and any hand-drawn or sketched mark: the catalogue lends only its structure, never its pen.

**Key Characteristics:**
- Near-black violet ground, flat, with hairline rules instead of cards.
- Violet for identity (letter chips), control signs and active navigation.
- Orange only for Now, the one primary action, progress and the done tick.
- Geist throughout; tabular figures everywhere; big light numerals, small tracked uppercase labels.
- Radii of 4 to 6 px only.
- Self-hosted fonts and bundled icons; every string through i18n.

## Colors

A dark, violet-cast neutral field with two disciplined accents: a soft lavender violet and a hot signal orange.

### Primary
- **Signal Orange** (orange): the Now colour. The primary action (one per screen, e.g. Log set), the current set, progress fill and the done tick. Text on it is Night Ink-Black (on-orange).
- **Ember Tint** (orange-soft): a dark orange-tinted surface for the Now cell's ground. Defined in the token source but not yet used by any shipped component; reserved for the workout screen.

### Secondary
- **Catalogue Violet** (violet): identity and control. Letter chips, stepper minus and plus signs, ghost buttons, active-tab hairline and icon, focus ring.
- **Violet Dusk** (violet-soft): chip ground, text selection, and the active rail item's tint (at 40 %).

### Neutral
- **Night Ground** (ground): the page, the tab bar, the rail, stepper wells.
- **Raised Plum** (raised): dialogs and hover/pressed surfaces. Never a card behind content at rest.
- **Hairline** (line): every rule and divider; also the pressed state of quiet buttons.
- **Control Edge** (control): the border of secondary buttons; 3:1 against the ground (WCAG 1.4.11).
- **Night Ink** (ink): primary text.
- **Mist** (mute): secondary text, subtitles, labels, inactive navigation.
- **Ash** (faint): the quietest legible text; disabled stepper signs at 50 %.
- **Night Ink-Black** (on-orange): text and the tick on orange.

### Destructive
- **Alarm Rose** (danger): destructive actions (delete), as text and a 70 % border; hover tints at 10 %, pressed at 15 %. Also the colour of inline validation and refusal messages (13 px text) and of an invalid field's border.

### Named Rules
**The One Now Rule.** Orange appears only for Now, the single primary action on a screen, progress and the done tick. If two unrelated things are orange, one of them is wrong.

**The Violet Hand Rule.** Violet names things and marks what you can operate: letter chips, control signs, active navigation, focus. It is never used for status or emphasis of prose.

**The Danger Is Rare Rule.** Alarm Rose appears only where something is destroyed or refused: actions that destroy data (which always confirm in a dialog), inline validation and refusal messages, and the border of an invalid field. Never for emphasis or decoration.

**The Tested Pair Rule.** Every text/background pair meets WCAG AA 4.5:1, enforced by `src/client/styles/tokens.test.ts`; hairlines keep at least 1.4:1 and control borders 3:1 against the ground. A new pair is added to that test before it ships.

## Typography

**Display Font:** Geist Variable (with ui-sans-serif, system-ui, sans-serif), self-hosted via @fontsource-variable.
**Body Font:** the same.

**Character:** one precise grotesque at several weights. Heavy-ish headings with tight tracking, light oversized numerals, and a small tracked uppercase label do all the hierarchy work; tabular figures are on globally so numbers line up in columns.

### Hierarchy
- **Display** (300, 36px, 1.15, -0.04em): the numbers you log: stepper values for kg, reps and RIR.
- **Headline** (600, 22px, -0.02em): the screen title (the page's h1).
- **Title** (600, 18px, -0.01em): dialog titles. Row titles are 500 at 16px; empty-state headings 500 at 16px.
- **Body** (400, 15px): descriptions and empty-state copy in Mist, capped near 42ch.
- **Meta** (400, 13px): row subtitles in Mist (sets, top set, planned).
- **Label** (500, 11px/16px, 0.08em, uppercase, Mist): units above stepper values, header metadata, section labels on the component reference.
- **Wordmark** (600, 13px, 0.32em, uppercase, Ink): "VEKTOR" at the top of the desktop rail only.

### Named Rules
**The Light Figures Rule.** The numbers the owner logs are the largest type on the screen and the lightest weight. Weight goes to names, not numerals.

**The Tabular Rule.** Tabular figures (`tnum`) everywhere, so weights and reps align across rows.

## Layout

Mobile first. Under 768 px: content in a single column with a 20 px side gutter, above a full-width bottom tab bar (56 px items) that clears the iOS home indicator via `env(safe-area-inset-bottom)`; main content pads its bottom by 57 px plus the safe area. The screen header respects the top safe area (at least 20 px).

From 768 px: the same tabs become a 224 px left rail with the wordmark, and content sits in a centred column at most 672 px wide; the header gains 40 px top padding.

Rhythm: rows are at least 58 px with a 14 px gap between chip, text and trailing mark; sections open with a hairline, 16 px above their label and 32 px below their content; stacked controls use 8 to 12 px gaps. Navigation leaves room for Home, Routines, Progress, Knowledge and Settings beside Workouts and Exercises.

## Elevation & Depth

Flat. There are no shadows. Depth is tonal and linear: hairline rules separate rows and sections, Raised Plum lifts only dialogs and hover/pressed states, and the native dialog backdrop dims the page to near-black at 72 %.

### Named Rules
**The Hairline Rule.** Structure is drawn with 1 px Hairline rules, full-width between rows and sections. No cards, no shadows, no filled panels behind content at rest.

## Shapes

Restrained corners: 4 px (sm) for small marks such as letter chips, 6 px (md) for buttons, steppers, dialogs and the active rail item. Nothing else is rounded, except the done tick, which is a full circle (the catalogue's ringed item). Borders are 1 px. The app icon is a single mitred V, violet on the left half and orange on the right, on Night Ground.

### Named Rules
**The Six Pixel Ceiling.** Radii are 4 or 6 px. Pills and large rounded cards do not belong to this world; the only circle is the done tick.

## Components

### Buttons
Quiet, confident, 48 px tall.
- **Shape:** 6 px corners, 0 20px padding, 15 px semibold label; icons 18 px at 1.75 stroke with an 8 px gap.
- **Primary:** Signal Orange with Night Ink-Black text; at most one per screen. Hover brightens (110 %), pressed dims (95 %); 150 ms ease-out on background and filter.
- **Secondary:** transparent with a Control Edge border and Ink text; Raised Plum on hover, Hairline when pressed.
- **Ghost:** Violet text, no border; Raised Plum on hover. Used for additive actions such as Add exercise.
- **Danger:** Alarm Rose text and a 70 % Alarm Rose border; destructive only.
- **Disabled:** 40 % opacity, no pointer events.
- **Focus:** a 2 px violet outline offset 2 px (global).

### Chips
- **Letter chip:** 24 px square, 4 px corners, Violet Dusk ground, Violet 12 px semibold letter; decorative (aria-hidden), naming an exercise by its catalogue letter (A, B, C).

### Lists
- **List row:** a 58 px row on a top hairline: optional letter chip, title (16 px medium Ink) over subtitle (13 px Mist), optional trailing mark. Rows that open are buttons with Raised Plum hover and a Mist chevron (18 px).
- **Done tick:** a 22 px Signal Orange circle with a Night Ink-Black check (13 px, 2.5 stroke) and a screen-reader label. No "done" text.

### Inputs / Fields
- **Number stepper:** a 6 px bordered well on Night Ground: Label unit on top, the Display numeral (typable, selected on focus, decimal or numeric keyboard, comma accepted), then a hairline and two 44 px sign buttons (minus, plus) in Violet split by a hairline. Focus turns the border violet with a 1 px violet ring. Values step and clamp without float noise: weight 2.5 kg steps to two decimals, reps whole numbers, RIR 0.5 steps from 0 to 9. Signs disable at the range ends (Ash at 50 %).
- **Text field:** a Label-style label above a 48 px field: 6 px corners, Control Edge border, Night Ground, 16 px Ink text, 12 px side padding, Ash placeholder. Focus turns the border Violet with a 1 px Violet ring. An error shows as 13 px Alarm Rose text under the field (announced as an alert) and an Alarm Rose border; the field is marked invalid.
- **Inline add:** a text field with its primary button beside it, the button top-aligned with the field (22 px below the label row). The button stays enabled while saving is possible; submitting an empty field focuses the field instead of adding.
- **Status line:** 13 px Mist text under a form when an action is unavailable for a reason the owner can't see, e.g. "Saving is off while Vektor can't be reached."
- Inputs are at least 16 px; the caret is orange.

### Navigation
- **Tab bar (under 768 px):** full width, top hairline, two equal items (20 px icon over 12 px medium label) in Mist; the active tab turns Ink, its icon Violet, and carries a 1 px Violet hairline along its top edge.
- **Rail (from 768 px):** 224 px, right hairline, wordmark, 44 px items with icon and 14 px label; the active item gets a 60 % Violet border and a 40 % Violet Dusk tint with 6 px corners.
- Icons are lucide-react, bundled, at 1.75 stroke.

### Dialog
The native modal dialog: up to 400 px wide (16 px margin on phones), 6 px corners, Hairline border, Raised Plum surface, no focus outline on the dialog itself. Title, optional Mist description and an optional body (a form) over a hairline-topped action row; body and actions share the 20 px inset.
- **Placement:** on phones the dialog sits near the top (16 px or the safe area), so its actions stay above the on-screen keyboard; from 768 px it is centred.
- **Focus:** a confirmation focuses the safe choice (Cancel) first; a form dialog focuses its field first. Focus returns to the opener on close, including on WebKit.
- **Actions:** right-aligned; a destructive action in a form dialog sits on the left, apart from Cancel and the primary action. After a refusal (e.g. an exercise used in a workout) that action stays disabled for the rest of the dialog, with the refusal message shown in the body.

### Screen header and empty state
- **Screen header:** Headline title left, optional Label metadata right, baseline-aligned.
- **Empty state:** a hairline-topped block with a 16 px medium heading and a 15 px Mist sentence.

### Workout screen (not yet built: step 6)
The owner's layout rules for the active workout, to be built in step 6:
- **Stacked exercises:** the workout's exercises are list rows stacked vertically, each with its letter chip. Only the active exercise is expanded; the others stay collapsed until tapped, which expands that one. The open exercise sits on a faint violet tint inside a violet hairline border.
- **Set cells:** the open exercise shows numbered set cells. Only the set being worked on now is highlighted, in orange, marked Now. Logged sets are not highlighted.
- **Planned sets:** a set not started yet shows its planned weight × reps, muted and marked Planned, visibly not filled in.
- **Steppers and Log set:** kg, reps and RIR steppers under the open exercise, then the full-width orange Log set primary button.
- **Finished exercise:** collapses with the orange done tick; no "done" text.
- **Free-form:** an "Add exercise" ghost button sits at the bottom of the exercise list.
- **Routine progress (when routines exist):** a subtle segmented bar at the top of the screen, one segment per planned exercise, each filling in orange per logged set.

## Do's and Don'ts

### Do:
- **Do** take every colour, radius and font from `src/client/styles/tokens.css`; it is the single token source.
- **Do** keep orange for Now, the one primary action, progress and the done tick, and violet for letter chips, control signs, active navigation and focus.
- **Do** separate content with 1 px Hairline rules on Night Ground.
- **Do** keep touch targets at least 44 px (buttons 48 px, rows 58 px, tab items 56 px) and inputs at least 16 px.
- **Do** respect iOS safe areas at the top of the header and the bottom of the tab bar.
- **Do** add every new text/background pair to `tokens.test.ts` and keep it at WCAG AA.
- **Do** self-host fonts (Geist via @fontsource-variable) and use bundled lucide-react icons at 1.75 stroke.
- **Do** send every user-facing string through i18n, and give icon-only controls a spoken label.

### Don't:
- **Don't** use cards, drop shadows or filled panels behind content at rest.
- **Don't** use radii other than 4 or 6 px (the done tick's circle is the only exception).
- **Don't** put one-sided coloured stripes on rows, cells or panels; the active tab's full-width top hairline is the only edge accent.
- **Don't** use hand-drawn or sketched marks, pen circles or scribbles.
- **Don't** use orange for decoration, headings or a second action, or violet for status.
- **Don't** use Alarm Rose for emphasis or decoration; only for destructive actions, inline validation and refusal messages, and an invalid field's border.
- **Don't** add a light theme yet; Night is the only theme in version 1.
- **Don't** load fonts or icons from a CDN at runtime.
