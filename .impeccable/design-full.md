---
name: Vektor
description: A quiet, precise catalogue of the training session, in violet and orange on Night (or Day).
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
  cell-figure:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 300
    lineHeight: 1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  cell-reps:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    fontFeature: "tnum"
  cell-note:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 400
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
  open-inset: "8px"
  open-padding: "11px"
  cell-gap: "6px"
  cell-height: "84px"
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
  button-danger-quiet:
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
  open-exercise:
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "16px 11px"
  set-cell:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.cell-figure}"
    rounded: "{rounded.sm}"
    padding: "8px"
    height: "84px"
  set-cell-now:
    backgroundColor: "{colors.orange-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.cell-figure}"
    rounded: "{rounded.sm}"
    padding: "8px"
    height: "84px"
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
  back-link:
    textColor: "{colors.violet}"
    height: "44px"
  text-link:
    textColor: "{colors.violet}"
    height: "44px"
  notice:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "12px 20px"
---

# Design System: Vektor

## Overview

**Creative North Star: "The Night Catalogue"**

Vektor borrows the structure of a doujin event circle catalogue (lettered entries, numbered cells, one item ringed as the one that matters now) and renders it as a minimal, modern, high-end night object. The ground is near-black with a violet cast; structure comes from hairline rules, not cards; type is Geist with large light tabular figures and small tracked uppercase labels. Two accents carry all meaning: violet names things and marks what you can touch, orange marks the single thing that is happening now.

The density is that of a well-set index: rows of fixed height on a 20 px gutter, quiet until something is Now. The whole surface is tuned for one-handed glances between sets on an iPhone in a gym, so every target is at least 44 px and every figure is legible at arm's length. Luxury here means restraint: few colours, precise marks, generous space, nothing decorative.

Night is the default theme; **Day** (the light theme, chosen in Settings) prints the same catalogue on paper: only the colours change. The world explicitly rejects the category default of stacked rounded white cards with a blue button, and any hand-drawn or sketched mark: the catalogue lends only its structure, never its pen.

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
- **Ember Tint** (orange-soft): the ground of the Now cell on the workout screen, and nothing else. Signal Orange, Night Ink and Mist on it are tested pairs.

### Secondary
- **Catalogue Violet** (violet): identity and control. Letter chips, stepper minus and plus signs, ghost buttons, back and text links, active-tab hairline and icon, focus ring.
- **Violet Dusk** (violet-soft): chip ground, text selection (pages and inputs alike), the active rail item's tint (at 40 %) and the open exercise's tint (at 25 %). Night Ink and Mist on it are tested pairs.

### Neutral
- **Night Ground** (ground): the page, the tab bar, the rail, stepper wells.
- **Raised Plum** (raised): dialogs, hover/pressed surfaces and the full-width notice bands over the bottom of the screen. Never a card behind content at rest.
- **Hairline** (line): every rule and divider; also the pressed state of quiet buttons.
- **Control Edge** (control): the border of secondary buttons; 3:1 against the ground (WCAG 1.4.11).
- **Night Ink** (ink): primary text.
- **Mist** (mute): secondary text, subtitles, labels, inactive navigation.
- **Ash** (faint): the quietest legible text; disabled stepper signs at 50 %.
- **Night Ink-Black** (on-orange): text and the tick on orange.

### Destructive
- **Alarm Rose** (danger): destructive actions (delete, remove, discard), as text with a 70 % border, or as text alone in the quiet variant; hover tints at 10 %, pressed at 15 %. The hover colour of the remove-exercise icon. Also the colour of inline validation and refusal messages (13 px text) and of an invalid field's border.

### Day (the light theme)
The same roles on paper, set by `data-theme="light"` on `<html>` (tokens.css overrides the colour tokens; nothing else changes): Paper Ground `#f7f5fa` (ground), white (raised), Hairline `#d0c8db` (line), Control Edge `#857c92` (control), Ink `#17121f`, Mist `#5b5368`, Ash `#6a6277`, Ink Violet `#6544cf` (violet), Violet Wash `#ebe5fa` (violet-soft), Burnt Signal `#c03f0a` (orange) with white text on it (on-orange), Ember Wash `#fcede3` (orange-soft), Alarm Rose `#c0262e` (danger). Both accents are deepened so they read as text on paper; every tested pair holds in both palettes. Native controls follow (`color-scheme`), and the browser and iPhone status bar take the theme's ground (`theme-color`; status bar `default` on Day, `black-translucent` on Night). An inline script in `index.html` applies the theme saved on the device before the first frame. The dialog backdrop dims to `rgb(5 3 8 / 0.72)` on Night and `rgb(23 18 31 / 0.4)` on Day. The app icon and install splash stay Night.

### Named Rules
**The One Now Rule.** Orange appears only for Now, the single primary action on a screen, progress and the done tick. If two unrelated things are orange, one of them is wrong.

**The Violet Hand Rule.** Violet names things and marks what you can operate: letter chips, control signs, active navigation, focus. It is never used for status or emphasis of prose.

