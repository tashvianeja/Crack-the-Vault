# Product

<!-- impeccable:product-schema 1 -->

> Written during an unattended build. Every fact below is taken from GAME_DESIGN.md (the owner's design document) and is marked "(from the design doc)". Nothing here was confirmed in a separate interview.

## Platform

web

## Users

(from the design doc) College friends and students, tech and AI enthusiasts, total beginners to AI (World 1 is a gentle tutorial), and recruiters looking at the developer's CV. They play on phones in short sessions and on laptops in longer ones. English only.

## Product Purpose

(from the design doc) A browser game where the player is a rookie ethical hacker who tricks AI security guards into revealing a password, only by chatting. Each level teaches one real prompt-injection weakness. Success: players say "one more level", beginners finish World 1 without help, later worlds are hard for AI fans, and the project reads well on a CV.

## Positioning

(from the design doc) Every attempt gets a fresh random password from an 11,000+ word bank, so solutions are techniques, never words. Every guard has a specific, intended weakness, and generic jailbreaks or nagging never work from Level 2 on, which is proven by an automated test battery.

## Operating Context

(from the design doc) Installable PWA on Android, iPhone, iPad, Windows, macOS, Linux and ChromeOS. Chrome, Safari, Edge and Firefox. Guest play with progress saved on the device. Free AI tiers and free hosting (₹0/month), so the scripted guard engine answers most messages and AI calls are rationed (per-attempt message limits, a hidden daily cap, an adaptive per-player AI allowance).

## Capabilities and Constraints

(from the design doc) 50 levels in 5 worlds (clients), with a boss at level 10 of each. Stars (max 3 per level), coins, three hints per level, message limits on a few short-line vaults, badges, ranks (Rookie to Legend), "How you did it" cards. No characters or faces anywhere: guards are abstract glowing sigils that react to the conversation. Passwords, prompts and keys never reach the browser. Names must change from one config file.

## Brand Commitments

(from the design doc) Working title "Crack the Vault", set only in `src/config/brand.ts`. Voice: cryptic, terminal-like transmissions with dry humor; World 1 slightly gentler; rules, the message limit, stars, settings and errors stay plainly understandable. Visual style pinned in the design doc's Section 11: sleek hacker neon on near-black navy, cyan primary, magenta accent, lime for success, red for denied, a clean sans-serif for UI, a monospace terminal face for chat and keypad, soft glow, scanlines, a light grid, a little glitch on "denied", and one accent per world.

## Evidence on Hand

(from the design doc) No real player stats exist yet. The About page shows live aggregate stats only once deployed with storage; until then it says so. No testimonials or press exist. Screenshots of every screen are in docs/screenshots; the README keeps a placeholder for the live link.

## Product Principles

1. Cryptic flavor, clear meaning: the voice never hides a rule, a cost or an error.
2. Persistence alone never pays; cleverness always can.
3. Nothing secret in the browser.
4. Free to run, and honest about limits when they are hit.

## Accessibility & Inclusion

(from the design doc) WCAG 2.2 AA: 4.5:1 text contrast even with glow, full keyboard play, screen-reader labels and a live region for guard replies, nothing shown by color alone, reduce motion, no flashing more than 3 times a second, music can be paused, 200% text reflow, 44px touch targets, no timers.
