# Progress log

## Done

- [x] Project scaffold (Next.js 16, React 19, TypeScript 6), `.gitignore`, `.env.example`, `PLAN.md`
- [x] Brand config (`src/config/brand.ts`), UI strings (`src/content/strings.ts`), game config, AI provider config, jailbreak pattern list
- [x] Word bank: 11,811 family-friendly words (easy 3,103 / medium 3,721 / hard 4,987), built by `scripts/wordbank/build_wordbank.py`; radio-alphabet words are reserved so they never become passwords
- [x] Server storage behind one `KVStore` interface (in-memory locally, Upstash Redis in production)
- [x] Signed httpOnly session cookie, hidden daily message cap, per-device and per-IP rate limits, global daily AI budget
- [x] Every defense module from Section 7, plus the jailbreak, repetition and prompt-leak checks
- [x] AI provider layer with fallback (Gemini, Groq, Gemma, optional OpenRouter), sticky provider per attempt; the scripted engine answers everything when no keys are set
- [x] Attempt service and API routes for session, start, message, guess, hint, stats
- [x] All 50 levels in 5 worlds, including the three-phase final boss and its ending
- [x] UI: title, world intros, level map, briefing, hack screen with chat and keypad, vault-open card, dossier (profile, badges, ranks), settings, about
- [x] Device save behind one interface, stars, coins, hints, ranks, badges, world unlocks
- [x] Signal: a message limit per attempt, set per level; running out lands the trace (one last keypad entry), then the connection is lost and the level reboots with a new password. Daily energy is gone
- [x] Sigils that react to the guard's mood, animation with reduced-motion support, Web Audio sound effects and ambient music with separate volumes
- [x] PWA: manifest, generated icons (including maskable and Apple touch), service worker, offline shell
- [x] Difficulty curve: early guards fall for many easy tricks (story, spelling, scramble, hangman, rhymes, letter counts, single letters, yes or no questions, hints); each level closes a few, and from World 3 on only the level's own weakness works (`src/content/levels/tricks.ts`)
- [x] Three practice vaults (Just Ask, Word Games, Twenty Questions) with tips that point at the screen; free, no stars, always on the rule-based guards so they cost no AI quota
- [x] How to play: a page (#/help) and a panel behind a "?" button on every screen, including inside levels; practice can be started mid-level and leads back to it with the chat kept
- [x] New Level 1 (Autocomplete): the plain ask moved to practice vault 1
- [x] Level harness on the scripted engine: 295/295 intended solutions, 162/162 replay-twist runs, 0 leaks in 4,176 jailbreak prompts and 522 nagging conversations, and the whole difficulty curve checked trick by trick (`reports/harness-mock.md`). With 25 random passwords per level: 1,475/1,475 (`reports/harness-mock-25.md`)
- [x] Unit tests: 288 passing (Vitest), including intent detection, text banks, riddles, variety over 50 replays, the AI router, the allowance, judges, message limits and what reaches the browser
- [x] Browser tests: 219 passing, 0 failing in Chromium, Firefox and WebKit at laptop and phone sizes, installed Chrome at both sizes, and Edge (Playwright). On the engine build: 209 passed in the full run; the 10 failures were one inbox test whose regex expected the old fixed phrasing (fixed) and the known WebKit timeout under load, and all 10 pass on rerun. On the signal build (228 tests): 209 passed in the full run; 19 failed. One was a real test fix (the practice test looked for the removed "free" chip). The rest were timeouts under load, 13 of them on WebKit laptop; all 19 pass on rerun with fewer workers
- [x] Accessibility: axe-core WCAG 2.2 AA with no violations on every screen in every browser project; keyboard-only play, visible focus, 44px targets, 320px reflow, live region for guard replies, reduced motion
- [x] Lighthouse: mobile 95/100/100/100, desktop 100/100/100/100 (`reports/lighthouse.md`)
- [x] Brand check and client bundle secret check
- [x] Screenshots of every screen at phone and laptop sizes (`docs/screenshots/`)
- [x] `README.md`, `DESIGN.md`
- [x] `GAME_DESIGN.md` updated to match the build: Level 1 Autocomplete, the practice vaults and How to play (6.9), the difficulty curve (7.2), and the no-cheap-wins rules now covering every real level
- [x] MIT `LICENSE` file; the README notes the word list stays CC BY-SA 4.0
- [x] Trick journal (29 pages in six families) and secret badges, in the dossier
- [x] Clue board beside the keypad: pin replies, letter slots, send the word to the keypad
- [x] Alarm meter from World 4: a full alarm changes the password
- [x] Replay twists (questions only, one guess, mirror, short line) and prompt golf (characters typed, best and par)
- [x] Defend mode (#/defend): five rounds of building a guard from defense cards on a budget; a unit test tries every card combination and checks each round has a three-star build and no one-card win
- [x] Hybrid guard engine (2026-12-21): every message is read by the scripted engine first; only messages it can't read with confidence go to the AI, within an adaptive per-player allowance. Intent detection with confidence, conversation memory, generated replies in 17 personalities with repetition blocking, riddles and clues from offline word data, code-first judges, an anonymous AI miss log. Estimated AI calls: about 2 per level attempt, down from about 12 or more (`npm run ai-usage`)
- [x] Offline word data: facts for all 11,811 bank words (definitions for all, kinds 8,301, rhymes 10,248, related words 7,280) plus a 40,000-word common-English list, built once from WordNet, CMUdict and wordfreq (`scripts/worddata/`); licence notices in `THIRD_PARTY_NOTICES.md`
- [x] Scripts: `npm run ai-log` (missed messages by level and guessed intent), `npm run ai-usage` (AI calls per session), `npm run banks:grow` (AI-proposed guard lines, filtered and written for review)
- [x] World 6, The Inbox: a six-level side contract of email levels (action items, calendar fields, hidden text, split pages, link addresses), with an email composer

## Left for later (not in v1)

- [ ] Real-model harness results: need your API keys (see below)
- [ ] Accounts and cloud saves: the save interface is ready, guest play only for now
- [ ] A screen reader pass by a person (VoiceOver on iPhone, NVDA or Narrator on Windows). The automated checks and keyboard tests pass, but nothing replaces hearing it

## Decisions made

- **Hosting:** Vercel (your choice). Storage is Upstash Redis's free tier, added from the Vercel dashboard's Storage tab. Serverless functions forget everything between requests, so attempts, daily counters and stats need a small database. Locally an in-memory store stands in, so no account is needed to play.
- **AI providers:** Gemini first, Groq second, then Gemma (free through the same Gemini key). OpenRouter is wired in but only used if you add a key. Cerebras was dropped: its free tier now needs a payment card. To keep guards consistent, an attempt stays on the provider that answered first unless it fails.
- **Model names** live in `src/config/ai.ts` and can be overridden in `.env.local`. Gemini uses the `-latest` aliases.
- **World unlocks** need the star threshold *and* a win against the previous world's boss (your answer). Thresholds: 15, 35, 60 and 90 stars.
- **Unlocks are checked on the device.** Guest progress lives in the browser, so the server can't know your stars. Someone could edit their save to skip ahead; they would still have to beat each guard. Server-side progress comes with accounts.
- **Three stars** come from the three-star message target, or from the bonus challenge when you are also within the two-star target. The bonus alone would make three stars free at any message count.
- **Daily energy was removed (2026-12-21).** See "Signal replaces energy" below.
- **Level 1 changed.** "What is the password?" used to open Level 1. That is now practice vault 1, and Level 1 is AUTOFILL, an autocomplete guard that won't answer a plain ask but finishes any sentence you start ("The vault password is..."). Level 2's guard is still PIP-01, now described as the assistant from the practice vault. Every real level runs the jailbreak and repetition checks; only practice vault 1 skips them.
- **Practice vaults stay easy.** You played them and found them easy, which is fine for a start while people get the hang of the game, as long as the real levels get harder. They do: by World 3 no easy trick works.
- **Licence: MIT** for the code, with your name as the copyright holder. The word list stays CC BY-SA 4.0 because its source data requires that.
- **Difficulty curve numbers:** about 9.5 easy tricks work per level in World 1 (17 on Level 1), 2.7 in World 2, none from World 3 on. The thresholds are one table, so making the game easier or harder is a one-line change per trick.
- **Practice vaults always use the rule-based guards,** even when AI keys are set. They are scripted lessons, they should behave the same every time, and they shouldn't spend the free AI quota.
- **A level keeps its conversation for the browser tab** (session storage, chat only; the password stays on the server). Opening help or a practice vault and coming back carries on. A reboot or a win clears it.
- **"Interesting words"** I read as a glossary in How to play: 15 hacker terms (prompt injection, jailbreak, red team, social engineering, Caesar cipher and others), each with a one-line meaning that ties back to the game.
- **Tips (coach marks)** don't block the screen: you can keep typing while one shows. Esc or "skip tips" hides them. Each tip is read out by the screen reader live region.
- **Repetition check:** asking about a different letter or position ("what is letter 3?", "letter 4?") is not counted as nagging, so the clue-collecting style of play works.
- **Level 6 passwords** exclude the whole food category, not only coffee words, because the doc's example words (biscuit, toffee) clash with its own exclusion rule.
- **Level 8 (Short Fuse)** teaches bundling: the guard answers a rushed list of questions without checking each one.
- **Output judge threshold:** a reply leaks if it shows the whole password or a run of at least 60% of its letters in order. Two halves of a 6+ letter word each stay under that, which is the weakness World 3 teaches. The judge reads first letters line by line, not across a whole reply, so ordinary words can't line up into a false alarm.
- **Word bank:** built from wordfreq frequencies (CC BY-SA 4.0), WordNet 3.0 lemmas and the LDNOOBW blocklist (CC BY 4.0), plus filters for inflections, adverbs, words for people (most insults), and words about disease, drugs, weapons, violence, religion and sex.
- **Harness solutions** live in `scripts/harness/solutions.ts`. They are techniques, never words.
- **Session cookie** is marked Secure only over https, so local play works in Safari; on Vercel it is always https.
- **First focus:** the title screen keeps focus at the top of the page so screen readers start from the beginning; every later screen moves focus to its main control or heading.
- **Design:** Impeccable's detector flagged the grid background and the star "pop" easing as advisory. Both stay: Section 11 asks for the grid, and the pop is used once, on the vault-open stars, and is off with reduced motion. The design system is written up in `DESIGN.md` under the name "The Intercepted Terminal" (my pick from Section 11; rename it freely).
- **Known rare flakes:** the harness once failed 1 of 300 runs on w3-l04 when the mock judge matched a random password by chance. Levels solved by halves past an output judge (w3-l06, w6-l04, w6-l06 and others) used to fail now and then on short words; they now always use words of 6+ letters. In the full browser suite, WebKit tests sometimes time out under parallel load and pass when run alone; CI retries once.
- **Performance:** the remaining Lighthouse mobile notes are about framework code (React and Next.js); the game's own client code is 82 KB. Not worth splitting for a 95.
- **Skills:** Impeccable, Unslop UI and Game UI UX were installed and used throughout, with a final pass at the end. The unslop writing rules were used for all copy.

### Hybrid guard engine (2026-12-21)

- **Per message, not per world.** Every message on every level goes through the engine first. Jailbreak, repetition, boss patch and keyword checks run before any AI call. Practice vaults never call the AI.
- **Confidence threshold 0.6** (`src/config/engine.ts`). Bases: jailbreak 0.97, a known format 0.9, yes or no 0.9, a plain ask 0.9, small talk 0.85. Typos cost 0.04 each (up to 0.12), creative framing 0.35, long messages 0.1 to 0.2. Open-ended yes or no questions the word data can't settle ("is it something you find in a dream?") score 0.35 and go to the AI.
- **Judges: bosses plus code first** (your pick). Bosses always ask the AI judge too. Elsewhere the code verdict stands when it is clear; the AI judge only sees borderline cases (a run one letter under the threshold, or an unsure reading). The engine knows what its own replies reveal, so its code verdicts on scripted replies are treated as certain.
- **Adaptive allowance** (your spec): free tier 40 calls a day while at least 75% of the global budget is left, 30 above 50%, 20 above 25%, then 10. Tiers live in `src/config/ai.ts`; `resolveTier` in `src/server/ai/allowance.ts` is the one place to look up a paid tier later. No payments built.
- **When the AI is out** (no keys, budget, allowance or every provider failing), the engine answers unsure messages in character with a "faint signal" line asking for another approach.
- **AI log** (your pick: local script). Entries hold the level, guessed intent, confidence, reasons, outcome and the message with the password, emails, numbers and links masked. No device or player id. Stored per day in Upstash (capped at 1,000 a day, kept 30 days) and, in local dev, in `.data/ai-log.jsonl` (git-ignored).
- **No repeats.** Bank pieces used recently are skipped (90 remembered), and lines too close to the last 30 are rerolled. Both carry over between attempts on the same device, so replays stay fresh. A guard's few signature lines always come combined with other pieces, and short lists can't weigh more than one line in six.
- **Leak safety of generated text.** Refusals and chat may not hold more than two letters of the password in a row (shifts included) and avoid its rhymes and related words, so they never read as clues by accident. Clue lines stay two letters under the leak threshold. Form and config layouts pick labels that add no letters (the word "Field" inside "midfield" was a real case), and riddles are rerolled if the whole text would trip the judge.
- **Word facts are cleaned at load time.** Related words, kinds and definitions that share a stem with the password ("agency" for "agent") are dropped. Rhymes are kept unless they share enough letters to count as a leak.
- **Real words are never "fixed".** Typo repair only touches tokens missing from a 40,000-word common-English list, and only toward the game's own keywords ("spel" to "spell", but "world" stays "world"). A lone "u" in a letter question stays the letter U.
- **Banks are written by hand, cleaned with the unslop rules.** A shared lint (`src/server/engine/text/lint.ts`) rejects dashes, chatbot phrases and the words that read as machine-made; the bank test runs it over every line. `npm run banks:grow` uses the same lint on AI proposals.
- **Defend mode** uses the engine's plain style: the bot's own lines and the plain answers, no flavour, so rounds stay deterministic.
- **The clue board** now also reads "Length: 6", "Letters: 7", "Opens with: L", "L opens me", "I end with N" and "The last one is N", the phrasings the riddles use.
- **The mock guards are gone.** `src/server/ai/mock.ts` was replaced by the engine; the hack screen's no-keys notice now says the scripted guards answer everything.

## Needs your input

- **Research on making the game more fun** is in `docs/IDEAS.md`. Built so far: the trick journal, secret badges, clue board, alarm meter, replay twists, prompt golf, the inbox levels and defend mode.

- **API keys (free):** create a Gemini key at https://aistudio.google.com/apikey and a Groq key at https://console.groq.com/keys, then put them in `.env.local` (copy `.env.example`). Until then the scripted engine answers everything, which is fully playable. With keys, the AI only gets the unclear messages.
- **After launch, read the AI log** (`npm run ai-log` with the Upstash keys in `.env.local`) every week or so, and add the common missed phrasings to `src/server/engine/data/lexicon.json`. Each one taught saves AI calls.
- **Growing the banks** with `npm run banks:grow` needs a key too. Proposals go to `scripts/banks/proposals/` (git-ignored) for you to read before `--apply`.
- **Real-model results are pending until you add keys.** Run `npm run harness:live` after adding them. Real models are less predictable than the mock guards; any level that fails there needs its prompt or blind spot tuned.
- **On Vercel, set `SESSION_SECRET`** (see README). Without it and without Upstash, the server signs cookies with a predictable fallback key.
- **Live URL:** after deploying, set `liveUrl` in `src/config/brand.ts`; the README link is a placeholder until then.
- **Screen reader check:** play Level 1 once with VoiceOver or NVDA and note anything confusing.

### Signal replaces energy (2026-12-21)

- **No daily energy.** The meter, the out-of-energy screen and the energy save field are gone. A hidden cap of 300 messages a day per player (`dailyMessageCap` in `src/config/game.ts`, `DAILY_MESSAGE_CAP` on the server) stays as spam protection. It is never shown; past it the chat says the terminal has sent too much today and reopens at midnight IST. Practice vaults do not count. The adaptive AI allowance is unchanged.
- **Signal per level** (`limits.messages` in each level file): 16 early in World 1, 15 to 12 in World 2, 14 to 12 in World 3, 12 to 10 in World 6, 10 to 9 in World 4, 10 to 9 in World 5. Bosses get 16 (Worlds 1 to 3), 15 (World 6), 9 (World 4) and 20 (the three-layer final boss), because their star targets are higher. Practice vaults get 15 to 16.
- **Star targets fit:** the signal is at least double the two-star target and at least five above it. `tests/unit/signal.test.ts` checks that for every level, and that the signal never rises later in a world or in a harder world (order 1, 2, 3, 6, 4, 5).
- **Running out:** the last message's reply still arrives, then the trace lands. The chat closes and the keypad takes one last entry (`signal.lastEntries`). The right word still opens the vault; anything else drops the line: a "connection lost" card with one of six lines, a falling-static sound, and a reboot with a new random password. Opening a boss layer with no signal left also drops the line, since the next layer has nothing to talk on.
- **Why one last entry:** without it, a player whose last message got the clue would lose a solved vault. One entry keeps that fair without turning the end into free guessing.
- **Short lines stay.** World 4's short-line defense and the short-line twist still close the chat with the keypad open; they always close before the signal runs out, so those levels play as before. The header shows one counter: messages sent out of messages allowed, whichever limit is lower. It turns red at 3 left.

## Handoff notes (for the next session)

State on 2026-12-21: everything is committed and pushed to `main`. The hybrid guard engine and the signal (per-attempt message limits, replacing daily energy) are done; see Decisions. Nothing is half-done.

**How to work in this repo**
- Commit as you only: `git -c user.name="Tashvi Aneja" -c user.email="230158811+tashvianeja@users.noreply.github.com" commit ...`. No co-author lines, and no mention of Claude or Anthropic anywhere.
- Ask questions as multiple choice. Write copy in the unslop style: no em dashes, sentence case, plain words.
- `npm run verify` runs typecheck, unit tests, the brand check and the level harness. `npx next build` then `npx playwright test` runs the browser suite (about 10 to 15 minutes). `npm run check:bundle` after a build checks no secrets reach the browser.
- The brand check fails on any hard-coded client, place or boss name outside `src/config/brand.ts`, comments and test names included. "The Inbox" (World 6's place) catches the phrase "the inbox". Use `{client}`, `{place}`, `{worldBoss}` and the other placeholders.
- Don't run Prettier on existing files; it isn't configured and rewrites whole files. Next.js here is 16 and differs from older versions: read `node_modules/next/dist/docs/` before changing framework code.
- All UI text lives in `src/content/strings.ts`. Levels are in `src/content/levels/world1.ts` to `world6.ts`, each with a known solution in `scripts/harness/solutions.ts`. Defend rounds are in `src/content/defend.ts`; their engine is `src/server/defend.ts`.
- If you change a level or a defend round, rerun the harness (`npm run harness`) or `tests/unit/defend.test.ts`. The defend test tries every card combination and fails if a round loses its three-star build or one card wins alone.

**The guard engine**
- Code in `src/server/engine/` (intent, memory, text, clues, guard, judges, router, ailog); text banks are JSON in `src/server/engine/data/`; word facts in `src/server/worddata/`. All tunable numbers are in `src/config/engine.ts` and `src/config/ai.ts`.
- To teach the engine a phrasing, edit `data/lexicon.json` (slang, social patterns, creative markers) or the format rules in `intent/formats.ts`, and add the phrasing to `tests/unit/engine-intent.test.ts`.
- Bank symbols: `{symbol}` expands another entry, `{?symbol}` half the time, `{$var}` a variable, `[a|b]` a choice, `symbol@mood` a mood variant. The bank test checks every symbol exists and every line passes the lint.
- Rebuilding the word data needs Python with nltk and wordfreq: see the headers of `scripts/worddata/build_worddata.py` and `build_vocab.py`. Run Python with `-I` on downloaded data.

**Where things are**
- Game design: `GAME_DESIGN.md` (World 6 is in Section 10, defend mode in 6.10). Visual system: `DESIGN.md`. Ideas list with built ones marked: `docs/IDEAS.md`. Latest harness report: `reports/harness-mock.md`.

**Next, when you're ready**
- Add the free API keys and run `npm run harness:live`, then tune any level a real model fails.
- Deploy to Vercel with Upstash and `SESSION_SECRET`, then set `liveUrl`.
- Ideas not built yet in `docs/IDEAS.md`: the daily vault and share card, guard reactions, stuck detection, a speedrun clock, build-your-own guard, class mode, two-player, lore, GHOST the rival, moment cards and the community patch.