**The Danger Is Rare Rule.** Alarm Rose appears only where something is destroyed or refused: actions that destroy data (which always confirm in a dialog), inline validation and refusal messages, and the border of an invalid field. Never for emphasis or decoration.

**The Tested Pair Rule.** Every text/background pair meets WCAG AA 4.5:1 in both Night and Day, enforced by `src/client/styles/tokens.test.ts`; hairlines keep at least 1.4:1 and control borders 3:1 against the ground. A new pair is added to that test before it ships.

## Typography

**Display Font:** Geist Variable (with ui-sans-serif, system-ui, sans-serif), self-hosted via @fontsource-variable.
**Body Font:** the same.

**Character:** one precise grotesque at several weights. Heavy-ish headings with tight tracking, light oversized numerals, and a small tracked uppercase label do all the hierarchy work; tabular figures are on globally so numbers line up in columns.

### Hierarchy
- **Display** (300, 36px, 1.15, -0.04em): the numbers you log: stepper values for kg, reps and RIR.
- **Headline** (600, 22px, -0.02em): the screen title (the page's h1).
- **Headline** also names the open exercise on the workout screen (its h2), so the exercise being trained reads at screen-title weight; on the workout detail the Headline is the workout's date.
- **Title** (600, 18px, -0.01em): dialog titles. Row titles are 500 at 16px (exercise names, history dates, exercise names on the workout detail); empty-state headings 500 at 16px.
- **Cell figure** (300, 21px, line-height 1, -0.03em): the weight inside a set cell: a small echo of the Display numeral.
- **Cell reps** (400, 12px, Mist, normal tracking): the "× reps" that follows the cell figure on the same baseline.
- **Cell note** (400, 11px, Mist, sentence case): the bottom line of a set cell ("RIR 2", "no RIR", or "Set 3" in the Now cell). Unlike Label it is not uppercase or tracked.
- **Body** (400, 15px): descriptions and empty-state copy in Mist, capped near 42ch.
- **Meta** (400, 13px): row subtitles in Mist (sets, top set, planned; start time, exercises, sets and duration on history rows).
- **Label** (500, 11px/16px, 0.08em, uppercase, Mist): units above stepper values, header metadata (e.g. the workout's elapsed minutes, or "16:04 · 58 min" on the detail), set-cell labels ("Set 1"; "Now" in Signal Orange), section labels such as Today, and field labels.
- **Wordmark** (600, 13px, 0.32em, uppercase, Ink): "VEKTOR" at the top of the desktop rail only.

### Named Rules
**The Light Figures Rule.** The numbers the owner logs are the largest type on the screen and the lightest weight. Weight goes to names, not numerals.

**The Tabular Rule.** Tabular figures (`tnum`) everywhere, so weights and reps align across rows.

## Layout

Mobile first. Under 768 px: content in a single column with a 20 px side gutter, above a full-width bottom tab bar (56 px items) that clears the iOS home indicator via `env(safe-area-inset-bottom)`; main content pads its bottom by 57 px plus the safe area (`--tab-bar`), plus the height of the notices over it (`--notices-height`); keyboard focus scrolls clear of the same. The screen header respects the top safe area (at least 20 px).

In the installed iPhone app (`data-standalone` on the root, set before the first frame) a page is at least `100lvh` tall, not `100dvh`: at launch iOS leaves the status bar out of `dvh` and would raise the tab bar by that height. iOS 26 and later blur the top of an installed app, to 33 to 36 pt below the status bar, and nothing on the page turns that off. So in the installed app nothing starts higher than 40 px below the status bar at rest (`--top-inset`: pages and dialogs; not on a phone on its side). While scrolling, content goes into that zone and under the status bar; nothing covers it there (decided 2026-11-23: no plain band). On a phone the zone is also the title's space above.

From 768 px: the same tabs become a 224 px left rail with the wordmark, and content sits in a centred column at most 672 px wide; the header gains 40 px top padding.

Rhythm: rows are at least 58 px with a 14 px gap between chip, text and trailing mark; sections open with a hairline, 16 px above their label and 32 px below their content; stacked controls use 8 to 12 px gaps.

The letter column: every letter chip in a list sits on the 20 px gutter, including inside the open exercise, which is inset 8 px from each side with a 1 px border and 11 px of side padding (8 + 1 + 11 = 20). Set cells (logged or planned) are a 4-column grid with 6 px gaps; the weight, reps and effort steppers are a 3-column grid with 8 px gaps. Screen-closing actions sit in a column below the list, 24 px under its last hairline, 12 px apart. Navigation has Home, Routines, Exercises, Progress and Settings: five, so that the labels stay 12 px (the owner, 2026-11-24). Knowledge (item 13) needs another place than a sixth tab.

## Elevation & Depth

Flat. There are no shadows. Depth is tonal and linear: hairline rules separate rows and sections, Raised Plum lifts only dialogs, hover/pressed states and app notices, and the native dialog backdrop dims the page to near-black at 72 %. The one framed area is the open exercise on the workout screen: a faint Violet Dusk tint inside a violet hairline, marking the exercise in hand; it replaces the row hairlines above and below it rather than adding to them.

### Named Rules
**The Hairline Rule.** Structure is drawn with 1 px Hairline rules, full-width between rows and sections. No cards, no shadows, no filled panels behind content at rest. The open exercise's violet frame is the single sanctioned exception within a screen, and there is only ever one; app notices over the bottom of the screen are full-width Raised Plum bands opened by a hairline, never boxed panels.

### Motion
One authored moment: the cell of the set just logged enters with a 180 ms `cubic-bezier(0.16, 1, 0.3, 1)` fade and 4 px rise; reduced motion turns it off. Otherwise only buttons transition their background and filter (150 ms ease-out), and a dialog goes along with the on-screen keyboard (see Dialog). Nothing else animates.

## Shapes

Restrained corners: 4 px (sm) for small marks such as letter chips and set cells, 6 px (md) for the open exercise frame, buttons, steppers, dialogs and the active rail item. Nothing else is rounded, except the done tick, which is a full circle (the catalogue's ringed item). Borders are 1 px; the Now cell's 1.5 px Signal Orange border is the only heavier one. The app icon is a single mitred V, violet on the left half and orange on the right, on Night Ground.

### Named Rules
**The Six Pixel Ceiling.** Radii are 4 or 6 px. Pills and large rounded cards do not belong to this world; the only circle is the done tick.

## Components

### Buttons
Quiet, confident, 48 px tall.
- **Shape:** 6 px corners, 0 20px padding, 15 px semibold label; icons 18 px at 1.75 stroke with an 8 px gap.
- **Primary:** Signal Orange with Night Ink-Black text; at most one per screen. Hover brightens (110 %), pressed dims (95 %); 150 ms ease-out on background and filter.
- **Secondary:** transparent with a Control Edge border and Ink text; Raised Plum on hover, Hairline when pressed.
- **Ghost:** Violet text, no border; Raised Plum on hover. Used for small additive or follow-up actions (e.g. in notices).
- **Danger:** Alarm Rose text and a 70 % Alarm Rose border; destructive only. The confirm button in destructive dialogs, and Delete in the edit-set dialog.
- **Danger quiet:** Alarm Rose text, no border; 10 % Alarm Rose hover, 15 % pressed. A rare destructive action placed beside a main one on a screen (Discard workout under Finish workout); it always opens a confirmation whose confirm button is the bordered Danger.
- **Block:** any variant can stretch to the full width (Log set, Finish workout, Discard workout, Start or Resume workout).
- **Disabled:** 40 % opacity, no pointer events.
- **Focus:** a 2 px violet outline offset 2 px (global).

### Chips
- **Letter chip:** 24 px square, 4 px corners, Violet Dusk ground, Violet 12 px semibold letter; decorative (aria-hidden), naming an exercise by its catalogue letter (A, B, C).
- **Add chip:** the same 24 px Violet Dusk square holding a 14 px Violet icon (a plus; up and down arrows for reordering); it leads an action row ("Add …", "Reorder …") so the action sits on the letter column like the entries it acts on.

### Lists
- **List row:** a 58 px row on a top hairline: optional letter chip, title (16 px medium Ink) over subtitle (13 px Mist), optional trailing mark. Rows that open are buttons with Raised Plum hover and a Mist chevron (18 px).
- **Done tick:** a 22 px Signal Orange circle with a Night Ink-Black check (13 px, 2.5 stroke) and a screen-reader label. No "done" text. On the days of the Home screen it is 16 px (14 px under 360 px) with a 10 px check, and the words are elsewhere.

### Inputs / Fields
- **Number stepper:** a 6 px bordered well on Night Ground: Label unit on top, the Display numeral (typable, selected on focus, decimal or numeric keyboard, comma accepted), then a hairline and two 44 px sign buttons (minus, plus) in Violet split by a hairline. Focus turns the border violet with a 1 px violet ring. Values step and clamp without float noise, in the units chosen in Settings: weight 2.5 kg or 5 lb steps to two decimals, reps whole numbers, effort in 0.5 steps (RIR 0 to 9, or RPE 1 to 10). Signs disable at the range ends (Ash at 50 %). A stepper may allow an empty value (effort not recorded): it shows "–" as a Mist placeholder; minus below the minimum empties it, plus from empty starts at RIR 2 (RPE 8, the same effort), and clearing the typed field empties it. Selected text in the field uses Violet Dusk. Known WebKit limit: Safari on iPhone ignores selection colours inside input fields and draws its own highlight there; the styling still applies elsewhere, and nothing is done to work around it.
- **Text field:** a Label-style label above a 48 px field: 6 px corners, Control Edge border, Night Ground, 16 px Ink text, 12 px side padding, Ash placeholder, Violet Dusk selection. Focus turns the border Violet with a 1 px Violet ring. An error shows as 13 px Alarm Rose text under the field (announced as an alert) and an Alarm Rose border; the field is marked invalid.
- **Inline add:** a text field with its primary button beside it, the button top-aligned with the field (22 px below the label row). The button stays enabled while saving is possible; submitting an empty field focuses the field instead of adding.
- **Status line:** 13 px Mist text under a form when an action is unavailable for a reason the owner can't see, e.g. "Saving is off while Vektor can't be reached."
- **Select field:** a Label over a 48 px field like a text field, with an 18 px Mist chevron-down right, opening the device's own picker; a long choice is cut off.
- **Date field:** a Label over the device's own date picker, 48 px tall, like a text field.
- **Segmented choice:** a hairline-topped section (16 px above, 32 px below, like any section) with a Label legend, then a 6 px bordered well (Hairline, 4 px inner padding) holding two or more equal options side by side (on the totals page they wrap, at most three in a row): 44 px tall, 4 px corners, 15 px medium Mist text. The chosen option looks like the active rail item: a 60 % Violet border on Violet Dusk with Ink text. Native radios underneath, so arrow keys and screen readers work; keyboard focus draws the global violet outline around the option. An optional 13 px Mist note (and a Ash source line, for cited knowledge) sits 12 px under the well.
- Inputs are at least 16 px; the caret is orange.

### Navigation
- **Tab bar (under 768 px):** full width, top hairline, equal items (under 360 px as wide as their labels need, at least 44 px, so the Dutch ones keep apart) (20 px icon over 12 px medium label) in Mist; the active tab turns Ink, its icon Violet, and carries a 1 px Violet hairline along its top edge. A tab is active on its own path, its sub-paths, and the screens that belong to it: Home is also active on History, on a workout and on the workout in progress; Progress on the totals page and the records page.
- **Rail (from 768 px):** 224 px, right hairline, wordmark, 44 px items with icon and 14 px label; the active item gets a 60 % Violet border and a 40 % Violet Dusk tint with 6 px corners.
- **Back link:** on screens below a tab (an installed iPhone app has no browser back): an 18 px chevron-left and the parent's name in 14 px medium Violet, 44 px tall, sitting just above the screen header on the letter column. A workout's leads to where it was opened (Home or History), as it was left.
- **Text link:** a 44 px tall Violet underlined link (4 px underline offset) under an empty state, e.g. to Home when no workout is in progress.
- Icons are lucide-react, bundled, at 1.75 stroke.

### Action bar
A screen's one primary action when it must always be in reach (Home's Start or Resume workout): fixed over the bottom of the screen, directly above the tab bar (on desktop at the bottom, from the rail to the right edge), Night Ground with a top hairline, its content in the 672 px column, 12 px by 20 px padding. It never moves: notices go above it. The page ends with as much extra space.

### Info
What explains a figure or a choice is never shown outright (the owner, 2026-11-25). Beside the word it explains, 4 px after it and centred on it, stands a 16 px lucide Info icon in Mist (Ink on hover), 44 px to press, spoken "About Volume". It opens a dialog: the subject as title, the explanation, its source in 13 px Mist, and Close. Focus returns to the i. Not inside a link or a label.

### Notices
Notices never change the position of anything on the page, and never take a tap that began before they were there.
- **Connection status:** offline, Vektor unreachable, or syncing (after 2 s) shows in the screen header, between the title and the metadata, 12 px from each: a 14 px icon, a short word and the number of waiting changes, as Label in Ink ("Offline · 3"), Violet on hover. Its place is always there and takes only what the title and the metadata leave over; where that is little, the count disappears first, then the word. A 44 px button that opens a dialog with the full sentences; the dialog closes when the connection returns. Screen readers hear the full sentence from a polite live region in the shell.
- **Bar at the bottom:** what asks for something: storage unavailable, changes the server refused, an update ready after a deploy, the iPhone install hint. Fixed over the bottom of the screen, directly above the tab bar or the screen's action bar (on desktop at the bottom, from the rail to the right edge), at most half the screen high, then it scrolls. Each notice is a full-width Raised Plum band with a top hairline, its content in the 672 px column, 12 px by 20 px padding and 15 px text: an 18 px Violet leading icon, a semibold Ink lead followed by a Mist sentence, and its actions inline (Later as ghost, Reload as secondary; the install hint has a 44 px Mist dismiss cross, Ink on hover). A newer one goes on top of those already there; each lets taps through for its first 500 ms. The page ends with as much extra space as the bar is high. No shadow, no entrance animation. An update never reloads by itself, so a workout is never interrupted.

### Dialog
The native modal dialog: up to 400 px wide (16 px margin on phones), 6 px corners, Hairline border, Raised Plum surface, no focus outline on the dialog itself. Title, optional Mist description and an optional body (a form) over a hairline-topped action row; body and actions share the 20 px inset.
- **Placement:** in the middle of the screen, on every device (the owner, 2026-11-25). Where the on-screen keyboard would cover it, it goes up as far as it must, 16 px above the keyboard, and back when that closes; it follows the keyboard that is there (the visual viewport). It moves and shrinks in the time of iOS's keyboard, 300 ms `cubic-bezier(0.3, 0.8, 0.4, 1)` (measured; at once under reduced motion). A field in a dialog gets focus without iOS moving the whole screen for it (`still-focus.ts`); where iOS does all the same, the dialog goes along: anything against that shows as a jerk. Never over what is at the top: 16 px, or in the installed app 40 px below the status bar. Zooming in moves nothing.
- **Too tall:** it is no taller than fits; its body scrolls and the actions stay. A list in it scrolls instead of the body. The exercise picker's list stays as tall as with every exercise in it, so that the search field doesn't move while typing.
- **Focus:** a confirmation focuses the safe choice (Cancel) first; a form dialog focuses its field first. Focus returns to the opener on close, including on WebKit, in the same step that removes the dialog: later, it would take focus from a field already being typed in.
- **Actions:** right-aligned; a destructive action in a form dialog sits on the left, apart from Cancel and the primary action. After a refusal (e.g. an exercise used in a workout) that action stays disabled for the rest of the dialog, with the refusal message shown in the body.

### Screen header and empty state
- **Screen header:** Headline title left, optional Label metadata right, baseline-aligned, at least 40 px apart: between them is the place of the connection status (Notices).
- **Empty state:** a hairline-topped block with a 16 px medium heading and a 15 px Mist sentence.

### Settings screen
At /settings, the last tab (gear icon). Screen header "Settings", then four segmented choices in this order: Units (Metric (kg) / Imperial (lb)), Effort (RIR / RPE, with an i beside the legend for the scale and its citation, Zourdos et al. 2016), Theme (Dark / Light), Language (English / Nederlands). A choice applies at once, on the device first, and syncs; there is no save button. Last, a read-only Timezone section in the same hairline-topped layout: the Label, the IANA name as a 16 px medium Ink line (underscores shown as spaces, "America/New York"), and a 13 px Mist line with the current UTC offset and "Set automatically from this device." ("UTC+09:00 · …", with a true minus sign for negative offsets); "Not known yet" in Mist when the device reports none. It is never a control: the app saves the device timezone by itself.

### Workout screen
The workout in progress, at /workout. Header: Headline "Workout", or the routine's name when it was started from one, with the elapsed time as Label metadata ("42 min", hours and minutes past an hour).
- **Progress bar (planned workouts):** under the header, 20 px inset, 16 px above the list: a 3 px row of equal segments, 2 px apart, one per planned exercise, square, Hairline filled with Signal Orange per logged planned set. It scrolls with the page, has no text, and is a progressbar that says "Planned sets: 4 of 12". Exercises without a plan have no segment.
- **Stacked exercises:** the exercises are 58 px list rows stacked on hairlines, each with its letter chip, the name (16 px medium Ink) and a Mist subtitle of at most two lines: "N sets · top W × R", or "No sets yet"; planned: "3 sets planned · 80 × 8" (differing sets in order), then "2 of 3 sets · top 80 × 8". A collapsed exercise carries the orange done tick once its planned sets are logged; without a plan, from its first set. Tapping a collapsed row opens it (it is a button with aria-expanded).
- **One open exercise:** exactly one is open: the one last tapped, else the first with planned sets left, else the most recently added. Logging a set never opens another. It is an inset frame (8 px in from each side, 6 px corners) with a faint Violet Dusk tint (25 %) inside a violet hairline (1 px, Violet at 50 %), 16 px top and bottom padding and 11 px side padding, so its chip stays on the 20 px letter column. Its own border is its rule: no row hairline above or below it. Its head is the letter chip, the exercise name in Headline (22 px semibold) and a 44 px remove icon button (18 px trash, Mist, Raised Plum and Alarm Rose on hover) that confirms in a dialog.
- **Last time:** 12 px under the head when the exercise was done before: the Label "Last time" left and that workout's date right (Label), then one wrapping line of sets in Meta, 16 px apart: "80 × 8" in Ink, its effort in Mist ("RIR 2"), left out where it wasn't recorded. A set never breaks over two lines. Without a last time there is nothing, not a "first time".
- **Set cells:** a 4-column grid of cells at least 84 px tall, 6 px apart, 4 px corners, Hairline border on Night Ground (Control Edge border on hover), 8 px padding. A logged cell reads top to bottom: Label "Set N", the weight (in the chosen unit, without a unit mark) as Cell figure followed by "× reps" as Cell reps (a wide set moves "× reps" whole to a second line and its row grows), and at the bottom a Cell note "RIR 2" or "no RIR" ("RPE 8" or "no RPE" with RPE chosen). A logged cell is a button that opens the edit-set dialog; its spoken name reads "Set 1: 80 × 8, RIR 2".
- **The Now cell:** exactly one, after the logged cells, for the set being worked on: a 1.5 px Signal Orange border on Ember Tint, the Label "Now" in Signal Orange, the draft weight × reps, and "Set N" as its Cell note. It mirrors the steppers live and is hidden from assistive technology (the steppers and Log set carry the meaning). It is pre-filled from the previous set, a first set from last time's first set; without a last time it starts at 0 kg, 8 reps and no RIR. A planned set starts from its plan; what that leaves open comes from last time's same set, and from today's once today's differs. Last time arriving late fills in only while nothing was changed.
- **Steppers and Log set:** kg, reps and RIR steppers in three equal columns under the cells, then the full-width orange "Log set N" primary button, 12 px below. Errors show as 13 px Alarm Rose text under it.
- **Edit set dialog:** title "Edit set N", the same three steppers as its body; actions are Delete (bordered Danger, on the left), Cancel and Save (primary).
- **Add exercise:** the last row of the list, 58 px, an add chip and the "Add exercise" text in 16 px medium Violet; Raised Plum on hover. It opens a picker dialog: a search text field over a scrollable list (at most 40 % of the viewport height) of 48 px hairline-topped rows; when the typed name has no exact match, the first row offers "Create …" in Violet with an 18 px plus. The added exercise opens.
- **Reorder exercises:** with two or more exercises, a second action row under Add exercise. Its dialog lists them in 48 px hairline-topped rows: letter chip, name (16 px, truncated), and a 44 px up and down button (18 px arrows, Violet; Ash at 50 % at the ends, where they stay focusable). Letters follow the new order. Cancel and Save (primary). Moves are announced ("Squat: 2 of 3") and focus stays on the button used. The open exercise stays open.
- **Closing actions:** below the list, Finish workout (secondary, full width) and, 20 px below it, Discard workout (danger quiet, full width). Discard confirms in a dialog. Finishing a workout with no logged sets opens a confirmation that offers to discard it instead.
- **Planned sets ahead:** after the Now cell, the planned cells of the routine screen (dashed, Mist) with the weight they will start from; not buttons here, and spoken as "Set 3, planned: 80 × 8, RIR 2".
- **All planned sets logged:** no Now cell and no steppers. An "Add set" cell ends the grid (it brings the Now cell, the steppers and Log set back for one more set), and in place of Log set the primary reads "Next: Squat", the next exercise with planned sets left; its name then takes focus. When none is left there is no Next, and Finish workout becomes the primary action. It ignores taps for the first 500 ms after a set was logged, since it can come to lie where Log set was.

### Home screen
At /, the first tab (house icon) and the page the app opens on. Headline "Home" with today's date as Label metadata ("Wed 11 Mar").
- **Days:** a row of seven cells, Monday to Sunday, 4 px apart, 84 px tall, Hairline border, 4 px corners: the weekday (Label), the day of the month (Cell figure, Mist) and at most two marks, 2 px apart: the small done tick when a workout was completed that day, and a 16 px dashed Mist square (a planned cell in miniature) while a session planned that day isn't done. Today's cell has an Ink border and its figure in Ink at 500: status, so never violet or orange. A past open session looks like any other; nothing is marked as missed. Not buttons (under 44 px wide on a small phone). Spoken: "Wednesday 11 March, today; Push day, planned"; today has aria-current="date".
- **Today:** a Label section (h2) of list rows between hairlines. A planned session: its routine's name, in Meta "5 exercises · 18 sets", and Start (secondary) on the right, which starts it at once; "In progress" and no button while it is the workout in progress, and no Start anywhere while one is. Under those the workouts completed today, newest first. At most three rows in all (the owner, 2026-11-25): those still to do come first; the others can be started with Start workout, and are in History. A completed one has the History row's Meta and the done tick; it opens the workout. With neither: "Nothing planned today." and "Next: Push day, tomorrow" in 15 px Mist. Last, always: "All history", a 44 px row of Meta with a Mist chevron and no hairline (Ink on hover).
- **This week:** a Label section of two rows (14 px above and below), Workouts and Volume: the name (16 px medium Ink), right the completed figure (Cell figure, Ink) and in Meta what is planned ("/ 6", "/ 50 360 kg"), then 10 px lower a 3 px bar as on the workout screen: one segment per planned session, or one for volume. Nothing planned: no "/" and no bar. Thousands are apart by a no-break space in both languages. Not known yet: "–". Spoken as a sentence. Under it, in Meta, how many planned sets aren't counted because their weight isn't known.
- **Start workout:** the one primary action (full width), in an action bar. It opens a dialog of 58 px rows: today's sessions still to do ("Planned today · 5 exercises · 18 sets"), Free-form workout, then the other routines. Without routines it starts a free-form workout at once. While one is in progress it is Resume workout, with "In progress since HH:MM" in 13 px Mist under it. For half a second after a workout was ended the screen lets taps go: Start can come to lie where Finish was.

### Progress screen
At /progress, the tab before Settings (column chart icon). Headline "Progress".
- **Totals:** one link between hairlines (Raised Plum on hover) to the totals page: the Label h2 "Totals · November 2026" (the chosen period by name: "All time", "2026", "Last 30 days") with a Mist chevron right, then four metrics beside each other, 16 px apart: the figure (Cell figure, Ink) with its unit (Meta) and under it the name in Meta: Time, Workouts, Volume, Avg. volume. Where the four don't fit in a row they are two and two. Time in whole hours, or minutes under an hour; a volume from 100 000 (in the unit shown) in thousands ("103k kg"), spoken exactly. Not known yet, or no average: "–".
- Nothing completed at all: the empty state "No totals yet". Couldn't be loaded: a 15 px Mist sentence between hairlines.
- Volume has an i, pressed on its own. Nothing is orange.
- **Personal records:** under the totals and their hairline, one link in the same way (Label h2 "Personal records", Mist chevron), to the records page. The favourites beside each other by name, as the totals are (the owner, 2026-11-25), in one row of equal columns 16 px apart, at most three, each centred in its column (the owner, 2026-11-25): the record, its weight a Cell figure in Ink with the rest in Meta ("100 kg × 5"), or the reps ("15 reps") for an exercise only done with bodyweight; 6 px under it the name (Meta size, Ink, at most two lines) and its date (Meta: "22 Nov", "22 Nov 2025"). Without one: "–". Without favourites: "Choose up to 3 favourites to see their records here." in 15 px Mist.

### Personal records page
At /records, opened from Progress, whose tab stays active; not in the navigation. Back link "Progress", Headline "Personal records". Nothing is orange.
- **Columns:** two equal ones and a 32 px one for the stars, 12 px apart. Over them, as Labels: "Heaviest set", "Est. 1RM" with its i, and how many favourites there are ("2/3", spoken as a sentence when it changes).
- **Rows:** every exercise with a record, and favourites without one, by name, on hairlines (14 px above and below): the name (16 px medium Ink, wrapping), 4 px under it the records, each a Cell figure with the rest in Meta and its date in Meta under it; "–" for none. The most reps with bodyweight alone stand under them ("15 reps", "20 Nov · bodyweight"), or in their place when there is nothing else. The figures are hidden from assistive technology, which hears them as a sentence after the name.
- **Star:** right, in the middle of its row's height, 20 px in Mist (Ink on hover), filled Violet when the exercise is a favourite; 44 px to press. Choosing one never moves a row. With three chosen another opens a dialog that says so.
- Nothing yet: the empty state "No records yet". Couldn't be loaded: a 15 px Mist sentence between hairlines.

### Totals page
At /totals, opened from Progress, whose tab stays active; not in the navigation. Back link "Progress", Headline "Totals".
- **Period:** a segmented choice that wraps, at most three in a row: All time, Year, Month, then Last 30 days and Date range. A period is saved at once and is what Progress shows.
- **Date range:** two date fields, From and To (48 px, the device's own picker), starting as the period shown until today. Never saved. An empty or reversed range: both fields bordered in Alarm Rose, a 13 px message under them, and "–" for every figure.
- **Figures:** a Label section named by what it covers ("Since 22 November 2025", "2026", "November 2026", "9 February – 10 March 2027") with four figure rows, as Home's without bars: Time ("12 h 20 min", or "45 min"), Workouts, Volume, Average volume per session; all exact. Thousands are apart by a no-break space, spoken without.
- Empty, loading and failed as on Progress. Volume has its i.

### History page
At /history, opened from Home, whose tab stays active; not in the navigation. Back link "Home", Headline "History". Nothing is orange.
- **Controls:** Sort, a select field (Newest first, Oldest first, Longest first, Most volume first), and beside it the secondary button Filter (18 px sliders icon), with the number of active filters after it ("Filter · 2"). It opens the filters under it, in the page: Period (a segmented choice as on the totals page, with its date fields), then Routine and Exercise, two select fields (beside each other from 640 px). A routine that is gone reads "Old arms (deleted)".
- **Active filters:** while there are any, a hairline-topped line of what they are ("March 2027 · Push day") in 15 px Ink, with Clear (ghost) right.
- **List:** a Label section, its h2 the count ("12 of 152 workouts", announced when it changes), then list rows: the date in the workout's own timezone ("Sun 22 Nov"; the year is added when it is not this year), followed by the routine's name in regular Mist (" · Push day") when it was started from one; Meta reads start time, exercises, sets and duration ("16:04 · 2 exercises · 5 sets · 58 min"); a Mist chevron; no letter chip. Longest and Most volume show their figure right, 15 px Ink, before the chevron ("12 600 kg"); the duration then isn't in the Meta too. The list closes with a bottom hairline. 30 at a time; "Show more" (secondary, full width), 24 px under the list and 40 px above the end of the page, adds the next 30 in place.
- Nothing found: "No workouts match." between hairlines. Nothing completed: one 15 px Mist sentence on a top hairline, capped near 42ch, and no controls. A load failure is a Mist sentence on a top hairline.
- Dates and times use British English conventions for English (22 Nov, 16:04).

### Workout detail screen
- **Header:** the Back link ("‹ Home" or "‹ History") above the Headline, the date as the Headline, and Label meta with the start time and duration ("16:04 · 58 min"); under it the routine's name (15 px Mist) when it was started from one.
- **Exercises:** each on a top hairline with 16 px vertical padding: letter chip on the 20 px column, the name (16 px medium, h2), and a 44 px Mist trash button (Alarm Rose on hover) that removes the exercise after a confirmation. Under it the set cells (as on the workout screen, without a Now cell); tapping a cell opens the edit-set dialog (Save, Cancel, Delete). The grid ends with an "Add set" cell (Hairline border, Control Edge on hover, an 18 px plus over an 11 px medium label, Violet) that opens a dialog "Add set N" with the exercise's name as description, the three steppers (pre-filled like the session's), Cancel and Add set (primary). An exercise without sets says "No sets yet" in 13 px Mist above that cell; a workout without exercises shows it as an empty state.
- **Add exercise and Reorder exercises:** the workout screen's action rows, after the last exercise. An added exercise asks for its first set at once (the Add set dialog opens).
- **Closing action:** Delete workout (danger-quiet, full width) on a top hairline, confirming with Cancel focused; afterwards the screen returns to where it was opened. No orange appears on this screen (outside its dialogs).
- **Missing workout:** the header reads "Workout", an empty state says "This workout doesn't exist.", under the Back link.

### Routines screen
Headline "Routines" with the number of routines as Label meta, then the inline add (Text field "New routine" and the primary Add), then the routines by name as list rows that link to the routine: the name, and in Meta "3 exercises · Next: Thu 26 Nov" ("today", "tomorrow"; nothing after the exercises when it doesn't repeat), a Mist chevron, no letter chip. Adding a routine opens it. Empty: "No routines yet" and one sentence.

### Routine screen
At /routines/:id, with the "‹ Routines" Back link above the Headline (the routine's name; long names break anywhere) and the number of exercises as Label meta. Every change saves at once.
- **Start workout:** under the header when the routine has exercises: the primary action (full width), or Resume workout as on Home. The only orange on this screen (outside its dialogs).
- **Repeat row:** a 58 px row on a top hairline: "Mon, Thu", "Every 3 days", "Every day" or "Doesn't repeat" (16 px medium Ink), under it "Next: Thu 26 Nov" in Meta, and a chevron. It opens the Repeat dialog: three choices stacked in a 6 px bordered well (44 px, 4 px corners; the chosen one like a segmented choice's), then for days of the week seven toggles in a 4-column grid, 6 px apart (Hairline border; chosen like the choices), or for every few days the number stepper and a date field (as a Text field) side by side. A missing day or date is 13 px Alarm Rose text. Cancel and Save (primary).
- **Exercises:** as on the workout detail screen (letter chip, name, trash button, a 4-column grid ending in an "Add set" cell), with planned cells. Add set adds a copy of the last set at once; at 30 sets it is gone.
- **Planned cell:** a set cell in Mist with a dashed Control Edge border (70 %): never mistaken for one that was done. Label "Set N", the weight as Cell figure with "× reps", or with the weight left open the reps as Cell figure with "reps"; effort as Cell note, nothing when left open. A button; its spoken name reads "Set 1: 80 × 8, RIR 2".
- **Planned set dialog:** "Edit set N" with the exercise's name, its last time when known, the three steppers (weight and effort may be empty), and with more than one set a 20 px native checkbox in violet, "Change all 3 sets", ticked when all sets are equal. Delete (on the left, with more than one set), Cancel and Save.
- **Add exercise and Reorder exercises:** the workout screen's action rows and dialogs. An added exercise starts with 3 sets of 8 reps, weight and effort open.
- **Closing actions:** Rename routine (secondary, full width) and Delete routine (danger quiet, full width, confirms with Cancel focused).
- **Missing routine:** "This routine doesn't exist." and a Text link "Back to Routines".

## Do's and Don'ts

### Do:
- **Do** take every colour, radius and font from `src/client/styles/tokens.css`; it is the single token source.
- **Do** keep orange for Now, the one primary action, progress and the done tick, and violet for letter chips, control signs, active navigation and focus.
- **Do** separate content with 1 px Hairline rules on the ground.
- **Do** keep touch targets at least 44 px (buttons 48 px, rows 58 px, tab items 56 px) and inputs at least 16 px.
- **Do** respect iOS safe areas at the top of the header and the bottom of the tab bar.
- **Do** add every new text/background pair to `tokens.test.ts` and keep it at WCAG AA.
- **Do** self-host fonts (Geist via @fontsource-variable) and use bundled lucide-react icons at 1.75 stroke.
- **Do** send every user-facing string through i18n, and give icon-only controls a spoken label.
- **Do** keep every letter chip on the 20 px column, including inside an inset frame (8 px inset + 1 px border + 11 px padding).
- **Do** confirm every destructive action in a dialog that focuses Cancel first.
- **Do** turn the logged-set entrance off under reduced motion; it is the only authored animation (a dialog following the keyboard is the keyboard's).

### Don't:
- **Don't** use cards, drop shadows or filled panels behind content at rest; the open exercise's violet frame is the one exception within a screen, and only one is open at a time (app notices are full-width bands, not panels).
- **Don't** mark more than one set cell as Now, or use Ember Tint anywhere but the Now cell.
- **Don't** use radii other than 4 or 6 px (the done tick's circle is the only exception).
- **Don't** put one-sided coloured stripes on rows, cells or panels; the active tab's full-width top hairline is the only edge accent.
- **Don't** use hand-drawn or sketched marks, pen circles or scribbles.
- **Don't** use orange for decoration, headings or a second action, or violet for status.
- **Don't** use Alarm Rose for emphasis or decoration; only for destructive actions, inline validation and refusal messages, and an invalid field's border.
- **Don't** hard-code a colour in a component; a value that differs between Night and Day must be a token in both palettes.
- **Don't** load fonts or icons from a CDN at runtime.
- **Don't** animate anything beyond the logged-set entrance, button state transitions and a dialog going along with the keyboard.
