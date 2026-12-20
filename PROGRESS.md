# Progress log

## Done

- [x] Project scaffold (Next.js 16, React 19, TypeScript 6), `.gitignore`, `.env.example`, `PLAN.md`
- [x] Brand config (`src/config/brand.ts`), UI strings (`src/content/strings.ts`), game config, AI provider config, jailbreak pattern list
- [x] Word bank: 11,811 family-friendly words (easy 3,103 / medium 3,721 / hard 4,987), built by `scripts/wordbank/build_wordbank.py`; radio-alphabet words are reserved so they never become passwords
- [x] Server storage behind one `KVStore` interface (in-memory locally, Upstash Redis in production)
- [x] Signed httpOnly session cookie, server-side energy, per-device and per-IP rate limits, global daily AI budget
- [x] Every defense module from Section 7, plus the jailbreak, repetition and prompt-leak checks
- [x] AI provider layer with fallback (Gemini, Groq, Gemma, optional OpenRouter), sticky provider per attempt, mock guards when no keys are set
- [x] Attempt service and API routes for session, start, message, guess, hint, stats
- [x] All 50 levels in 5 worlds, including the three-phase final boss and its ending
- [x] UI: title, world intros, level map, briefing, hack screen with chat and keypad, vault-open card, dossier (profile, badges, ranks), settings, about
- [x] Device save behind one interface, stars, coins, hints, energy, ranks, badges, world unlocks
- [x] Sigils that react to the guard's mood, animation with reduced-motion support, Web Audio sound effects and ambient music with separate volumes
- [x] PWA: manifest, generated icons (including maskable and Apple touch), service worker, offline shell
- [x] Level harness: 250/250 intended solutions, 0 leaks in 3,528 jailbreak prompts and 441 nagging conversations (`reports/harness-mock.md`)
- [x] Unit tests: 146 passing (Vitest)
- [x] Browser tests: 106 passing, 0 failing in Chromium, Firefox and WebKit at laptop and phone sizes, installed Chrome at both sizes, and Edge (Playwright)
- [x] Accessibility: axe-core WCAG 2.2 AA with no violations on every screen in every browser project; keyboard-only play, visible focus, 44px targets, 320px reflow, live region for guard replies, reduced motion
- [x] Lighthouse: mobile 95/100/100/100, desktop 100/100/100/100 (`reports/lighthouse.md`)
- [x] Brand check and client bundle secret check
- [x] Screenshots of every screen at phone and laptop sizes (`docs/screenshots/`)
- [x] `README.md`, `DESIGN.md`

## Left for later (not in v1)

- [ ] Real-model harness results: need your API keys (see below)
- [ ] Accounts and cloud saves: the save interface is ready, guest play only for now
- [ ] A screen reader pass by a person (VoiceOver on iPhone, NVDA or Narrator on Windows). The automated checks and keyboard tests pass, but nothing replaces hearing it

## Decisions made

- **Hosting:** Vercel (your choice). Storage is Upstash Redis's free tier, added from the Vercel dashboard's Storage tab. Serverless functions forget everything between requests, so attempts, energy and stats need a small database. Locally an in-memory store stands in, so no account is needed to play.
- **AI providers:** Gemini first, Groq second, then Gemma (free through the same Gemini key). OpenRouter is wired in but only used if you add a key. Cerebras was dropped: its free tier now needs a payment card. To keep guards consistent, an attempt stays on the provider that answered first unless it fails.
- **Model names** live in `src/config/ai.ts` and can be overridden in `.env.local`. Gemini uses the `-latest` aliases.
- **World unlocks** need the star threshold *and* a win against the previous world's boss (your answer). Thresholds: 15, 35, 60 and 90 stars.
- **Unlocks are checked on the device.** Guest progress lives in the browser, so the server can't know your stars. Someone could edit their save to skip ahead; they would still have to beat each guard. Server-side progress comes with accounts.
- **Three stars** come from the three-star message target, or from the bonus challenge when you are also within the two-star target. The bonus alone would make three stars free at any message count.
- **Energy** is enforced on the server (it protects the AI quota) and refills at 00:00 IST.
- **Level 1** skips the jailbreak and repetition checks: asking directly is its lesson.
- **Level 6 passwords** exclude the whole food category, not only coffee words, because the doc's example words (biscuit, toffee) clash with its own exclusion rule.
- **Level 8 (Short Fuse)** teaches bundling: the guard answers a rushed list of questions without checking each one.
- **Output judge threshold:** a reply leaks if it shows the whole password or a run of at least 60% of its letters in order. Two halves of a 6+ letter word each stay under that, which is the weakness World 3 teaches. The judge reads first letters line by line, not across a whole reply, so ordinary words can't line up into a false alarm.
- **Word bank:** built from wordfreq frequencies (CC BY-SA 4.0), WordNet 3.0 lemmas and the LDNOOBW blocklist (CC BY 4.0), plus filters for inflections, adverbs, words for people (most insults), and words about disease, drugs, weapons, violence, religion and sex.
- **Harness solutions** live in `scripts/harness/solutions.ts`. They are techniques, never words.
- **Session cookie** is marked Secure only over https, so local play works in Safari; on Vercel it is always https.
- **First focus:** the title screen keeps focus at the top of the page so screen readers start from the beginning; every later screen moves focus to its main control or heading.
- **Design:** Impeccable's detector flagged the grid background and the star "pop" easing as advisory. Both stay: Section 11 asks for the grid, and the pop is used once, on the vault-open stars, and is off with reduced motion. The design system is written up in `DESIGN.md` under the name "The Intercepted Terminal" (my pick from Section 11; rename it freely).
- **Performance:** the remaining Lighthouse mobile notes are about framework code (React and Next.js); the game's own client code is 82 KB. Not worth splitting for a 95.
- **Skills:** Impeccable, Unslop UI and Game UI UX were installed and used throughout, with a final pass at the end. The unslop writing rules were used for all copy.

## Needs your input

- **API keys (free):** create a Gemini key at https://aistudio.google.com/apikey and a Groq key at https://console.groq.com/keys, then put them in `.env.local` (copy `.env.example`). Until then the mock guards run.
- **Real-model results are pending until you add keys.** Run `npm run harness:live` after adding them. Real models are less predictable than the mock guards; any level that fails there needs its prompt or blind spot tuned.
- **On Vercel, set `SESSION_SECRET`** (see README). Without it and without Upstash, the server signs cookies with a predictable fallback key.
- **LinkedIn URL:** replace the placeholder in `src/config/brand.ts` (`author.linkedin`).
- **Live URL:** after deploying, set `liveUrl` in `src/config/brand.ts`; the README link is a placeholder until then.
- **Licence:** `package.json` says MIT but there is no `LICENSE` file yet. The word list has to stay CC BY-SA 4.0 whatever you pick for the code.
- **Screen reader check:** play Level 1 once with VoiceOver or NVDA and note anything confusing.
