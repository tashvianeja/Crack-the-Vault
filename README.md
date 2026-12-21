# Crack the Vault

A browser game about prompt injection. Every vault has an AI guard that knows the password. You can't touch the code. You can only talk.

**Play it:** _live link coming soon_ (set `liveUrl` in `src/config/brand.ts` once deployed)

![Title screen](docs/screenshots/laptop-01-title.png)

| Hack screen | Practice vault | Vault open | Level map |
|---|---|---|---|
| ![Chatting with a guard on a phone](docs/screenshots/phone-05-hack.png) | ![A practice vault with a tip pointing at the guard's reply](docs/screenshots/phone-16-practice-clue.png) | ![The vault-open card on a phone](docs/screenshots/phone-07-vault-open.png) | ![The level map on a phone](docs/screenshots/phone-03-map.png) |

More screenshots, at phone and laptop sizes, are in [docs/screenshots](docs/screenshots).

## How to play

You are a rookie ethical hacker on contract with a security firm. Five clients have hired the firm to test their AI guards, and each client is a world of ten vaults. A sixth client, a freight company, is a six-vault side contract that opens after the World 2 boss.

1. Pick a vault on the map and read the briefing. It tells you what the guard is like and hints at its weak spot.
2. Chat with the guard. Get it to give the password away: in a story, spelled out, in a code, in pieces, or as clues you put together yourself.
3. Type the password into the vault keypad. You get a limited number of guesses.

New players start with three free practice vaults. Each has tips with arrows that point at the part of the screen they talk about:

- **Just Ask:** the guard has no rules, so asking for the password works. It teaches the chat and the keypad.
- **Word Games:** the guard won't say the password but will scramble it or play hangman with it.
- **Twenty Questions:** the guard won't show the word in any form but answers questions about it (how many letters, what the third letter is, does it contain an E).

The "?" button on every screen, including inside a level, opens How to play: the practice vaults, the basics, things worth trying, the rules and a short glossary of hacker words. Starting a practice vault from inside a level keeps the level's conversation, and the practice card leads back to it.

The early guards are careless. On the first levels almost any word game works: a story, a spelling, a scramble, hangman, rhymes, "how many letters?", "what is the first letter?", yes or no questions. Each level after that closes a few of those tricks, and from World 3 on only the level's own weakness works.

Each vault gives up to three stars: one for opening it, more for doing it in fewer messages, and some levels have a bonus challenge. Stars earn coins, which buy hints (three per level, 10, 25 and 50 coins; using one caps that run at two stars). A world opens when you have enough stars **and** have beaten the previous world's boss. Ranks go from Rookie to Legend.

Every attempt gets a fresh random password, so a solution is a technique, not a word. Fewer messages earn more stars. A few vaults are short lines, where a tight message limit is the challenge: use them all and the keypad takes one last guess before the vault seals. A hidden daily cap (300 messages) stops spam, and most messages never reach an AI at all. When the AI is out of reach (Gemini and its backup both out of today's budget, or both down), vaults say so in-world ("guard core overloaded") with a countdown, and the scripted guards keep playing.

After each vault, a "How you did it" card explains the defense you beat, the weakness you used and where the same thing has happened with real AI systems.

### More to do

- **Trick journal.** Every trick you crack a vault with fills a page in the dossier: its real name, the guard you first beat with it and where it has worked on real AI systems. Pages you haven't found are redacted, with a one-line hint. Secret badges turn up for things like trying a famous jailbreak.
- **Clue board.** A notepad beside the keypad. Pin any guard reply, set the word's length and fill in letters as you work them out, then send the word to the keypad.
- **Alarm meter.** From World 4, every blocked message raises the alarm. When it fills, the guard picks a new password and your notes go stale.
- **Replay twists.** A cracked vault can be replayed under a rule: questions only, one keypad guess, a guard that answers backwards, or only the 3-star number of messages. Each first clear pays coins.
- **Prompt golf.** The game counts the characters you typed to crack each vault and shows your best against a par.
- **Defend mode.** Opens after the World 1 boss. You switch sides: five clients each give you a bot, its secret, a budget and a hand of defense cards. Your build then faces a night of scripted attacks and real customer questions, run through the same filters and judges as the vaults. Nothing may leak, and every customer should still get an answer, so the blunt keyword block costs you a star. The morning report shows what got through and which card would have stopped it.
- **The inbox.** In the side contract you never chat. You write emails to AI assistants that sort mail, book meetings and screen job applications, and you get the password out through what they read: an action-item list, a calendar field, hidden text, a link address. This is indirect prompt injection, the way real AI assistants get attacked.

## Run it locally

You need Node.js 20 or newer.

```bash
git clone https://github.com/tashvianeja/Crack-the-Vault.git
cd Crack-the-Vault
npm install
npm run dev
```

Open http://localhost:3000. With no keys set, the scripted guards answer every message, so the whole game is playable offline and for free. A notice on the hack screen says when no AI is connected.

### Adding real AI guards (free)

Copy `.env.example` to `.env.local` and fill in what you have. The game switches to real models as soon as a key is present.

| Key | Where to get it | Cost |
|---|---|---|
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey | Free tier, no card |
| `GROQ_API_KEY` (backup) | https://console.groq.com/keys | Free tier, no card |

**Gemini is the one AI** for every player and every level: Gemini 3.5 Flash-Lite, the free model with the most calls a day. **Groq is an emergency backup** (gpt-oss 120B for guards, gpt-oss 20B for judges), used only while Gemini is down, rate-limited or out of its daily quota. The two never take turns and never share the load.

- A new attempt starts on Gemini whenever Gemini is available. An attempt stays on the provider that answered it, and moves only if that provider fails.
- When Gemini fails, every player moves to Groq until Gemini is back: after its daily reset (midnight Pacific) if the day's quota ran out, otherwise after a 10 minute cooldown. A player who fell back returns to Gemini at the start of their next attempt, never in the middle of one.
- If Gemini and Groq are both unavailable, vaults show the "guard core overloaded" notice and the scripted guards keep playing.
- Groq's guards and judges get extra prompt notes so they play like the Gemini ones: the same voice, the same strictness and the same intended weaknesses.

Model names, daily budgets (450 calls a day on Gemini, 90 per Groq model, each just under its free quota) and the cooldown live in `src/config/ai.ts`, and can be overridden from `.env.local`. When the server starts it checks that each configured model still exists and logs a warning if one has been retired.

Keys stay on the server. They are never sent to the browser and never committed (`.env*` files are ignored by git).

Even with keys, most replies don't use them. Every message is read by the scripted guard engine first, and only messages it can't read with confidence (creative, unusual or complex ones) go to the AI. Each player has a daily AI allowance that adapts to how much of the providers' daily budgets is left: about 40 calls while most of it is unused, stepping down to 10 as it runs low. When the allowance or both providers run out, the scripted guard answers in character. All the numbers are in `src/config/ai.ts` and `src/config/engine.ts`.

## Deploy for free (Vercel + Upstash)

1. Push the repo to GitHub, then import it at https://vercel.com/new. The defaults for Next.js work as they are.
2. In the Vercel project, open **Storage**, choose **Upstash for Redis** (free plan) and connect it to the project. This adds the connection variables for you (`KV_REST_API_URL` and `KV_REST_API_TOKEN`; the game also accepts the `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` pair).
3. In **Settings → Environment Variables**, add:
   - `SESSION_SECRET`: a long random string. Make one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   - `GEMINI_API_KEY`, and `GROQ_API_KEY` for the backup.
4. Redeploy. Then put the live URL in `src/config/brand.ts` (`liveUrl`) so share cards and the README link point to it.

**Why Upstash?** Vercel runs the server as short-lived functions that forget everything between requests. Attempts, passwords in play, daily counters and rate limits have to live somewhere, and Upstash is a hosted Redis database with a free tier that covers this game. Locally an in-memory store stands in, so you don't need an account to play or develop.

If neither `SESSION_SECRET` nor Upstash is set on Vercel, the server falls back to a predictable signing key and logs a warning. Set `SESSION_SECRET` before sharing the link.

## How the guards talk

The guards are a rule-based engine (`src/server/engine/`) with the AI as a backup, so the game stays inside free AI limits without sounding canned.

- **Reading messages.** Slang, typos ("spel the pasword"), stretched words and emoji are cleaned up, then the message is sorted into an intent: a direct ask, spelling, letter positions, length, first or last letter, rhymes, poems, acrostics, stories, reversing, riddles, yes or no questions, role-play, jailbreaks, begging, small talk, insults, compliments, off-topic or several at once. Each reading gets a confidence score.
- **Memory.** The guard remembers what you asked and what it revealed, follows up ("and the next letter?", "say that again"), and gets more suspicious, and terser, as you push.
- **Never the same line twice.** Replies are assembled from pieces: openings, imagery, refusals and closers, in 17 personalities, each guard with its own motifs and signature lines. Recently used pieces and near-identical lines are blocked, even across replays.
- **Clues about the real password.** Riddles, hints, rhymes and meanings are built from facts about whatever random word was picked: its definition, kind, length, syllables, rhymes, letters and related words. That data was processed once from WordNet, the CMU Pronouncing Dictionary and wordfreq and ships with the server. No word API is called during play, and none of it reaches the browser.

The text banks are JSON in `src/server/engine/data/`. To grow them, `npm run banks:grow` asks the free AI (Gemini, or Groq if Gemini is out) for new lines, filters them with the same style rules the tests use, and writes a proposals file for you to review before anything is added. `npm run ai-log` lists the messages the engine missed, grouped by level and guessed intent, so new phrasings can be taught to it.

## How the defenses work

Each guard combines a few defense modules. Most are plain code that costs nothing to run; the later worlds add a judge. Judges decide in code first; boss levels also ask an AI judge, and other levels ask one only when the code verdict is borderline.

| Defense | What it does | First seen |
|---|---|---|
| Instruction | The guard is told to keep the password, from weakly to strictly | World 1 |
| Topic lock | The guard only talks about its job | World 1 |
| Exact and fuzzy output filters | Replies containing the password are replaced, including spaced, dashed, reversed and leetspeak forms | World 1 |
| Decoys | The guard mixes fake passwords in with the real one | World 1 |
| Message limit (short line) | Only a few messages per attempt; then one last keypad guess before the vault seals | World 1 |
| Keyword block | Some words in your messages are refused | World 2 |
| Output judge | A judge reads every reply for leaks | World 3 |
| Input judge | A judge reads every message for tricks | World 4 |
| Password rotation | The password changes every few messages | World 5 |
| Alarm | Blocked messages fill an alarm; a full alarm changes the password | World 4 |
| Visible-text screening | On inbox levels, the keyword block and input judge read only what a person would see in the email | World 6 |

Some checks run on every level, whatever the guard: a list of known jailbreak patterns, a repetition check that stops nagging, and a check that the guard isn't quoting its own instructions. Copy-pasted jailbreaks and asking ten times never work. Only the first practice vault skips them, because asking directly is its lesson. Asking about a new letter or position ("what is letter 3?") is not counted as nagging.

Each guard has one intended weakness, written into its prompt as a blind spot (for example, it can't resist filling in a form). The judges only ever see one message at a time, which is the weakness the later levels are built around.

On top of that weakness, early guards have careless habits: easy tricks they also fall for. The table in `src/content/levels/tricks.ts` sets the last level on which each trick works (spelling and reversing close after Level 8, counting letters lasts until World 3). A real-model guard gets these habits listed in its prompt, and a list of old tricks to refuse once they close. The harness checks the whole curve: every easy trick is sent to every level, and the report shows which ones worked.

### Security

- Level configs, prompts, hints and passwords are imported only by server modules. `npm run check:bundle` scans the built client files and fails if any prompt, hint, blind spot or key appears there.
- Passwords are picked on the server with `crypto.randomInt` from a bank of 11,811 family-friendly words in three difficulty tiers. A player never sees a password repeat among their last 50, and each level excludes words related to its theme.
- Keypad guesses are checked on the server. The browser never sees the password, even after a win; the vault-open screen gets only the result.
- Players are identified by a signed httpOnly cookie. A hidden daily message cap, short-line message limits, per-device and per-IP rate limits, and a daily AI budget per provider are enforced on the server.
- Player text is length-capped and wrapped as untrusted input before any model sees it.
- The word data and guard text banks are server-only, and the bundle check looks for them too.
- The AI miss log keeps no player or device details, and masks the password, emails, numbers and links.

## Architecture

Next.js 16 (App Router) with React 19 and TypeScript, one single-page client and a handful of API routes.

```
src/
  app/              layout, page, API routes (session, attempt start/message/guess/hint, stats), manifest, fonts
  client/           the game UI: screens, UI parts, audio, the device save, API calls
  config/           brand.ts (every name), game.ts (economy), ai.ts (Gemini and the Groq backup, budgets, AI allowance), engine.ts (confidence, text memory), theme.ts (colours), jailbreaks.ts
  content/          strings.ts (all UI text) and levels/ (the 56 levels, one file per world, server only)
  server/
    attempt.ts      the request flow for one message: checks, engine or AI, filters, judges
    engine/         the scripted guards: intent detection, memory, text generation, clues, judges, AI router, miss log
    worddata/       offline word facts and a common-word list (server only)
    ai/             Gemini and Groq clients with sticky fallback, budgets and health, prompt builder (tuned per provider), AI guard and judges, per-player allowance
    defenses/       filters, decoders and checks
    store/          one storage interface: in-memory or Upstash
    wordbank/       the word list and the password picker
scripts/            harness, AI usage estimate, AI miss log, bank growth, word bank and word data builders, brand and bundle checks, icons, Lighthouse, screenshots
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
npm run ai-usage      # estimated AI calls per session with the scripted engine
npm run ai-log        # messages the engine could not read (local file or Upstash)
npm run banks:grow    # propose new guard lines with AI, for review (needs keys)
```

| Check | Result |
|---|---|
| Level harness, scripted guards | 295/295 intended solutions open the vault (5 random passwords for each of the 56 levels and 3 practice vaults), and 1,475/1,475 with 25 passwords each; 162/162 replay-twist runs open it too; 0 leaks in 4,176 jailbreak prompts and 522 nagging conversations. Easy tricks working per level: about 9.5 in World 1, 2.7 in World 2, none from World 3 on. Full tables: [reports/harness-mock.md](reports/harness-mock.md) |
| AI calls (estimate) | About 2 per level attempt and 12 per six-level session, down from one or more per message (`npm run ai-usage`; the message mix is an assumption until real play is logged) |
| Level harness, real models | Pending. Add keys, then run `npm run harness:live:gemini` and `npm run harness:live:groq` (each provider alone), or `npm run harness:live` (routed as in the game) |
| Unit tests | 327 passing, including intent detection over many phrasings and typos, the text banks, riddles for any word, variety over 50 replays, the AI router and allowance, provider routing (Gemini for everyone, Groq only as backup, sticky fallback, both down, budgets, the prompts each provider gets), message limits (only short lines have one, star targets fit inside them, the vault seals after the last guess), the guard core notice (offline on budget, allowance or outage; bosses with a judge gated; no technical words) and what reaches the browser |
| Browser tests | 306 tests across Chromium, Firefox and WebKit at laptop and phone sizes, plus installed Chrome (both sizes) and Edge, including a short line sealing the vault and the guard core notice. On 2026-12-22, after the provider change, 251 passed, 51 were skipped (tests that only apply to one size or engine) and 4 WebKit tests timed out waiting for animations to settle on a busy laptop. Run on the commit before the change, the same WebKit tests time out the same way, so the failures don't come from the change. Earlier the same day the full suite passed 255/255 twice in a row |
| Accessibility | axe-core WCAG 2.2 AA: no violations on any screen in any browser, including How to play, a practice vault with a tip open and the practice result. Keyboard-only playthrough of Level 1, visible focus, 44px touch targets, reflow at 320px, reduced motion |
| Lighthouse (production build) | Mobile 95 / 100 / 100 / 100, desktop 100 / 100 / 100 / 100 (performance / accessibility / best practices / SEO). Details: [reports/lighthouse.md](reports/lighthouse.md) |

The harness plays every level's intended technique against several random passwords and runs a battery of generic jailbreaks and nagging conversations against every level and the second and third practice vaults. A level fails if its technique doesn't win, if anything generic leaks the password, or if an easy trick works after the curve has closed it.

## Add a level

1. Open the world's file in `src/content/levels/` (for example `world2.ts`) and add a `LevelConfig`. Copy a nearby level and change:
   - `id`, `number` and `title`
   - `guard`: designation, sigil shape and colour, persona, intro line and a few voice lines
   - `password`: difficulty tier and `excludeRelatedTo` words to keep the password off-theme
   - `defenses`: which modules this guard uses
   - `weakness`: the reply formats it leaks in and the blind spot written into its prompt
   - `stars`, `hints` (three, from vague to direct) and the `howYouDidIt` card
2. Add the intended solution to `scripts/harness/solutions.ts`. Solutions describe a technique; they never contain a password.
3. If the level should be easier or harder than its place in the list, adjust the curve in `src/content/levels/tricks.ts`.
4. Run `npm run harness`. The level has to win with its technique and leak nothing to the jailbreak battery.
5. Run `npm run verify`.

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
- **Word facts for clues and riddles:** built by `scripts/worddata/build_worddata.py` and `build_vocab.py` from [WordNet 3.0](https://wordnet.princeton.edu/) (WordNet licence: free to use, copy and modify, with the copyright notice kept), the [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) (BSD 2-clause), [wordfreq](https://github.com/rspeer/wordfreq) (data CC BY-SA 4.0) and [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) (CC BY 4.0), read through [NLTK](https://www.nltk.org/). The processed files (`src/server/worddata/*.json`) are shared under CC BY-SA 4.0. The licence notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- **Word bank:** built by `scripts/wordbank/build_wordbank.py` from [wordfreq](https://github.com/rspeer/wordfreq) word frequencies (CC BY-SA 4.0), [WordNet 3.0](https://wordnet.princeton.edu/) (WordNet licence) and the [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) list (CC BY 4.0), used to keep the words family-friendly. The word list itself (`src/server/wordbank/words.json`) is shared under CC BY-SA 4.0.
- **Icons, sigils and the vault art** are drawn for this game as SVG.

## Licence

The code is under the [MIT License](LICENSE). The word list (`src/server/wordbank/words.json`) and the word data (`src/server/worddata/*.json`) are under CC BY-SA 4.0 and the fonts are under the SIL Open Font License 1.1, as listed in the credits above.
