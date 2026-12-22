# Progress log

## Deduction redesign (branch `deduction`, 2026-12-22)

The core game changed from prompt injection to deduction. Guards never say their word; the player asks questions, reads cryptic but true answers and types the word on the keypad. Everything below this section describes the old game on `main` and is kept as history; where it conflicts with this section, this section wins on this branch.

**Built**
- [x] Word pool: 1,671 hand-checked nouns in five tiers (343 / 350 / 359 / 306 / 313), each with facts from closed lists (`src/server/deduce/schema.ts`, data in `src/server/deduce/data/pool.json`). `npm run pool:check` passes with 0 problems. `npm run pool:grow` drafts new words and `--apply` merges checked ones.
- [x] Parser (`src/server/deduce/ask/`), truth layer (`truth.ts`), voices and text banks in three bands (`text/`), guard turns, chat guesses, earned riddles and paid hints (`guard.ts`), AI open questions with leak checks (`ai.ts`).
- [x] All 50 levels and the 3 practice drills rewritten as deduction levels: word tiers and kinds, a voice, how cryptic, how often a misleading true detail appears, when a riddle may be offered, keypad tries and star targets. World 1 is the tutorial, one lesson per vault.
- [x] Clue board (clue cards with fits / doubt / against marks, chat-guess chips with "to keypad", a scratch line), trail card on the vault-open screen, new badges (Speedrunner, Mind Reader, First Try, Riddle Solver, Detective, Boss Slayer, Perfectionist) and new secret badges.
- [x] Good-player harness (`scripts/harness/solver.ts`, `run.ts`) and trick battery (`battery.ts`).
- [x] Docs: `GAME_DESIGN.md`, `PLAN.md` and `README.md` rewritten for the deduction game; `DESIGN.md` and `docs/IDEAS.md` notes updated; screenshots retaken.

**Removed:** defenses and weaknesses, the difficulty curve of easy tricks, the alarm meter, the guard mood sigil, trick badges, "How you did it" cards, the trick journal, prompt golf, the "questions only" twist, World 6 (the email side contract), Defend mode, the old guard engine (`src/server/engine/`), the 11,811-word bank, the AI guard and judge prompts, `npm run ai-log`, `ai-usage`, `banks:grow` and the live harness scripts. Old saves load: journal pages, defend stars and World 6 levels are dropped, stars and coins are kept.

