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
| **Scripted guard engine first, AI second** | Free AI tiers have strict limits. Every message is read by a rule-based engine (intent, confidence, memory, generated text, clues from offline word data). Confident readings get a scripted reply; only unsure ones go to the AI, within an adaptive per-player allowance. With no keys at all, the engine plays every level. |
| **AI provider layer** | Gemini (3.5 Flash-Lite) is the one primary for everyone; Groq (gpt-oss) is an emergency backup used only while Gemini is down, rate-limited or out of quota. Never alternates or load-balances. A Gemini failure rests it for everyone (until its daily reset, or 10 minutes), so players who fell back stay on Groq until it returns; an attempt keeps its provider unless that provider fails. Each model has its own daily budget. Model names, budgets and the cooldown are config entries overridable by env vars; Groq's prompts carry extra notes so its guards play like Gemini's. |
| **Offline word data** | WordNet, the CMU Pronouncing Dictionary and wordfreq, processed once by Python scripts into compact JSON on the server. No word API is called during play. |
| **Vitest** (unit), **custom harness** (levels), **Playwright + axe-core** (browser, accessibility), **Lighthouse** | Proves each level is winnable and safe, and that the UI works on every target browser. |

## Folder structure

```
src/
  app/                    Next.js routes (pages + /api route handlers)
  config/                 brand.ts (every name), game.ts (economy, limits), ai.ts (Gemini, the Groq backup, budgets, allowance), engine.ts (confidence, text memory)
  content/                strings.ts (all UI text), worlds.ts, badges.ts
  content/levels/         world1..5.ts (server-only level configs)
  server/                 server-only code
    ai/                   provider routing (Gemini, Groq backup), budgets and health, AI guard and judges, prompt builder, per-player allowance
    engine/               scripted guard engine
      intent/             normalizing, intent detection, confidence
      text/               grammar, repetition history, guard voices, style rules
      clues/              word facts, riddles, acrostics, reply bodies per format
      data/               text banks (JSON): common pieces, voices, guard kits, riddles, lexicon
      guard.ts            scripted replies; memory.ts; judges.ts; router.ts; ailog.ts
    worddata/             offline word facts and common-word list (built by scripts/worddata)
    defenses/             filters, jailbreak check, repetition detector, decoders
    store/                KVStore interface, memory + Upstash implementations
    wordbank/             word bank data + secure picker
    attempt.ts            the request flow from Section 13.2
  lib/shared/             types, stars/ranks maths shared by client and server
  lib/client/             save store (device storage), audio engine, API client
  components/             UI
scripts/                  harness, AI usage estimate, AI miss log, bank growth, word-bank and word-data builders, brand check, bundle check, icons
tests/                    unit + e2e
```

## Build order (Section 16 milestones)

All six milestones are done, plus the hybrid guard engine (a seventh step, below). See `PROGRESS.md` for results and what is left.

1. **Playable core.** Scaffold, brand + strings, KV store, session cookie, word bank, attempt API, mock provider, one level end to end on a responsive layout.
2. **Defenses + World 1.** Level config system, every defense module, World 1's 10 levels, the test harness (intended solutions win, jailbreak battery fails).
3. **Progression.** Stars, coins, hints, message limits, level map, device save, ranks.
4. **Design pass.** Sigils, animations, audio, phone/laptop layouts, WCAG 2.2 AA.
5. **Content + extras.** Worlds 2–5, bosses (AEGIS in three phases), badges, stats, About page, PWA + offline.
6. **Verification.** Playwright on Chromium, Firefox, WebKit and installed Chrome at phone and laptop sizes, axe-core, Lighthouse, screenshots, README.
7. **Hybrid guard engine.** Offline word data, intent detection with confidence, conversation memory, generated text with repetition blocking, clue and riddle generation, code-first judges, the AI router with an adaptive allowance, the miss log, and tests for all of it.

## Security model

- Level configs, prompts, hints and passwords are imported only by `server-only` modules; a bundle check fails the build if prompt or hint text shows up in client JS.
- Passwords are picked with `crypto.randomInt`, stored in the attempt record on the server and compared there.
- Player identity is a signed, httpOnly cookie. A hidden daily message cap, short-line message limits, rate limits and a global daily AI budget are enforced on the server.
- Player text is length-capped, wrapped in a tagged untrusted block, and screened by the jailbreak and repetition checks before any model call.
- Word facts, the common-word list and the guard text banks are server-only; the bundle check also looks for them in client files.
- The AI miss log stores no player or device details; the live password, emails, numbers and links are masked.
