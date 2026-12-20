---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: []
---

# Surface brief: game UI (all screens)

Scope: title, level map, world intro, briefing, hack screen (chat, sigil, keypad, intel), vault-open sequence, dossier, about, settings, offline state.
Mode: Experience (the player is inside the game; chrome recedes, the guard and the vault lead).
Audience and job: see PRODUCT.md. Phone sessions are short and thumb-driven; laptop sessions are keyboard-driven.
Constraints: WCAG 2.2 AA, no faces, no flashing over 3/s, reduce motion, 44px targets, safe areas, keyboard never covers the chat input.

## Direction contract

THESIS: Every screen is a live, intercepted line into a vault. The guard is a sigil that breathes with the conversation and the vault door is the reward you can see the whole time. It refuses the category default of a chat app with a neon border.

OWN-WORLD: Near-black navy ground with a faint cyan grid and slow scanlines. Cyan carries lines, focus and primary actions; magenta marks the player and intel; lime only for success; red only for denied and alarm. Each client tints the accent (Pixelwave cyan, Nova Bank gold, Museum violet with amber, Orbital ice blue with white, the final vault red). Panels are hairline-bordered with one chamfered corner. Chakra Petch sets every UI word; JetBrains Mono sets the chat, the keypad and readouts.

STORY: The player opens a transmission, picks a contract, reads a guard's file, talks the guard into a slip, types the word into the keypad and watches the door spin open, then learns the real weakness behind it.

FIRST VIEWPORT: Title: a large vault door drawn in rings and ticks, slowly turning, filling the centre; the game name set large across its lower edge; the one-line lede and the "> initiate breach" button directly under it; a cycling loading line in mono below. Hack screen on laptop: chat column left, vault panel right with the door, keypad and star targets; on phone: sigil and status pinned top, chat fills, keypad button pinned above the input.

FORM: seed: none (pinned) "sleek hacker/neon. Dark background (near-black navy), glowing cyan as primary, magenta as accent, lime for success, red for denied. Fonts: a clean sans-serif for the UI, a monospace terminal font for chat and the keypad. Subtle effects: soft glow, scanlines, a light grid background, a little glitch on denied." (GAME_DESIGN.md Section 11, plus the key-screens list in the same section)

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
