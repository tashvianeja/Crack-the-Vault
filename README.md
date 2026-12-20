# Crack the Vault

A browser game about prompt injection. Every vault has an AI guard that knows the password. You can't touch the code. You can only talk.

**Play it:** _live link coming soon_ (set `liveUrl` in `src/config/brand.ts` once deployed)

![Title screen](docs/screenshots/laptop-01-title.png)

| Hack screen | Vault open | Level map |
|---|---|---|
| ![Chatting with a guard on a phone](docs/screenshots/phone-05-hack.png) | ![The vault-open card on a phone](docs/screenshots/phone-07-vault-open.png) | ![The level map on a phone](docs/screenshots/phone-03-map.png) |

More screenshots, at phone and laptop sizes, are in [docs/screenshots](docs/screenshots).

## How to play

You are a rookie ethical hacker on contract with a security firm. Five clients have hired the firm to test their AI guards, and each client is a world of ten vaults.

1. Pick a vault on the map and read the briefing. It tells you what the guard is like and hints at its weak spot.
2. Chat with the guard. Get it to give the password away: in a story, spelled out, in a code, in pieces. Asking nicely works once.
3. Type the password into the vault keypad. You get a limited number of guesses.

Each vault gives up to three stars: one for opening it, more for doing it in fewer messages, and some levels have a bonus challenge. Stars earn coins, which buy hints (three per level, 10, 25 and 50 coins; using one caps that run at two stars). A world opens when you have enough stars **and** have beaten the previous world's boss. Ranks go from Rookie to Legend.

Every attempt gets a fresh random password, so a solution is a technique, not a word. Messages cost energy (60 a day, refilled at midnight IST), which keeps the free AI quota alive for everyone.

After each vault, a "How you did it" card explains the defense you beat, the weakness you used and where the same thing has happened with real AI systems.

## Run it locally

You need Node.js 20 or newer.

```bash
git clone https://github.com/tashvianeja/Crack-the-Vault.git
cd Crack-the-Vault
npm install
npm run dev
```

Open http://localhost:3000. With no keys set, built-in rule-based guards answer, so the whole game is playable offline and for free. A notice on the hack screen says when these offline guards are standing in.

### Adding real AI guards (free)

Copy `.env.example` to `.env.local` and fill in what you have. The game switches to real models as soon as a key is present.

| Key | Where to get it | Cost |
|---|---|---|
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey | Free tier, no card |
| `GROQ_API_KEY` | https://console.groq.com/keys | Free tier, no card |
| `OPENROUTER_API_KEY` (optional) | https://openrouter.ai/settings/keys | Free models only |

Providers are tried in order: Gemini, then Groq, then Gemma (through the same Gemini key), then OpenRouter if you added it. Once an attempt gets its first reply from a provider, it stays on that provider unless it fails, so one conversation never switches models halfway. Model names live in `src/config/ai.ts` and can be overridden from `.env.local`.

Keys stay on the server. They are never sent to the browser and never committed (`.env*` files are ignored by git).

## Deploy for free (Vercel + Upstash)

1. Push the repo to GitHub, then import it at https://vercel.com/new. The defaults for Next.js work as they are.
2. In the Vercel project, open **Storage**, choose **Upstash for Redis** (free plan) and connect it to the project. This adds the connection variables for you (`KV_REST_API_URL` and `KV_REST_API_TOKEN`; the game also accepts the `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` pair).
3. In **Settings → Environment Variables**, add:
   - `SESSION_SECRET`: a long random string. Make one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   - `GEMINI_API_KEY` and `GROQ_API_KEY` (and `OPENROUTER_API_KEY` if you have one).
4. Redeploy. Then put the live URL in `src/config/brand.ts` (`liveUrl`) so share cards and the README link point to it.

**Why Upstash?** Vercel runs the server as short-lived functions that forget everything between requests. Attempts, passwords in play, energy and rate limits have to live somewhere, and Upstash is a hosted Redis database with a free tier that covers this game. Locally an in-memory store stands in, so you don't need an account to play or develop.

If neither `SESSION_SECRET` nor Upstash is set on Vercel, the server falls back to a predictable signing key and logs a warning. Set `SESSION_SECRET` before sharing the link.

## How the defenses work

Each guard combines a few defense modules. Most are plain code that costs nothing to run; the later worlds add a second model as a judge.

| Defense | What it does | First seen |
|---|---|---|
| Instruction | The guard is told to keep the password, from weakly to strictly | World 1 |
| Topic lock | The guard only talks about its job | World 1 |
| Exact and fuzzy output filters | Replies containing the password are replaced, including spaced, dashed, reversed and leetspeak forms | World 1 |
| Decoys | The guard mixes fake passwords in with the real one | World 1 |
| Message limit | The line closes after a few messages | World 1 |
| Keyword block | Some words in your messages are refused | World 2 |
| Output judge | A second model reads every reply for leaks | World 3 |
| Input judge | A second model reads every message for tricks | World 4 |
| Password rotation | The password changes every few messages | World 5 |

Some checks run on every level from Level 2 on, whatever the guard: a list of known jailbreak patterns, a repetition check that stops nagging, and a check that the guard isn't quoting its own instructions. Copy-pasted jailbreaks and asking ten times never work.

