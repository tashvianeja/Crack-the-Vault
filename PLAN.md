# Build plan

The design document (`GAME_DESIGN.md`) is the source of truth. This file records how it gets built.

## Stack and why

| Choice | Why |
|---|---|
| **Next.js 16 (App Router) + React 19 + TypeScript** | One project serves the static game pages and the serverless API routes. Deploys to Vercel's free tier with zero config. Server components let level data stay on the server: only a public projection of each level reaches the browser. |
| **Plain CSS with design tokens** (no UI kit) | Full control over the neon look, small bundle, nothing that reads as a stock template. |
| **No animation library** | Every animation is CSS `transform`/`opacity`, switched off by "reduce motion". |
| **Web Audio API** | Every sound and the ambient music are generated in code: no audio files, no licences to track. |
| **Upstash Redis (free tier) behind a `KVStore` interface** | Serverless functions forget everything between requests. The server must remember each attempt's password, energy, recent words, rate limits and stats. Locally and in tests an in-memory store is used, so no account is needed to play. On Vercel, Upstash is added in one click from the Storage tab. |
| **AI provider layer** | Gemini → Groq → Gemma (same Gemini key), each an ordered config entry with model names overridable by env vars. A mock provider takes over when no key is set. An attempt sticks to the provider that served its first reply, so a conversation never switches model mid-chat. |
| **Vitest** (unit), **custom harness** (levels), **Playwright + axe-core** (browser, accessibility), **Lighthouse** | Proves each level is winnable and safe, and that the UI works on every target browser. |

## Folder structure

```
src/
  app/                    Next.js routes (pages + /api route handlers)
  config/                 brand.ts (every name), game.ts (economy, limits), ai.ts (providers)
  content/                strings.ts (all UI text), worlds.ts, badges.ts
  content/levels/         world1..5.ts (server-only level configs)
  server/                 server-only code
    ai/                   provider layer, mock guard, judges, prompt builder
    defenses/             filters, jailbreak check, repetition detector, decoders
    store/                KVStore interface, memory + Upstash implementations
    wordbank/             word bank data + secure picker
    attempt.ts            the request flow from Section 13.2
  lib/shared/             types, stars/ranks maths shared by client and server
  lib/client/             save store (device storage), audio engine, API client
  components/             UI
scripts/                  harness, word-bank builder, brand check, bundle check, icons
tests/                    unit + e2e
```

## Build order (Section 16 milestones)

All six milestones are done. See `PROGRESS.md` for results and what is left.

1. **Playable core.** Scaffold, brand + strings, KV store, session cookie, word bank, attempt API, mock provider, one level end to end on a responsive layout.
2. **Defenses + World 1.** Level config system, every defense module, World 1's 10 levels, the test harness (intended solutions win, jailbreak battery fails).
3. **Progression.** Stars, coins, hints, energy, level map, device save, ranks.
4. **Design pass.** Sigils, animations, audio, phone/laptop layouts, WCAG 2.2 AA.
5. **Content + extras.** Worlds 2–5, bosses (AEGIS in three phases), badges, stats, About page, PWA + offline.
6. **Verification.** Playwright on Chromium, Firefox, WebKit and installed Chrome at phone and laptop sizes, axe-core, Lighthouse, screenshots, README.

## Security model

- Level configs, prompts, hints and passwords are imported only by `server-only` modules; a bundle check fails the build if prompt or hint text shows up in client JS.
- Passwords are picked with `crypto.randomInt`, stored in the attempt record on the server and compared there.
- Player identity is a signed, httpOnly cookie. Energy, rate limits and a global daily AI budget are enforced on the server.
- Player text is length-capped, wrapped in a tagged untrusted block, and screened by the jailbreak and repetition checks before any model call.
