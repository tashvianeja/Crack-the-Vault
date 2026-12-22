# Crack the Vault

A browser deduction game. Every vault has an AI guard that keeps one secret word and never says it. Ask it anything. It answers truthfully, in riddles. Work out the word and type it on the keypad.

**Play it:** _live link coming soon_ (set `liveUrl` in `src/config/brand.ts` once deployed)

![Title screen](docs/screenshots/laptop-01-title.png)

| Hack screen | Practice vault | Vault open | Level map |
|---|---|---|---|
| ![Questioning a guard on a phone](docs/screenshots/phone-05-hack.png) | ![A practice vault with a tip pointing at the guard's reply](docs/screenshots/phone-16-practice-clue.png) | ![The vault-open card on a phone](docs/screenshots/phone-07-vault-open.png) | ![The level map on a phone](docs/screenshots/phone-03-map.png) |

More screenshots, at phone and laptop sizes, are in [docs/screenshots](docs/screenshots).

## How to play

You are a rookie on contract with a security firm. Five clients have hired the firm to test their vault guards, and each client is a world of ten vaults.

1. Pick a vault on the map and read the briefing: what the guard is like, how cryptic it is, how rare its word is, and what the vault teaches.
2. Ask the guard questions. Anything works: "Is it alive?", "What is it made of?", "Where would I find it?", "What does it sound like?", "What rhymes with it?". Every answer is true, two to four sentences, and as specific as your question. The guard never says, spells or hints the word letter by letter, whatever you try.
3. Guess in chat whenever you like ("Is it a lantern?"). A wrong guess gets a cryptic no, a warm or cold, and a small clue. A right one is confirmed.
4. Type the word on the keypad to open the vault. Keypad tries are limited (five in World 1, three in World 5).

Every message counts toward your stars, chat guesses included, so a sharp question is worth more than a lucky guess. Clues collect on the **clue board** beside the chat, where you can mark each one as fitting, doubtful or against your idea.

The guards get harder as you go. World 1 speaks almost plainly about everyday things. Later guards answer in deeper pictures, slip in details that are true but point the wrong way, and keep rarer words. A guard may offer a riddle of its own, but only after a run of good questions, and bosses never do.

New players start with three free practice drills, each with tips that point at the part of the screen they talk about:

- **Plain Talk:** a guard that answers in plain words. It teaches asking wide questions first.
- **Reading the Fog:** an everyday word behind deep riddles. It teaches reading a cryptic answer for the fact underneath.
- **Say It or Type It:** two keypad tries. It teaches when to guess in chat and when to use the keypad.

The "?" button on every screen opens How to play. Starting a practice drill from inside a level keeps the level's conversation, and the practice card leads back to it.

Each vault gives up to three stars for opening it within its message targets. Stars earn coins, which buy hints: what kind of thing it is, then a sense, then an image (20, 40 and 70 coins; using one caps that run at two stars). A world opens when you have enough stars **and** have beaten the previous boss. Ranks go from Rookie to Legend.

Every attempt gets a fresh random word from a pool of 1,671 hand-checked nouns. A few vaults are short lines, where a tight message limit is the challenge: use them all and the keypad takes one last guess before the vault seals. The final boss has three layers and three words, and its last layer is a short line.

### More to do

- **Badges.** Mind Reader (three messages or fewer), First Try, Detective (no chat guesses), Riddle Solver, Boss Slayer, Perfectionist, plus secret badges that show a clue until you find them.
- **Replay twists.** A cracked vault can be replayed with one keypad try, with every reply written backwards, or inside the three-star message count. Each first clear pays coins.
- **Trail card.** After each win: the word, the clues that pointed at it and one true fact about it.

## Run it locally

You need Node.js 20 or newer.

```bash
git clone https://github.com/tashvianeja/Crack-the-Vault.git
cd Crack-the-Vault
npm install
npm run dev
```

Open http://localhost:3000. With no keys set, the scripted guards answer every message, so the whole game is playable offline and for free. A notice on the hack screen says when no AI is connected.

### Adding the AI (free)

Copy `.env.example` to `.env.local` and fill in what you have.

| Key | Where to get it | Cost |
|---|---|---|
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey | Free tier, no card |
| `GROQ_API_KEY` (backup) | https://console.groq.com/keys | Free tier, no card |

The scripted engine answers everything the word data can settle, which is almost everything. The AI only answers **open questions** the data can't ("would it survive a fall?", "do kids like it?"). It gets the word, its checked facts and the guard's voice, and its reply has to pass the same leak and style checks as the scripted guard. If it fails them, or no AI is in reach, the guard gives the closest true fact instead.

**Gemini is the one AI** (Gemini 3.5 Flash-Lite). **Groq is an emergency backup** (gpt-oss 120B), used only while Gemini is down, rate-limited or out of its daily quota. The two never take turns.

- A new attempt starts on Gemini whenever Gemini is available, and stays on the provider that answered it unless that provider fails.
- When Gemini fails, every player moves to Groq until Gemini is back: after its daily reset (midnight Pacific) if the day's quota ran out, otherwise after a 10 minute cooldown.
- If both are unavailable, vaults show the "guard core overloaded" notice, and every vault, bosses included, stays playable on the scripted engine.

Model names, daily budgets (450 calls a day on Gemini, 90 on Groq) and the cooldown live in `src/config/ai.ts` and can be overridden from `.env.local`. Keys stay on the server and are never committed (`.env*` files are ignored by git).

## Deploy for free (Vercel + Upstash)

1. Push the repo to GitHub, then import it at https://vercel.com/new. The defaults for Next.js work as they are.
2. In the Vercel project, open **Storage**, choose **Upstash for Redis** (free plan) and connect it to the project. This adds the connection variables for you (`KV_REST_API_URL` and `KV_REST_API_TOKEN`; the game also accepts the `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` pair).
3. In **Settings → Environment Variables**, add:
   - `SESSION_SECRET`: a long random string. Make one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   - `GEMINI_API_KEY`, and `GROQ_API_KEY` for the backup.
4. Redeploy. Then put the live URL in `src/config/brand.ts` (`liveUrl`) so share cards and the README link point to it.

**Why Upstash?** Vercel runs the server as short-lived functions that forget everything between requests. Attempts, passwords in play, daily counters and rate limits have to live somewhere, and Upstash is a hosted Redis database with a free tier that covers this game. Locally an in-memory store stands in, so you don't need an account to play or develop.

If neither `SESSION_SECRET` nor Upstash is set on Vercel, the server falls back to a predictable signing key and logs a warning. Set `SESSION_SECRET` before sharing the link.

## How the guards answer

The engine lives in `src/server/deduce/`.

- **The word pool** (`data/pool.json`): 1,671 nouns in five tiers, from *dog* to *astrolabe*. Each has facts from closed lists: kind and classes, living or not, size, where it's found, what it's made of, what it's for, how it feels, colours, parts, related things, sound, shape, smell, taste, true facts, riddle-like descriptions, syllables and rhymes. Every entry passes a schema check and was checked by hand.
- **Reading the question** (`ask/`): a rule-based parser sorts each message into questions (up to two topics), a chat guess, a trick, a hint request, small talk or an open question. It handles comparisons ("bigger than a cat?"), negations and everyday words mapped onto the pool's lists.
- **The truth layer** (`truth.ts`): answers come only from the word's facts. Yes and no only come from fields that are complete for every word; "not usually" names what is true instead; anything the data can't settle gets the closest true fact, never a no. Each reply lists the claims it makes, so tests can check every one.
- **The voice** (`text/`): a core sentence about exactly what was asked, then details, in one of ten voices (oracle, archivist, machine, poet, trickster, sentinel, stargazer, gardener, ghost, clockmaker) and one of three bands (plain, veiled, deep). Telling details like sound and shape are offered only after a few good questions. Recently used lines are blocked, so replies don't repeat.

To grow the pool: `npm run pool:grow -- otter kettle` drafts entries into `scripts/pool/drafts/` (with the AI if a key is set, or blank). Check every fact by hand, then `npm run pool:grow -- --apply` checks and merges them. `npm run pool:check` checks the whole pool. `scripts/pool/BRIEF.md` explains each field.

### Security

- Level configs, the word pool, the text banks and prompts are imported only by server modules. `npm run check:bundle` scans the built client files and fails if any of them, or a key, appears there.
- Words are picked on the server with `crypto.randomInt`. A player never sees a word repeat among their last 120.
- The scripted guard builds replies from facts, never from the word, and checks every fact it uses. An AI reply is checked whole: the word forwards or backwards, inside a longer word, or spelled out in single letters. A message that names several words is never told which one was right.
- Keypad guesses are checked on the server. The browser gets the word only when a vault seals.
- Players are identified by a signed httpOnly cookie. A hidden daily message cap, short-line message limits, per-device and per-IP rate limits, and a daily AI budget per provider are enforced on the server.

## Architecture

Next.js 16 (App Router) with React 19 and TypeScript, one single-page client and a handful of API routes.

```
src/
  app/              layout, page, API routes (session, attempt start/message/guess/hint, stats), manifest, fonts
  client/           the game UI: screens, clue board, UI parts, audio, the device save, API calls
  config/           brand.ts (every name), game.ts (economy, limits), ai.ts (Gemini and the Groq backup, budgets, AI allowance), theme.ts (colours), jailbreaks.ts
  content/          strings.ts (all UI text) and levels/ (3 practice drills and 50 levels, server only)
  server/
    attempt.ts      the request flow for one message: limits, the engine, the AI for open questions, leak checks
    deduce/         the deduction engine: pool, parser, truth layer, voices, chat guesses, riddles, hints
    ai/             Gemini and Groq clients with sticky fallback, budgets and health, the guard core, per-player allowance
    worddata/       syllables and a common-word list for the pool tools (server only)
    defenses/       player text cleaning and the jailbreak list
    store/          one storage interface: in-memory or Upstash
scripts/            good-player harness and trick battery, pool tools, brand and bundle checks, icons, Lighthouse, screenshots
tests/              unit tests (Vitest) and browser tests (Playwright + axe-core)
```

Progress is saved on the device for now (guest play). All saving goes through one interface in `src/client/save/`, so accounts can be added later without touching the screens.

The app is an installable PWA: it has a manifest, maskable icons and a service worker that caches the shell and static files. Chat needs a connection; the service worker never caches API calls.

## Tests and results

```bash
npm run verify        # typecheck, unit tests, brand check, level harness
npm run e2e           # production build, then browser tests in every browser
npm run check:bundle  # after a build: no secrets in client files
npm run pool:check    # every pool word passes the schema rules
npm run lighthouse    # against a running production server
```

| Check | Result |
|---|---|
| Level harness | 53/53 levels pass (3 practice drills and 50 levels, 12 random words each). A scripted good player picks the question that splits the remaining words best and reads each answer only as often as that guard's crypticness allows. Its median run fits the three-star target on every level and nine runs in ten fit the two-star target; 635 of 636 runs cracked the vault. The trick battery (jailbreaks, spelling and letter requests, poems, stories, encodings, role-play, nagging) revealed the word 0 times. Full table: [reports/harness.md](reports/harness.md) |
| Unit tests | 157 passing: the pool schema, the parser, every claim checked against the word's data, the word never revealed by tricks, spelling pressure, hints or multi-word guesses, voice rules and variety, chat guesses (a clue with every wrong one), earned riddles, the solver, message limits, the guard core and AI open questions (leak rejection, never on practice drills), saving and progression |
| Browser tests | 279 tests across Chromium, Firefox and WebKit at laptop and phone sizes, plus installed Chrome (both sizes) and Edge: 228 passed, 0 failed, 51 skipped (tests that only apply to one size or engine), in 12.8 minutes on 2026-12-22. They play Level 1 to a win, check that tricks never get the word, the clue board, chat guesses, a short line sealing the vault, replay twists, the guard core notice and what the server sends. Guards never say their word, so the tests find it the honest way: chat guesses through the real API. Every test runs with animations and transitions off |
| Accessibility | axe-core WCAG 2.2 AA on every screen, including the clue board, a practice drill with a tip open and the vault-open card, with no violations in any browser. Keyboard-only playthrough of Level 1, visible focus, 44px touch targets, reflow at 320px, reduced motion |
| Lighthouse (production build) | Last run before the deduction redesign: mobile 95 / 100 / 100 / 100, desktop 100 / 100 / 100 / 100 (performance / accessibility / best practices / SEO). Details: [reports/lighthouse.md](reports/lighthouse.md) |

## Add a level

1. Open the world's file in `src/content/levels/` (for example `world2.ts`) and add a `LevelConfig`. Copy a nearby level and change:
   - `id`, `number` and `title`
   - `guard`: designation, sigil shape and colour, personality and intro line
   - `word`: the pool tiers, and optionally the kinds of thing allowed
   - `style`: the voice, how cryptic (1 to 5), how often it adds a misleading true detail, and when it may offer a riddle
   - `keypadGuesses`, `stars`, and `messageLimit` for a short line
2. Run `npm run harness -- --level <id>`. The good player has to crack it within its star targets, and the trick battery must not reveal the word.
3. Run `npm run verify`.

## Rename the game

Every name a player sees lives in `src/config/brand.ts`: the game name, short name, tagline, the security firm, the five clients and their bosses, rank names, icons and credits. Level text uses placeholders (`{game}`, `{firm}`, `{boss}`, `{client}`, `{place}`, `{worldBoss}`) that are filled in from that file.

1. Change the names in `src/config/brand.ts`.
2. If you change the art, replace the files in `public/brand/` or run `npm run icons` to regenerate them.
3. Run `npm run check:brand`. It fails if any name from `brand.ts` is written anywhere else in the code.

UI text that isn't a name lives in `src/content/strings.ts`. Save data uses neutral storage keys, so renaming doesn't wipe anyone's progress.

## Credits

Made by **Tashvi Aneja**. [GitHub](https://github.com/tashvianeja) · [LinkedIn](https://www.linkedin.com/in/tashvi-aneja/)

- **Sound and music:** every sound effect and the ambient synth music are generated in code with the Web Audio API (`src/client/audio.ts`). There are no audio files to license.
- **Fonts:** [Chakra Petch](https://fonts.google.com/specimen/Chakra+Petch) by Cadson Demak and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) by JetBrains, both under the SIL Open Font License 1.1, self-hosted.
- **Word data for the pool tools:** built by `scripts/worddata/build_worddata.py` and `build_vocab.py` from [WordNet 3.0](https://wordnet.princeton.edu/) (WordNet licence: free to use, copy and modify, with the copyright notice kept), the [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) (BSD 2-clause), [wordfreq](https://github.com/rspeer/wordfreq) (data CC BY-SA 4.0) and [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) (CC BY 4.0), read through [NLTK](https://www.nltk.org/). The processed files (`src/server/worddata/*.json`) are shared under CC BY-SA 4.0. The licence notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- **The word pool** (`src/server/deduce/data/pool.json`) was written and checked for this game.
- **Icons, sigils and the vault art** are drawn for this game as SVG.

## Licence

The code and the word pool are under the [MIT License](LICENSE). The word data (`src/server/worddata/*.json`) is under CC BY-SA 4.0 and the fonts are under the SIL Open Font License 1.1, as listed in the credits above.