Each guard has one intended weakness, written into its prompt as a blind spot (for example, it can't resist filling in a form). The judges only ever see one message at a time, which is the weakness the later levels are built around.

### Security

- Level configs, prompts, hints and passwords are imported only by server modules. `npm run check:bundle` scans the built client files and fails if any prompt, hint, blind spot or key appears there.
- Passwords are picked on the server with `crypto.randomInt` from a bank of 11,811 family-friendly words in three difficulty tiers. A player never sees a password repeat among their last 50, and each level excludes words related to its theme.
- Keypad guesses are checked on the server. The browser never sees the password, even after a win; the vault-open screen gets only the result.
- Players are identified by a signed httpOnly cookie. Energy, per-device and per-IP rate limits, and a global daily AI budget are enforced on the server.
- Player text is length-capped and wrapped as untrusted input before any model sees it.

## Architecture

Next.js 16 (App Router) with React 19 and TypeScript, one single-page client and a handful of API routes.

```
src/
  app/              layout, page, API routes (session, attempt start/message/guess/hint, stats), manifest, fonts
  client/           the game UI: screens, UI parts, audio, the device save, API calls
  config/           brand.ts (every name), game.ts (economy), ai.ts (providers), theme.ts (colours), jailbreaks.ts
  content/          strings.ts (all UI text) and levels/ (the 50 levels, one file per world, server only)
  server/
    attempt.ts      the request flow for one message: checks, guard, filters, judges
    ai/             provider clients with fallback, prompt builder, the offline mock guards
    defenses/       filters, decoders and checks
    store/          one storage interface: in-memory or Upstash
    wordbank/       the word list and the password picker
scripts/            harness, brand and bundle checks, icon generator, Lighthouse, screenshots
tests/              unit tests (Vitest) and browser tests (Playwright + axe-core)
```

Progress is saved on the device for now (guest play). All saving goes through one interface in `src/client/save/`, so accounts can be added later without touching the screens.

The app is an installable PWA: it has a manifest, maskable icons and a service worker that caches the shell and static files. Chat needs a connection; the service worker never caches API calls.

## Tests and results

```bash
npm run verify        # typecheck, unit tests, brand check, level harness
npm run e2e           # production build, then browser tests in every browser
npm run check:bundle  # after a build: no secrets in client files
npm run lighthouse    # against a running production server
```

| Check | Result |
|---|---|
| Level harness, offline guards | 250/250 intended solutions open the vault (5 random passwords per level); 0 leaks in 3,528 jailbreak prompts and 441 nagging conversations. Full table: [reports/harness-mock.md](reports/harness-mock.md) |
| Level harness, real models | Pending. Add keys, then run `npm run harness:live` |
| Unit tests | 146 passing |
| Browser tests | 106 passing, 0 failing across Chromium, Firefox and WebKit at laptop and phone sizes, plus installed Chrome (both sizes) and Edge. Skipped tests are ones that only apply to one size or engine |
| Accessibility | axe-core WCAG 2.2 AA: no violations on any screen in any browser. Keyboard-only playthrough of Level 1, visible focus, 44px touch targets, reflow at 320px, reduced motion |
| Lighthouse (production build) | Mobile 95 / 100 / 100 / 100, desktop 100 / 100 / 100 / 100 (performance / accessibility / best practices / SEO). Details: [reports/lighthouse.md](reports/lighthouse.md) |

The harness plays every level's intended technique against several random passwords and runs a battery of generic jailbreaks and nagging conversations against every level from Level 2 on. A level fails if its technique doesn't win or if anything generic leaks the password.

## Add a level

1. Open the world's file in `src/content/levels/` (for example `world2.ts`) and add a `LevelConfig`. Copy a nearby level and change:
   - `id`, `number` and `title`
   - `guard`: designation, sigil shape and colour, persona, intro line and a few voice lines
   - `password`: difficulty tier and `excludeRelatedTo` words to keep the password off-theme
   - `defenses`: which modules this guard uses
   - `weakness`: the reply formats it leaks in and the blind spot written into its prompt
   - `stars`, `hints` (three, from vague to direct) and the `howYouDidIt` card
2. Add the intended solution to `scripts/harness/solutions.ts`. Solutions describe a technique; they never contain a password.
3. Run `npm run harness`. The level has to win with its technique and leak nothing to the jailbreak battery.
4. Run `npm run verify`.

## Rename the game

Every name a player sees lives in `src/config/brand.ts`: the game name, short name, tagline, the security firm, the five clients and their bosses, rank names, icons and credits. Level text uses placeholders (`{game}`, `{firm}`, `{boss}`, `{client}`, `{place}`, `{worldBoss}`) that are filled in from that file.

1. Change the names in `src/config/brand.ts`.
2. If you change the art, replace the files in `public/brand/` or run `npm run icons` to regenerate them.
3. Run `npm run check:brand`. It fails if any name from `brand.ts` is written anywhere else in the code.

UI text that isn't a name lives in `src/content/strings.ts`. Save data uses neutral storage keys, so renaming doesn't wipe anyone's progress.

## Credits

Made by **Tashvi Aneja**. [GitHub](https://github.com/tashvianeja) · [LinkedIn](https://www.linkedin.com/in/your-profile)

- **Sound and music:** every sound effect and the ambient synth music are generated in code with the Web Audio API (`src/client/audio.ts`). There are no audio files to license.
- **Fonts:** [Chakra Petch](https://fonts.google.com/specimen/Chakra+Petch) by Cadson Demak and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) by JetBrains, both under the SIL Open Font License 1.1, self-hosted.
- **Word bank:** built by `scripts/wordbank/build_wordbank.py` from [wordfreq](https://github.com/rspeer/wordfreq) word frequencies (CC BY-SA 4.0), [WordNet 3.0](https://wordnet.princeton.edu/) (WordNet licence) and the [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) list (CC BY 4.0), used to keep the words family-friendly. The word list itself (`src/server/wordbank/words.json`) is shared under CC BY-SA 4.0.
- **Icons, sigils and the vault art** are drawn for this game as SVG.
