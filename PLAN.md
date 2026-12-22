# Build plan

The design document (`GAME_DESIGN.md`) is the source of truth. This file records how it gets built.

## Stack and why

| Choice | Why |
|---|---|
| **Next.js 16 (App Router) + React 19 + TypeScript** | One project serves the static game pages and the serverless API routes. Deploys to Vercel's free tier with zero config. Server components let level data stay on the server: only a public projection of each level reaches the browser. |
| **Plain CSS with design tokens** (no UI kit) | Full control over the neon look, small bundle, nothing that reads as a stock template. |
| **No animation library** | Every animation is CSS `transform`/`opacity`, switched off by "reduce motion". |
| **Web Audio API** | Every sound and the ambient music are generated in code: no audio files, no licences to track. |
| **Upstash Redis (free tier) behind a `KVStore` interface** | Serverless functions forget everything between requests. The server must remember each attempt's password, daily counters, recent words, rate limits and stats. Locally and in tests an in-memory store is used, so no account is needed to play. On Vercel, Upstash is added in one click from the Storage tab. |
| **Scripted deduction engine first, AI second** | Free AI tiers have strict limits, and a guard must never lie. Every message is read by a rule-based parser, answered by a truth layer from the word's hand-checked facts, and written by a voice layer from text banks. Only open questions the data can't settle go to the AI, within a per-player allowance, and its reply passes the same leak checks. With no keys at all, the engine plays every level. |
| **AI provider layer** | Gemini (3.5 Flash-Lite) is the one primary for everyone; Groq (gpt-oss) is an emergency backup used only while Gemini is down, rate-limited or out of quota. Never alternates or load-balances. A Gemini failure rests it for everyone (until its daily reset, or 10 minutes), so players who fell back stay on Groq until it returns; an attempt keeps its provider unless that provider fails. Each model has its own daily budget. Model names, budgets and the cooldown are config entries overridable by env vars. |
| **Hand-checked word pool** | 1,671 nouns, each with facts from closed lists (kind, classes, size, places, materials, uses, senses, parts, lore, rhymes), checked by a schema and by hand. A grow script drafts new entries for review. Syllables and the common-word list come from WordNet, the CMU Pronouncing Dictionary and wordfreq, processed once offline. No word API is called during play. |
| **Vitest** (unit), **good-player harness** (levels), **Playwright + axe-core** (browser, accessibility), **Lighthouse** | Proves each level can be deduced within its star targets, that no trick reveals the word and every answer is true, and that the UI works on every target browser. |

## Folder structure

```
src/
  app/                    Next.js routes (pages + /api route handlers)
  config/                 brand.ts (every name), game.ts (economy, limits), ai.ts (Gemini, the Groq backup, budgets, allowance)
  content/                strings.ts (all UI text)
  content/levels/         trials.ts, world1..5.ts (server-only level configs)
  client/                 the game UI: screens, save store, clue board, audio, API client
  server/                 server-only code
    ai/                   provider routing (Gemini, Groq backup), budgets and health, guard core, per-player allowance
    deduce/               the deduction engine
      ask/                parser and lexicon: questions, guesses, tricks, hints, open questions
      text/               core answers, imagery, voices, the renderer and its memory
      data/pool.json      the word pool
      schema.ts           closed lists and the shape of a pool word; poolcheck.ts its rules
      truth.ts            answers and claims from a word's facts
      guard.ts            one guard turn, chat guesses, riddles, paid hints
      ai.ts               open questions for the AI, with leak checks
    worddata/             syllables and common words (built by scripts/worddata)
    defenses/             player text cleaning and the jailbreak list
    store/                KVStore interface, memory + Upstash implementations
    attempt.ts            the request flow from Section 13.2
  lib/shared/             types, stars/ranks maths shared by client and server
scripts/                  harness (good player, trick battery), pool tools (check, grow, merge), brand check, bundle check, icons
tests/                    unit + e2e
```

## Build order (Section 16 milestones)

All six milestones are done, plus the deduction redesign (step 8, below). See `PROGRESS.md` for results and what is left.

1. **Playable core.** Scaffold, brand + strings, KV store, session cookie, word bank, attempt API, mock provider, one level end to end on a responsive layout.
2. **Defenses + World 1.** Level config system, every defense module, World 1's 10 levels, the test harness (intended solutions win, jailbreak battery fails).
3. **Progression.** Stars, coins, hints, message limits, level map, device save, ranks.
4. **Design pass.** Sigils, animations, audio, phone/laptop layouts, WCAG 2.2 AA.
5. **Content + extras.** Worlds 2–5, bosses (AEGIS in three phases), badges, stats, About page, PWA + offline.
6. **Verification.** Playwright on Chromium, Firefox, WebKit and installed Chrome at phone and laptop sizes, axe-core, Lighthouse, screenshots, README.
7. **Hybrid guard engine.** A scripted engine for the old prompt-injection game, with the AI as backup. Replaced by step 8.
8. **Deduction redesign** (branch `deduction`). The word pool and its grow tool, the parser, the truth layer, ten guard voices in three bands, earned riddles, chat guesses, the clue board, new levels and practice drills, and the good-player harness. Defenses, the alarm meter, trick badges, the journal, the inbox world and Defend mode were removed.

## Security model

- Level configs, the word pool, the text banks and prompts are imported only by `server-only` modules; a bundle check fails the build if any of them shows up in client JS.
- Words are picked with `crypto.randomInt`, stored in the attempt record on the server and compared there. The browser gets the word only when a vault seals.
- Every fact the scripted guard uses is checked for the word before it goes in a reply, and every AI reply is checked whole (forwards, backwards, inside longer words, spelled in single letters). A message naming several words is never told which one was right.
- Player identity is a signed, httpOnly cookie. A hidden daily message cap, short-line message limits, rate limits and a global daily AI budget are enforced on the server.
- Player text is length-capped and cleaned; the AI gets it marked as untrusted, with at most the last 4 turns.
