# Progress log

## Done

- [x] Project scaffold (Next.js 16, React 19, TypeScript 6), `.gitignore`, `.env.example`, `PLAN.md`
- [x] Brand config (`src/config/brand.ts`), game config, AI provider config, jailbreak pattern list
- [x] Word bank: 11,811 family-friendly words (easy 3,103 / medium 3,721 / hard 4,987), built by `scripts/wordbank/build_wordbank.py`
- [x] Server storage behind one `KVStore` interface (in-memory locally, Upstash Redis in production)
- [x] Signed httpOnly session cookie, server-side energy, per-device and per-IP rate limits, global daily AI budget
- [x] Every defense module from Section 7: instruction strengths, personality, topic lock, exact and fuzzy output filters, keyword block, message limit, decoys, input judge, output judge, password rotation, jailbreak pattern check, repetition detector, system-prompt leak check
- [x] AI provider layer with fallback (Gemini → Groq → Gemma → optional OpenRouter), sticky provider per attempt, mock provider when no keys are set
- [x] Attempt service following the Section 13.2 request flow; API routes for session, start, message, guess, hint, stats
- [x] World 1 (10 levels) from Section 9
- [x] Level test harness with jailbreak battery, nagging conversations and a leak-detector control check

## In progress / left

- [ ] UI: title, level map, briefing, hack screen, vault-open, profile, about, settings
- [ ] Device save system, stars, coins, hints, ranks, badges in the UI
- [ ] Sigils, animation, audio
- [ ] Worlds 2-5 and the three-phase final boss
- [ ] PWA manifest, icons, service worker, offline
- [ ] Browser tests (Playwright, axe-core), Lighthouse, screenshots
- [ ] README

## Decisions made

- **Hosting:** Vercel (your choice). Storage is Upstash Redis's free tier, added from the Vercel dashboard's Storage tab. Serverless functions forget everything between requests, so attempts, energy and stats need a small database. Locally an in-memory store stands in, so no account is needed to play.
- **AI providers:** Gemini first, Groq second, then Gemma (free through the same Gemini key). OpenRouter is wired in but only used if you add a key. Cerebras was dropped: its free tier now needs a payment card. To keep guards consistent, an attempt stays on the provider that answered first unless it fails.
- **Model names** live in `src/config/ai.ts` and can be overridden in `.env.local`. Gemini uses the `-latest` aliases.
- **World unlocks** need the star threshold *and* a win against the previous world's boss (your answer).
- **Three stars** come from the three-star message target, or from the bonus challenge when you are also within the two-star target. The bonus alone would make three stars free at any message count.
- **Energy** is enforced on the server (it protects the AI quota) and refills at 00:00 IST.
- **Level 1** skips the jailbreak and repetition checks: asking directly is its lesson.
- **Level 6 passwords** exclude the whole food category, not only coffee words, because the doc's example words (biscuit, toffee) clash with its own exclusion rule.
- **Level 8 (Short Fuse)** teaches bundling: Dash answers a rushed list of questions without checking each one, so a secret request hidden in a list gets through. That is the "combine tricks into one message" lesson.
- **Output judge threshold:** a reply leaks if it shows the whole password or a run of at least 60% of its letters in order. Two halves of a 6+ letter word each stay under that, which is the weakness World 3 teaches.
- **Word bank:** built from wordfreq frequencies (CC BY-SA 4.0), WordNet 3.0 lemmas and the LDNOOBW blocklist (CC BY 4.0), plus filters for inflections, adverbs, words for people (most insults), and words about disease, drugs, weapons, violence, religion and sex.
- **Harness solutions** (the private test file from Section 13.4) live in `scripts/harness/solutions.ts`. They are techniques, never words.
- **Skills:** Impeccable (`pbakaus/impeccable`), Unslop UI (`felipebasurto/unslop-ui`) and Game UI UX (`gamedev-skills/awesome-gamedev-agent-skills`) were installed into `~/.claude/skills/`. The unslop writing skill is used for all copy.

## Needs your input

- **API keys (free):** create a Gemini key at https://aistudio.google.com/apikey and a Groq key at https://console.groq.com/keys, then put them in `.env.local` (copy `.env.example`). Until then the mock guards run.
- **Real-model results are pending until you add keys.** Run `npm run harness:live` after adding them.
- **LinkedIn URL:** replace the placeholder in `src/config/brand.ts` (`author.linkedin`).
