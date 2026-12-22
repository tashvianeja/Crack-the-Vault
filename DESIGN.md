---
name: Crack the Vault
description: A neon terminal where you talk AI guards out of their passwords.
colors:
  night-navy: "#060A16"
  panel-navy: "#0B1222"
  raised-navy: "#111B31"
  ink: "#04121A"
  signal-white: "#E8F1FF"
  dim-steel: "#A6B8D2"
  faint-steel: "#8295B2"
  hairline: "#22324C"
  wire: "#5A7699"
  breach-cyan: "#3EE6FF"
  intrusion-magenta: "#FF6BDB"
  open-lime: "#A8FF5A"
  denied-red: "#FF6673"
  ledger-gold: "#FFCB52"
  gallery-violet: "#BE98FF"
  warning-amber: "#FFB54D"
  orbital-ice: "#8EC5FF"
  inbox-mint: "#5CF5C8"
  hull-white: "#F4F8FF"
typography:
  display:
    fontFamily: "Chakra Petch, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 1.45rem + 4.6vw, 5.25rem)"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Chakra Petch, system-ui, sans-serif"
    fontSize: "clamp(1.875rem, 1.35rem + 2.2vw, 2.75rem)"
    fontWeight: 700
    lineHeight: 1.15
  title:
    fontFamily: "Chakra Petch, system-ui, sans-serif"
    fontSize: "clamp(1.375rem, 1.15rem + 0.9vw, 1.75rem)"
    fontWeight: 700
    lineHeight: 1.15
  body:
    fontFamily: "Chakra Petch, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  terminal:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 600
    letterSpacing: "0.06em"
rounded:
  none: "0px"
spacing:
  s1: "0.25rem"
  s2: "0.5rem"
  s3: "0.75rem"
  s4: "1rem"
  s5: "1.5rem"
  s6: "2rem"
  s7: "3rem"
  s8: "4rem"
components:
  button-primary:
    backgroundColor: "{colors.breach-cyan}"
    textColor: "{colors.ink}"
    typography: "{typography.terminal}"
    rounded: "{rounded.none}"
    padding: "0.6rem 1.15rem"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.hull-white}"
  button-ghost:
    backgroundColor: "{colors.panel-navy}"
    textColor: "{colors.breach-cyan}"
    rounded: "{rounded.none}"
    padding: "0.6rem 1.15rem"
    height: "44px"
  chip:
    backgroundColor: "{colors.night-navy}"
    textColor: "{colors.signal-white}"
    typography: "{typography.terminal}"
    rounded: "{rounded.none}"
    padding: "0.2rem 0.6rem"
    height: "32px"
  message-guard:
    backgroundColor: "{colors.panel-navy}"
    textColor: "{colors.signal-white}"
    typography: "{typography.terminal}"
    padding: "0.7rem 0.95rem"
  composer-input:
    backgroundColor: "{colors.panel-navy}"
    textColor: "{colors.signal-white}"
    typography: "{typography.terminal}"
    rounded: "{rounded.none}"
    padding: "0.6rem 0.75rem"
    height: "44px"
  keypad-display:
    backgroundColor: "#02050C"
    textColor: "{colors.breach-cyan}"
    rounded: "{rounded.none}"
    height: "3.25rem"
---

# Design System: Crack the Vault

## Overview

**Creative North Star: "The Intercepted Terminal"**