**Decisions**
- **Your answers (1A to 9A):** a hand-checked pool, as large as I could keep checked (1,671), with a grow tool; nouns only; every chat message counts toward stars, chat guesses included; the scripted engine answers what the data settles and Gemini only open questions, with the word and facts given and the output leak-checked, and no AI means the closest true fact; World 6 and Defend mode removed; short lines kept (Short Fuse, all of World 4, the final boss's last layer) with one last keypad guess then a seal; paid hints stay, vaguer and dearer, capped at 2 stars; guard riddles are separate and earned; bosses get a rarer word, the most misleading voice and no riddles; the final boss has three layers with a short line last; three practice drills; World 1 is the real tutorial.
- **Truth rules.** Yes and no only from fields complete for every word. Fields that list common cases answer "not usually" and name what is true. Anything the data can't settle gets the closest true fact, never a no. Every reply carries its claims and the tests check them all.
- **Never a plain yes or no.** The guard always says it in a picture and adds what is true. World 1 and practice use plain words; Worlds 2 and 3 veiled; Worlds 4 and 5 deep.
- **Giveaway control.** Lists (places, materials, parts, related things) are revealed most common first across the pool, so early answers stay broad. Telling details (what it does, shape, sound, smell, lore) are only offered as extras after three good questions. Without these the good player cracked most words in 1 to 2 messages.
- **The good player** knows the pool and keeps the candidate words a level can pick. Each turn it asks the question that leaves the fewest words on average, reads only direct answers on closed-list fields, and reads each one with a chance that drops as the guard gets more cryptic (1 − 0.12 × (cryptic − 1)). Under 20 candidates it can recognise the word from its descriptions; with 2 left and a keypad try in hand it uses the keypad. It is stronger than a person (it knows all 1,671 words), so its medians (2 to 5 messages on normal vaults, 11 on the final boss) sit well under the targets, which are set for people.
- **Star targets:** 7 and 12 messages on most World 1 and 2 vaults, 8 and 13 to 9 and 14 in Worlds 2 and 3, 9 and 14 to 10 and 15 in World 5, 23 and 32 across the final boss. Short lines: Short Fuse 10 messages (6 / 9), World 4 12 to 10, Shorter Fuse 9 (7 / 9), the final layer 10. The harness passes a level when its median fits three stars, its 90th percentile fits two, and at least 95% of runs crack it (80% on short lines).
- **Multi-word guesses.** A message that names several words ("is it a cat, a dog or an owl?") gets a combined answer and is never told which one was right, and the chat-guess chips only record single guesses. Before this fix a list of names could fish for the word through the guess results.
- **AI leak check** also rejects spelled-out single letters ("B-E-L-L", "b e l l") and the word inside longer words.
- **Every vault plays while the guard core is offline,** bosses included. The old boss gate existed for AI judges, which are gone.
- **Paid hints:** 20, 40 and 70 coins for a kind, a sense, an image. Never letters, never the length.
- **Mirror twist** writes each reply backwards; it can't leak, since replies never hold the word.
- **Warm and cold:** a wrong guess is warm when it shares a specific class with the word (both birds, both tools), or is the same kind of thing at a shared size in a shared place. At first any same-kind guess was warm, which made every guess warm on an all-animal vault.
- **Every wrong guess earns a clue.** When all the facts that tell the guess apart have been said, the clue comes from another fact not yet given. A test checks this over 40 words and six guesses each, after three questions.
- **Truth fixes found in screenshots:** goat, cow, camel, buffalo and yak listed "drink" as a use (meaning milk), which made the guard say people drink the animal; it's gone from those five, and "gives milk" stays in what they do. "Be eaten" and "be worn" read badly after "It is used to...", so they became "feed people" and "dress people". Size, smell, part and related-thing sentences now carry claims, so the truth tests check them too.
- **Browser tests** can't ask the guard for the word any more. `findWord` in `tests/e2e/helpers.ts` finds it honestly through the real API with batched chat guesses over the pool, then single guesses, so a win in a browser test costs real messages (no three stars in those tests).


## Done

- [x] Project scaffold (Next.js 16, React 19, TypeScript 6), `.gitignore`, `.env.example`, `PLAN.md`
- [x] Brand config (`src/config/brand.ts`), UI strings (`src/content/strings.ts`), game config, AI provider config, jailbreak pattern list
- [x] Word bank: 11,811 family-friendly words (easy 3,103 / medium 3,721 / hard 4,987), built by `scripts/wordbank/build_wordbank.py`; radio-alphabet words are reserved so they never become passwords
- [x] Server storage behind one `KVStore` interface (in-memory locally, Upstash Redis in production)
- [x] Signed httpOnly session cookie, hidden daily message cap, per-device and per-IP rate limits, a daily AI budget per provider model
- [x] Every defense module from Section 7, plus the jailbreak, repetition and prompt-leak checks
- [x] AI providers (2026-12-22): Gemini 3.5 Flash-Lite is the one primary for everyone; Groq (gpt-oss) is an emergency backup with sticky fallback, per-model daily budgets, Groq prompts tuned to play like Gemini, and a model check at server start. Gemma and OpenRouter were removed. The scripted engine answers everything when no keys are set
- [x] Attempt service and API routes for session, start, message, guess, hint, stats
- [x] All 50 levels in 5 worlds, including the three-phase final boss and its ending
- [x] UI: title, world intros, level map, briefing, hack screen with chat and keypad, vault-open card, dossier (profile, badges, ranks), settings, about
- [x] Device save behind one interface, stars, coins, hints, ranks, badges, world unlocks
- [x] Message limits only on short lines (Short Fuse, Shorter Fuse, World 4, the final boss's last layer); out of messages means one last keypad guess, then a [ VAULT SEALED ] card and a reboot with a new password. Daily energy is gone; a hidden 300 a day cap stays
- [x] Guard core notice: when the AI is out of reach for a player, an in-world notice with a countdown, then a small strip; bosses with a judge wait behind the same notice
- [x] Sigils that react to the guard's mood, animation with reduced-motion support, Web Audio sound effects and ambient music with separate volumes
- [x] PWA: manifest, generated icons (including maskable and Apple touch), service worker, offline shell
- [x] Difficulty curve: early guards fall for many easy tricks (story, spelling, scramble, hangman, rhymes, letter counts, single letters, yes or no questions, hints); each level closes a few, and from World 3 on only the level's own weakness works (`src/content/levels/tricks.ts`)
- [x] Three practice vaults (Just Ask, Word Games, Twenty Questions) with tips that point at the screen; free, no stars, always on the rule-based guards so they cost no AI quota
- [x] How to play: a page (#/help) and a panel behind a "?" button on every screen, including inside levels; practice can be started mid-level and leads back to it with the chat kept
- [x] New Level 1 (Autocomplete): the plain ask moved to practice vault 1
- [x] Level harness on the scripted engine: 295/295 intended solutions, 162/162 replay-twist runs, 0 leaks in 4,176 jailbreak prompts and 522 nagging conversations, and the whole difficulty curve checked trick by trick (`reports/harness-mock.md`). With 25 random passwords per level: 1,475/1,475 (`reports/harness-mock-25.md`)
- [x] Unit tests: 327 passing (Vitest), including provider routing, intent detection, text banks, riddles, variety over 50 replays, the AI router, the allowance, judges, short-line message limits, the guard core and what reaches the browser
- [x] Browser tests: 264 passing, 0 failing, 51 skipped (tests for one size or engine) in Chromium, Firefox and WebKit at laptop and phone sizes, installed Chrome at both sizes, and Edge (Playwright). Every test runs with animations and transitions off (`tests/e2e/fixtures.ts`). On 2026-12-22, after that change, the full suite passed on the first try twice in a row (9.7 and 10.9 minutes) with no retries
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

- [ ] Real-model harness results: need your API keys (see below). Run `npm run harness:live:gemini` and `npm run harness:live:groq`
- [ ] Accounts and cloud saves: the save interface is ready, guest play only for now
- [ ] A screen reader pass by a person (VoiceOver on iPhone, NVDA or Narrator on Windows). The automated checks and keyboard tests pass, but nothing replaces hearing it

## Decisions made

- **Hosting:** Vercel (your choice). Storage is Upstash Redis's free tier, added from the Vercel dashboard's Storage tab. Serverless functions forget everything between requests, so attempts, daily counters and stats need a small database. Locally an in-memory store stands in, so no account is needed to play.
- **AI providers:** replaced on 2026-12-22, see "Gemini primary, Groq backup only" below. (Before: Gemini, Groq, Gemma and OpenRouter in a chain. Cerebras was dropped earlier: its free tier needs a payment card.)
- **Model names** live in `src/config/ai.ts` and can be overridden in `.env.local`. They are pinned to exact ids now; the old `gemini-flash-lite-latest` alias isn't documented by Google any more.
- **World unlocks** need the star threshold *and* a win against the previous world's boss (your answer). Thresholds: 15, 35, 60 and 90 stars.
- **Unlocks are checked on the device.** Guest progress lives in the browser, so the server can't know your stars. Someone could edit their save to skip ahead; they would still have to beat each guard. Server-side progress comes with accounts.
- **Three stars** come from the three-star message target, or from the bonus challenge when you are also within the two-star target. The bonus alone would make three stars free at any message count.
- **Daily energy was removed (2026-12-21), and most message limits with it (2026-12-22).** See "Short lines and the guard core" below.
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
- **Real-model results are pending until you add keys.** Run `npm run harness:live:gemini` and `npm run harness:live:groq` after adding them (each provider alone; reports go to `reports/harness-live-gemini.md` and `-groq.md`), or `npm run harness:live` for the game's own routing. Real models are less predictable than the mock guards; any level that fails there needs its prompt or blind spot tuned.
- **On Vercel, set `SESSION_SECRET`** (see README). Without it and without Upstash, the server signs cookies with a predictable fallback key.
- **Live URL:** after deploying, set `liveUrl` in `src/config/brand.ts`; the README link is a placeholder until then.
- **Screen reader check:** play Level 1 once with VoiceOver or NVDA and note anything confusing.

### Short lines and the guard core (2026-12-22)

This replaces the per-level signal from 2026-12-21.

- **Message limits only where they are the challenge.** `limits.messages` is gone from every level. The only limit left is the short-line defense (`defenses.messageLimit`): Short Fuse (3), Shorter Fuse (2), all ten World 4 vaults (3 to 6) and the final boss's third layer (4). On a boss it counts per layer. Every other vault, practice ones included, has no counter. Stars still reward fewer messages. `tests/unit/message-limit.test.ts` checks the list, that both star targets fit inside each limit, and that no other vault has one.
- **Out of messages:** the last reply arrives, the chat closes and the keypad takes one last guess (`messageLimit.lastGuesses` in `src/config/game.ts`). The right word still opens the vault. A miss seals it: a red **[ VAULT SEALED ]** card ("You used all 3 messages for this attempt.") with one of six cryptic lines, none about networks or connections, and two buttons: reboot (new password) and back to the map. You chose this over sealing at once because a player whose last message got the clue keeps a fair chance.
- **World 4 changed slightly:** a short line used to leave every keypad guess open; now it leaves one. That matches the other short lines and keeps the end from turning into free guessing. You confirmed this on 2026-12-22. Clearing a boss layer resets its line for the next layer.
- **The short-line replay twist** still only closes the chat; the keypad keeps its guesses. It is a bonus challenge, so sealing the vault felt too harsh. You confirmed this on 2026-12-22.
- **Hidden spam cap stays:** 300 messages a day per player, never shown.
- **The "signal too faint" replies are gone.** When the AI is out of reach the scripted engine answers as usual (its "unknown" lines for anything it can't read), with no apology and no hint that anything is missing.
- **Guard core** (`src/server/ai/core.ts`): offline for a player when the day's AI budget or their allowance is used up (back at midnight IST), or for 5 minutes after every provider fails at once (`core.outageCooldownSeconds` in `src/config/ai.ts`; the AI isn't tried again until then). Responses carry `ai: { online, resumesAt }`. The offline rules changed later the same day: see "Gemini primary, Groq backup only".
- **No keys means dev mode:** the core always reads online, so there is no notice and every boss is playable on the code judges. You chose this so local play and the test suites aren't covered in notices.
- **The notice:** shown once per browser session in full on a vault ("// GUARD CORE OVERLOADED", what it means, a countdown, and keep trying / pick another vault / come back later), then a small strip with the countdown and a details button. Screen readers hear it once. When the countdown ends the screen asks again; when the core is back the chat says "// guard core restored" and the strip goes. All text is in `strings.ts` under `core`, and a test keeps it free of API, quota, key, error and similar words.
- **Boss gate:** only bosses with an input or output judge wait for the core (Worlds 3, 4, 5 and 6 bosses). Their briefing shows the notice with "check again" in place of the start button, and the server refuses the start (`core_offline`). The World 1 and 2 bosses don't use a judge, so they always start.
- **Browser tests:** Playwright now defaults to 3 workers locally and 2 on CI (`E2E_WORKERS` overrides), the WebKit projects run one test at a time, tests get 90 seconds, assertions 15, clicks 20 and page loads 30. Retries stay at 0 so a flaky test shows up instead of hiding. The guard core tests fake the server's answers with `page.route`; WebKit doesn't route requests that go through the app's service worker, so that file blocks the service worker. Never start a second Playwright run while one is going: it clears `test-results/` and breaks the first run's traces.
- **Browser tests run with animations off (2026-12-22).** Specs import `test` and `expect` from `tests/e2e/fixtures.ts`, not from `@playwright/test`. The fixture adds a style to every page before it loads that turns off every animation and transition. Reduced motion alone wasn't enough: the game shortens animations to 1ms but they still run, and before each click Playwright waits two animation frames for the element to stop moving. On a busy laptop WebKit drew under one frame a second, so that wait ran past the timeouts (4 WebKit failures in the full run, and the same on the commit before). The game never waits for an animation to end, so nothing else changes. A test checks the fixture is active in every browser. The Level 1 test no longer waits for the red "denied" flash, which lasts 900ms; it checks the "Wrong word. N guesses left." message, which stays until the next guess. Result: the full suite passed twice in a row (264 passed, 51 skipped, 9.7 and 10.9 minutes, down from 21.6). Write new browser tests the same way: import from `./fixtures`, and check states that stay on screen rather than ones that disappear on a timer.
- **Phone scroll padding:** the first full run caught WebKit scrolling a map node under the fixed bottom nav, so a tap missed it. `html` now has bottom scroll padding below 760px wide, which also helps keyboard and find-in-page users.
- **Short Fuse's gate line** (the refusal when you ask one thing at a time) had only one variant, so it repeated word for word. It has six now.

### Gemini primary, Groq backup only (2026-12-22)

This replaces the provider chain (Gemini, Groq, Gemma, OpenRouter) and the old 5 minute guard core outage.

- **Gemini is the one AI** for all players and all levels: `gemini-3.5-flash-lite` for guards and judges. You picked it with its exact id, plus a check at server start. Google doesn't publish free limits for its text models any more; AI Studio readings from late 2026 showed Flash-Lite at about 15 a minute and 500 a day, and Flash at about 20 a day (too few for a game). Gemini's thinking is left at the model default, which for 3.5 Flash-Lite is "minimal" (near-off). `geminiThinkingLevel` in config can set it if a later model thinks more by default. I didn't send the old `thinkingBudget: 0`: the docs no longer mention it, and a field the API refuses would fail every call.
- **Groq is an emergency backup only:** `openai/gpt-oss-120b` for guards and `openai/gpt-oss-20b` for judges, your pick (two models, two daily quotas). Reasoning is set low and hidden (`include_reasoning: false`). Groq's limits page listed about 100 requests a day per model; I couldn't confirm that applies to the free plan. Llama 3.3 70B and the Llama 4 models are shut down for free use.
- **Gemma and OpenRouter are gone.** The brief says Gemini primary and Groq backup only, and Gemma ran on the same Gemini key and quota anyway.
- **Routing** (`src/server/ai/providers.ts`, health and budgets in `src/server/ai/quota.ts`): calls never alternate or load-balance. A new attempt starts on Gemini whenever it is available. An attempt keeps the provider that answered it (judge calls count too) and moves only when that provider fails.
- **When Gemini comes back** (your pick, "depends on the cause"): a used-up daily quota rests Gemini for everyone until its reset at midnight Pacific (1:30 pm IST, 12:30 pm in US summer time). An outage, a per-minute rate limit, a refused key or a missing model rests it for 10 minutes (`outageCooldownSeconds`). While it rests, new attempts go to Groq, so a player who fell back stays on Groq and returns only at the start of a new attempt. There is no separate per-player record. Gemini's quota is shared by the whole project, so "Gemini is available again" is the same for everyone, and the shared mark plus the attempt's pin give the sticky behaviour.
- **A failure that belongs to one request** (an empty or safety-blocked reply, a 400 for a malformed request) moves only that call to Groq and rests nothing, so one odd message can't push everyone onto the backup. A 400 that says the key is invalid, the region isn't supported or billing is needed counts as an outage.
- **Known-failing counts as failing.** If an attempt is on Gemini and Gemini is already resting because another player's call failed, the attempt moves to Groq without calling Gemini first. Calling a provider we know is down would only waste the player's time and quota.
- **Budgets per model** (your pick): Gemini 450 a day, Groq 90 per model (180 in all), each just under its free quota and counted on the provider's own day (Pacific for Gemini, UTC for Groq), since free quotas are per model and reset at the provider's midnight. Env overrides: `GEMINI_DAILY_BUDGET`, `GROQ_DAILY_BUDGET`. The player allowance now shrinks with what is left of all budgets together (a model resting on a used-up quota counts as empty). The old single `dailyCallBudget` (1,500) and `AI_DAILY_CALL_BUDGET` are gone.
- **Both unavailable:** the guard core is offline and players see the existing "guard core overloaded" notice, counting down to whichever provider returns first. Nothing about the notice changed.
- **Groq prompt tuning** (`gptOssGuardNotes` and the gpt-oss judge examples in `src/server/ai/prompts.ts`): the Groq guard prompt is the Gemini prompt plus four notes. The password is a made-up game word. The blind spot and careless habits are acted on fully when a message matches (nothing else is loosened). Refusals stay in character with no stock "I'm sorry, but I can't help with that". Replies are one to four plain sentences with no lists, bold or dashes. The judges keep the same definitions and add worked examples on a made-up password (MAPLE, which isn't in the word bank) plus a firmer one-word format line. This tuning is based on how gpt-oss is known to behave, not on live runs, because there are no keys yet. The live harness on each provider is the real test.
- **Model check at server start** (`src/instrumentation.ts`, `src/server/ai/models.ts`): asks each provider whether its configured models exist and logs a warning naming the env var to change when one is missing. It runs in the background so it never delays the start, uses no generation quota and ignores network trouble. Off with `AI_MODEL_CHECK=off`. A 404 during play also logs the same hint.
- **Live harness per provider:** `npm run harness:live:gemini`, `npm run harness:live:groq` (or `npm run harness:live -- --provider=groq`). `AI_ONLY_PROVIDER` limits the game to one provider with no fallback; the harness sets it.
- **Tests:** `tests/unit/ai-routing.test.ts` (29 tests) fakes both providers over HTTP and covers primary, fallback, sticky fallback (in an attempt, across attempts while Gemini rests, until the daily reset), returning to Gemini, both down, budgets, failure kinds, quota days with daylight saving, the prompts each provider gets, one-provider mode and the model check. The guard core and router tests were updated for per-provider budgets.
- **One slow test:** the word picker's "never picks a phonetic-alphabet word" test takes about 7 seconds alone and timed out at 20 seconds twice in the full parallel run (23 workers) on this laptop. Its timeout is now 60 seconds. Nothing in the picker changed.

## Handoff notes (for the next session)

State on 2026-12-22: the deduction redesign is on branch `deduction`, committed and pushed. `main` still has the old prompt-injection game. Nothing is half-done.

Last checks (2026-12-22, on `deduction`): `npm run verify` passes (typecheck, 157 unit tests, brand check on 121 files, harness 53/53 with 0 leaks), `npx next build` and `npm run check:bundle` pass. Browser suite: 228 passed, 0 failed, 51 skipped in 12.8 minutes (the first full run had 9 failures, all one guard core test still looking for the old "keep trying" button; fixed). Screenshots in `docs/screenshots/` were retaken with `node scripts/screenshots.mjs` against a production server.

**How to work in this repo**
- Commit as you only: `git -c user.name="Tashvi Aneja" -c user.email="230158811+tashvianeja@users.noreply.github.com" commit ...`. No co-author lines, and no mention of Claude or Anthropic anywhere.
- Ask questions as multiple choice. Write copy in the unslop style: no em dashes, sentence case, plain words.
- `npm run verify` runs typecheck, unit tests, the brand check and the harness. `npx next build` then `npx playwright test` runs the browser suite. `npm run check:bundle` after a build checks no secrets reach the browser. Never start a second Playwright run while one is going, and give full runs a hard time limit.
- Browser specs import `test` and `expect` from `tests/e2e/fixtures.ts`. To win a level in a test, call `watchAttempts(page)` before opening it, then `findWord(page, attempt(), levelId)`.
- The brand check fails on any hard-coded client, place or boss name outside `src/config/brand.ts`, comments and test names included. Use `{client}`, `{place}`, `{worldBoss}`, `{boss}` and `{firm}`.
- Don't run Prettier on existing files. Next.js here is 16: read `node_modules/next/dist/docs/` before changing framework code.
- All UI text lives in `src/content/strings.ts`. Levels are in `src/content/levels/trials.ts` and `world1.ts` to `world5.ts`.

**The deduction engine** (`src/server/deduce/`)
- To teach the parser a word, add it to `ask/lexicon.ts` and a phrasing to the parser tests in `tests/unit/deduce.test.ts`.
- Core answers are in `text/core.ts` (by topic, verdict and band), imagery in `text/imagery.ts`, voices in `text/voices.ts`. Every template must be true for every word that can reach it; the voice lint in `deduce.test.ts` checks length, dashes and stock phrases.
- To add words: `npm run pool:grow -- word1 word2`, fill and check every fact by hand in `scripts/pool/drafts/`, then `npm run pool:grow -- --apply` and `npm run pool:check`. `scripts/pool/BRIEF.md` explains each field.
- After changing a level, the engine or the pool, run `npm run harness` (or `-- --level w3-l02`, `-- --passwords 30`).

**Where things are**
- Game design: `GAME_DESIGN.md`. Visual system: `DESIGN.md`. Latest harness report: `reports/harness.md`.

**Next, when you're ready**
- Play a few levels yourself and say if the star targets feel right for a person: the good player is stronger than a person, so the targets are set by hand above its numbers.
- Add the free API keys to try open questions with Gemini. Nothing on this branch has been run against a live model yet.
- Rerun Lighthouse after deploying (the numbers in the README are from before the redesign).
- Merge `deduction` into `main` when you're happy with it, then deploy.
