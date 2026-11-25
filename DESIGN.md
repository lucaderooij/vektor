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
  planned-cell:
    textColor: "{colors.mute}"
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

<!-- impeccable:design-map -->
Name: Vektor
Colors: primary: orange #ff6b1a; secondary: violet #a78bfa; neutral: ground #0d0a12; destructive: danger #ff7b7b; primary: orange-soft #2a160f; primary: on-orange #0d0a12 (+7 more in the sidecar)
Fonts: Geist Variable (display, headline, title, row-title, body, meta, label, cell-figure, cell-reps, cell-note, wordmark)
Spacing: gutter 20px, row-gap 14px, stack-sm 8px, stack-md 12px, section-top 16px, section-bottom 32px, open-inset 8px, open-padding 11px, cell-gap 6px, cell-height 84px, rail 224px, column 672px
Radius: sm 4px, md 6px
North Star: "The Night Catalogue"
Rules:
- The One Now Rule. Orange appears only for Now, the single primary action on a screen, progress and the done tick.
- The Violet Hand Rule. Violet names things and marks what you can operate: letter chips, control signs, active navigation, focus.
- The Danger Is Rare Rule. Alarm Rose appears only where something is destroyed or refused: actions that destroy data (which always confirm in a dialog), inline validation and refusal messages, and the border of an invalid field.
- (+4 more)
Don't:
- Don't use cards, drop shadows or filled panels behind content at rest; the open exercise's violet frame is the one exception within a screen, and only one is open at a time (app notices are full-width bands, not panels).
- Don't mark more than one set cell as Now, or use Ember Tint anywhere but the Now cell.
- Don't use radii other than 4 or 6 px (the done tick's circle is the only exception).
- Don't put one-sided coloured stripes on rows, cells or panels; the active tab's full-width top hairline is the only edge accent.
- Don't use hand-drawn or sketched marks, pen circles or scribbles.
- Don't use orange for decoration, headings or a second action, or violet for status.
- Don't use Alarm Rose for emphasis or decoration; only for destructive actions, inline validation and refusal messages, and an invalid field's border.
- Don't hard-code a colour in a component; a value that differs between Night and Day must be a token in both palettes.
- Don't load fonts or icons from a CDN at runtime.
- Don't animate anything beyond the logged-set entrance, button state transitions and a dialog going along with the keyboard.
- Don't show an explanation outright; it goes behind an i beside what it explains.
Map: index.html
Map: src/client/styles/tokens.test.ts
Map: src/client/styles/tokens.css
Full: .impeccable/design-full.md (read a section when you need its detail)