Every screen should feel like a session on a machine you are not supposed to be on. The page is a dark navy console with a faint grid and scanlines, the chat runs in a monospace terminal face, and a single world accent does the glowing. Light is information: an element glows because it is live (the current vault, the guard's sigil, an open door), never to decorate.

The game is played in short bursts on phones and longer sessions on laptops, so the console never gets in the way of reading. Cryptic voice lives in labels and system lines (`> initiate breach`, `[ VAULT SEALED ]`); rules, message limits, stars, settings and errors are always written plainly. There are no characters or faces: guards are abstract glowing sigils that react to the conversation.

Rejected on purpose: rounded friendly cards, gradients used as decoration, emoji icons, side-stripe accents, and any flashing effect.

**Key Characteristics:**
- Near-black navy surfaces with one accent per client (world).
- Cut corners instead of rounded corners on every framed element.
- Monospace for anything the player types, reads from a guard, or enters on the keypad.
- Glow only on live state; motion uses transform and opacity only.

## Colors

A night console: three navy surfaces, two steel text tones, and saturated neon used sparingly for state and the current world's accent.

### Primary
- **Breach Cyan** (#3EE6FF): World 1 accent, primary buttons, focus of attention, the title glow. Text on it is Ink.
- **Intrusion Magenta** (#FF6BDB): the player's own messages and secondary accents.

### Per-world accents
Each client swaps `--accent` and `--accent-2` (set in `src/config/theme.ts`): Pixelwave cyan and magenta, Nova Bank **Ledger Gold** (#FFCB52) and cyan, Museum **Gallery Violet** (#BE98FF) and **Warning Amber** (#FFB54D), Orbital **Orbital Ice** (#8EC5FF) and **Hull White** (#F4F8FF), Cipher Labs **Denied Red** (#FF6673) and magenta.

### State
- **Open Lime** (#A8FF5A): success only; the vault-open title and the light behind the opened door.
- **Denied Red** (#FF6673): wrong guesses, blocked messages, danger buttons.
- **Warning Amber** (#FFB54D): a suspicious guard.

### Neutral
- **Night Navy** (#060A16): page background.
- **Panel Navy** (#0B1222) and **Raised Navy** (#111B31): panels, dialogs, message bubbles.
- **Signal White** (#E8F1FF): body text. **Dim Steel** (#A6B8D2): secondary text. **Faint Steel** (#8295B2): placeholders and quiet notes.
- **Hairline** (#22324C): dividers and panel borders. **Wire** (#5A7699): input borders and locked nodes (3:1 against every surface).
- **Ink** (#04121A): text on filled neon buttons.

**The Checked Pair Rule.** Every text colour above passes 4.5:1 on all three navy surfaces, and Ink passes 4.5:1 on every filled accent. `tests/unit/contrast.test.ts` enforces this; a new colour goes into `contrastPairs` before it ships.

**The Live Glow Rule.** Glow (`text-shadow` or `drop-shadow` in the accent at 0.35 to 0.55 alpha) marks something live. If it is not current, open, or speaking, it does not glow.

## Typography

**UI font:** Chakra Petch (400 to 700, self-hosted woff2), a squared technical sans that reads as hardware without becoming a costume.
**Terminal font:** JetBrains Mono (variable 100 to 800, self-hosted), for chat, the composer, the keypad, chips and buttons.

### Hierarchy
- **Display** (700, clamp 2.5rem to 5.25rem, line-height 0.95, uppercase): the game title on the title screen only.
- **Headline** (700, clamp 1.875rem to 2.75rem): screen titles such as Contracts, the world intro and boss phase cards.
- **Title** (700, clamp 1.375rem to 1.75rem): world names and briefing headings.
- **Body** (400, 1rem, line-height 1.5): briefings, About, settings. Long text keeps a measure under about 70ch.
- **Terminal** (400, 0.9375rem, line-height 1.6): every guard and player message, `pre-wrap`.
- **Label** (600, 0.8125rem, 0.06em tracking, uppercase): speaker names and small section labels in the terminal face.

**The Typed Text Rule.** Anything typed by the player or a guard, and anything entered on the keypad, is set in the terminal face. UI prose is never set in mono paragraphs.

## Layout

One column on phones, with a bottom tab bar on the map screens and a keypad sheet that opens from a bar above the composer. From 760px a top navigation bar replaces the tab bar. The hack screen becomes two columns when wide: chat on the left, a fixed vault panel (22rem to 27rem) on the right with the dial, keypad and star targets.

Spacing follows the `s1` to `s8` scale (0.25rem to 4rem); panels pad at `s5`. Breakpoints in use: 459px, 479px, 599px and 760px. Safe-area insets (`--safe-t/r/b/l`) pad the shell, and the composer stays above the on-screen keyboard. Every control is at least 44 by 44px on touch screens. Layout reflows without sideways scrolling at 320px and at 200% zoom.

## Elevation & Depth

Flat, with tonal layering. Depth comes from the three navy surfaces, 1px hairline borders and the dialog backdrop (Night Navy at 0.82), not from drop shadows. The only shadows are inset accent bars on the active tab (`inset 0 2px 0` and `inset 0 -2px 0` in the accent) and glow on live elements.

**The No Lift Rule.** Panels do not float. If something needs to stand out, give it the accent border or the raised surface, not a shadow.

## Shapes

Square corners everywhere (radius 0). Framed elements use a cut corner instead: buttons cut two opposite corners (`--cut` 10px, 12px on large buttons), panels and dialogs cut the top-right corner (`--cut` 14px) and draw a 1.5px accent line across the cut. Map nodes are hexagons; the current node gets a hexagon ring 9px outside it. Guards are circular abstract sigils built from rings, ticks and a glowing core.

## Components

**Buttons: terminal commands.** Mono text, often with a `>` prompt. Primary is a filled accent with Ink text and turns Hull White on hover. Ghost is a 1px accent outline over Panel Navy that tints on hover. Quiet is plain dim text that takes the accent on hover. Danger is the ghost shape in Denied Red. Disabled drops to 0.45 opacity. Focus shows a 2px Hull White outline offset 4px.

**Chips: readouts.** Stars, coins and the message counter in a 1px hairline box with tabular figures and a coloured icon. On phones in the hack header they lose the box to save width.

**Messages: transcript lines.** The guard's lines sit left in a Panel Navy box with an accent border at 0.35 alpha and the guard's designation above in the accent. The player's lines sit right with a magenta border and a `YOU` label. Messages stopped by a defense sit centred under a Denied Red label. Replies are announced through a polite live region.

**Composer.** A self-sizing textarea (44px minimum, 8.5rem maximum) with a Wire border that turns accent on focus, a send button with the same cut shape, and a character counter.

**Vault keypad (signature).** A dial that swings open on success, a mono display in near-black (#02050C) showing underscores per letter, a 7-column A to Z grid with del and clr, a full-width enter button, guesses left, and the star targets. On phones it lives in a bottom sheet.

**Map nodes (signature).** Hexagons on a dashed path; done nodes are tinted and show their stars, locked nodes are Wire with a lock, the boss node is larger in the second accent.

**Guard sigil (signature).** Abstract shapes in one of nine sigil colours. The sigil breathes slowly while the guard waits and pulses when it answers. Guards have no mood: they never get suspicious or alarmed.

## Do's and Don'ts

### Do:
- **Do** take colours from `src/config/theme.ts`; the CSS variables are generated from it.
- **Do** use the cut corner (`--cut`) for any new framed element, and radius 0.
- **Do** set chat, keypad and typed text in JetBrains Mono, and everything else in Chakra Petch.
- **Do** keep every interactive target at 44px or more and keep the 2px Hull White focus outline.
- **Do** animate only `transform` and `opacity`, and check the result with reduced motion on (`data-rm="1"`).
- **Do** keep rules, message limits, settings and error text plain, even where the label around it is cryptic.

### Don't:
- **Don't** add rounded corners, drop shadows or decorative gradients.
- **Don't** make anything flash; the denied glitch moves in four steps and never blinks.
- **Don't** use colour alone for state: denied, success and the clue marks (fits, doubt, against) also change text or shape.
- **Don't** draw faces or characters; guards stay abstract sigils.
- **Don't** add a new text colour without adding it to `contrastPairs`.
