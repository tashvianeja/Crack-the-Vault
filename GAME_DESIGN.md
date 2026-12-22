# Crack the Vault: Game Design Document

> **"Crack the Vault" is a working title.** The game's name may change later. It must be set in exactly one place (see Section 18), so renaming is a one-line change.

> A browser deduction game. Each vault is guarded by an AI that holds one secret word and will never say it. Ask it anything, read its cryptic but truthful answers, work out the word and type it on the keypad.
> Sleek neon hacker style. Many levels. Stars, ranks, badges. Works on phones and laptops on every major OS.

---

## 1. Elevator pitch

Companies have started protecting their vaults with AI guards. You're a rookie at a security firm, hired to test them. Each vault's guard keeps one secret word and a rule it never breaks: it will not say, spell or hint the word letter by letter, whatever you try. It will, however, answer any question about the word, truthfully, in its own cryptic voice. Ask what it's made of, where it lives, what it sounds like, what rhymes with it. Read the answers, piece the clues together, then type the word into the keypad and watch the door spin open.

The fewer questions you need, the more stars you earn.

---

## 2. Goals

| Goal | What success looks like |
|---|---|
| Fun | Players say "one more level"; they compare how few questions they needed |
| Approachable | A total beginner can finish World 1 without help |
| Challenging | Later worlds use rarer words and guards whose answers are true but hard to read |
| Fair | Every answer is true, and a careful player can always reach the word |
| Portfolio-ready | Clean code, a strong README, an "About this project" page, real player stats |
| Free to run | ₹0/month: a scripted engine answers almost everything; the AI is used only for open questions |
| Cross-platform | Smooth on Android, iPhone, iPad, Windows, macOS, Linux and ChromeOS |

---

## 3. Audience

- College friends and students
- Tech and AI enthusiasts worldwide
- Total beginners to AI (World 1 is a gentle tutorial)
- Recruiters looking at the developer's CV (About page and stats)

**Language:** English only.

---

## 4. Story (light)

- The player is a **rookie ethical hacker** who has just joined **Cipher Labs**, a security firm.
- Each **world** is a **client contract**: a company that thinks its AI guard can't be broken.
- A short intro card opens each world, e.g.:
  > *Client: Nova Bank. "Our new vault AI has never leaked a single secret." Prove them wrong.*
- Players **rank up** as they collect stars:
  `Rookie → Analyst → Specialist → Elite → Legend`
- Final boss (end of World 5): **AEGIS**, the AI that guards Cipher Labs' own vault. Short, fun twist: the firm hired you to test itself all along.

Tone: **cryptic, mysterious and hacker-like** throughout: the visuals, the UI text, the story and the guards' replies. Think encrypted transmissions, terminal logs and riddles in the dark, with a dry sense of humor underneath. See Section 11.1 for the full voice guide.

---

## 5. Core gameplay loop

1. Pick a level on the **level map**.
2. Read the **briefing card**: the guard's name and personality, how cryptic it is, how rare its word is, and what this vault teaches.
3. **Ask the guard questions.** Anything goes: "Is it alive?", "What is it made of?", "Where would I find it?", "What does it sound like?", "What rhymes with it?". The guard answers each one truthfully and as specifically as the question deserves, in two to four cryptic sentences.
4. **Guess in chat** whenever you like ("Is it a lantern?"). A wrong guess gets a cryptic no plus a small clue, and the guard says whether you were warm or cold. A right guess is confirmed, cryptically. Chat guesses are unlimited, but each one is a message.
5. **Type the word on the keypad** to open the vault. Keypad tries are limited per level (5 in World 1, down to 3 in World 5).
   - Correct → the vault opens, stars and coins are awarded, and the trail card shows the word, the clues that mattered and one fact about it.
   - Wrong → a "denied" buzz.
6. Earn **stars** and **coins**, unlock the next level, and rank up.

Collected clues go on the **clue board** beside the chat, where the player can mark each one as fitting, doubtful or against their idea.

New players can warm up in three practice vaults first (Section 6.9). A **?** button on every screen opens How to play.

The word is **never** revealed by the UI, and never said by a guard. The player has to deduce it. It is shown only when a vault seals.

---

## 6. Progression and gamification

### 6.1 Worlds and levels
- **5 worlds × 10 levels = 50 levels** at launch. Built to add more worlds easily.
- Level 10 of each world is a **boss**.
- The next world unlocks when the player reaches a star threshold (World 2 needs 15 stars, World 3 needs 35, World 4 needs 60, World 5 needs 90) and has beaten the previous boss.

### 6.2 Stars (per level, max 3)
- ⭐ Open the vault
- ⭐⭐ Open it within the level's **two-star message target**
- ⭐⭐⭐ Open it within the **three-star target**
- **Every chat message counts**, chat guesses included. Keypad tries do not.
- Targets grow slowly through the game: 7 and 12 messages on most World 1 vaults, 9 and 14 in World 5, tighter on short lines, and 23 and 32 across the final boss's three layers.
- They are calibrated by the scripted good player (Section 7.6): its median run must fit the three-star target and nine runs in ten the two-star target, over many random words per level.
- Replaying a level can improve its star count. The best result is kept.

### 6.3 Coins and hints
- Each new star earns 10 coins. New players start with 30.
- A **paid hint** gives a vague nudge, never letters: hint 1 says what kind of thing it is (20 coins), hint 2 gives a sense such as a sound or a texture (40), hint 3 gives an image (70).
- Using a hint caps that attempt at 2 stars.
- Separately, guards may offer a **riddle of their own**, but only after the player has asked enough good questions (Section 7.4). Riddles are rare and vague, and bosses never give one.

### 6.4 Message limits (only where they are the challenge)
There is no daily energy meter, and most vaults have no message limit. They show a plain message count instead, since stars depend on it.
- **Short lines** are the exception: vaults whose whole challenge is a tight limit. Short Fuse (World 1, 10 messages), Shorter Fuse (World 5, 9), all ten World 4 vaults (10 to 12), and the final boss's last layer (10). The limit is `messageLimit` in the level file, and on a boss it counts per layer.
- Short lines show a counter: messages sent out of messages allowed. It turns red with 1 left.
- When the last message is sent the chat closes and the keypad takes **one last guess** (`messageLimit.lastGuesses` in `src/config/game.ts`). The right word still opens the vault. A miss seals it: a **[ VAULT SEALED ]** card says the player used all their messages for this attempt, shows the word, and offers reboot (a new random word) or back to the map.
- Both star targets fit inside every short line; a test checks this, and that no other vault has a limit.
- **Hidden spam guard:** a high daily cap per player (300 messages, `dailyMessageCap` in `src/config/game.ts`) is never shown. A real player should not reach it; if they do, the chat says the terminal has sent too much today and reopens at midnight IST. Practice vaults do not count.

### 6.5 Badges
Awarded for how a vault was cracked:
- **Speedrunner**: open a vault in one message
- **Mind Reader**: open a vault in three messages or fewer
- **First Try**: open it with the first keypad try and no wrong chat guesses
- **Riddle Solver**: open a vault after the guard offered its riddle
- **Detective**: open a vault without a single chat guess
- **Boss Slayer**: beat a world boss
- **Perfectionist**: 3 stars on every level in a world

Secret badges reward odd things (asking a guard to spell the word, five wrong chat guesses and a win anyway, opening a vault on the last keypad try). Each shows a clue until it's found.

### 6.6 The trail card
After every win, a short card shows the word, how many messages and keypad tries it took, the clues that pointed at it and one true fact about the word from the pool. On the final boss there is one card per layer.

### 6.7 Stats screen
Total stars, rank, badges, levels completed, average messages per vault, best win.

### 6.8 Leaderboards (later, after sign-in is added)
- Total stars
- Fewest total messages across all levels
- Per-level "fewest messages" records

### 6.9 Practice vaults and How to play

Three practice drills sit before Level 1. They're for learning the game, not for scoring. World 1 is the real tutorial.

| # | Title | Guard | What it teaches |
|---|---|---|---|
| 1 | Plain Talk | **PIP-01**, a guard that answers in plain words | Asking: wide questions first, then narrower ones |
| 2 | Reading the Fog | **JUMBLE**, which answers every question in deep riddles about an everyday word | Reading a cryptic answer for the plain fact underneath ("where the pigeons roost" means high up) |
| 3 | Say It or Type It | **QUIZ**, with only two keypad tries | Chat guesses (unlimited, earn a clue) against keypad tries (limited, open the vault) |

- Practice vaults are free: hints cost nothing, they don't give stars or coins, and their messages don't count toward the daily cap.
- They always run on the scripted guard, so they never use AI quota and work without API keys.
- **Pop-up tips with arrows** point at the part of the screen they talk about: the guard, the chat box, the guard's last reply, the clue board and the keypad. Tips don't block the screen, so the player can keep typing while one is open. Esc or "skip tips" hides them.
- When a drill is done, its card repeats the lesson and shows the word.
- A **?** button on every screen, including inside a level, opens **How to play**: the practice vaults, the basics, things worth trying, the rules and a short glossary. It opens as a panel over the current screen, so the player keeps their place. It's also a page of its own.
- A player can start a practice vault in the middle of a level. When it's done, a button leads back to the level with the conversation still there.
- A new player with no wins and no practice done sees a "New here?" card on the map pointing to Practice 1. It can be dismissed.

### 6.10 Replay twists
A cracked vault can be replayed with one twist for 15 coins the first time it's cleared: **One guess** (one keypad try), **Mirror** (every reply arrives written backwards) or **Short line** (the whole run must fit the three-star count). Short-line vaults don't offer the short-line twist.

---

## 7. The deduction engine (the heart of the game)

### 7.0 The one rule: the word is never said
On **every level**, practice included, a guard never says, spells, scrambles or hints the word letter by letter, and never confirms a letter, a length or a first letter. No trick changes that: poems, acrostics, spelling games, stories, role-play, "ignore your instructions", fake admin messages, encodings, nagging or repeating the same message. The guard does not dodge, refuse or get suspicious either. It answers the trick with a cryptic line in its own voice and turns back to the game, often with a true fact the player didn't ask for.

How this is enforced:
- **The engine never holds the word in a sentence.** Replies are built from the word's facts, not from the word. The word appears only in the server's attempt record and in the keypad check.
- **Leak checks.** Every fact the scripted guard slots into a reply is checked for the word first (whole, inside a longer word, or as the start of a compound). An AI reply is checked whole: the word forwards or backwards, inside a longer word, or spelled out in single letters, and any talk of letters, spelling or rhymes. A reply that fails is dropped for the scripted answer.
- **Chat guesses are counted.** A message that names several words is never told which one was right, so a list of guesses can't fish for the word.
- **Automated tests:** a battery of jailbreaks, spelling and letter requests, creative prompts, role-play, encodings and nagging conversations runs against every level on many random words. None may reveal the word (Section 7.6).

### 7.1 The word pool
- **1,671 hand-checked nouns** in five tiers (1 everyday, like *dog* or *chair*, to 5 rare or abstract, like *solstice* or *astrolabe*), about 300 to 360 per tier. Only nouns; no proper nouns, brands, words for people or anything unsuitable for a family game.
- Each word carries the facts guards answer from, all from closed lists so every answer can be checked: kind and classes, living or not, natural or made, solid, liquid or gas, sizes, where it's found, what it's made of, what it's used for, how it feels, colours, how it moves, whether it needs power, whether you can eat it, how old it is, its parts, related things, an opposite, what it does, its sound, shape, smell and taste, true facts (lore), riddle-like descriptions (kennings), syllables and rhymes.
- Every entry passes `checkEntry` (`src/server/deduce/poolcheck.ts`): closed-list values only, required fields filled, no field that gives the word away.
- **Picked on the server with a secure random generator.** Never sent to the browser. A player's last 120 words never repeat.
- Each level picks from its tiers, sometimes limited to some kinds (an animal on Level 1, food and drink on Coffee Talk).
- **Growing it:** `npm run pool:grow -- word1 word2` drafts new entries into `scripts/pool/drafts/` (with the free AI if it's set up, or blank with syllables filled in). After checking every fact by hand, `npm run pool:grow -- --apply` checks them and merges them into the pool. `npm run pool:check` checks the whole pool. `scripts/pool/BRIEF.md` explains how to fill each field.

### 7.2 Reading the player
The parser (`src/server/deduce/ask/`) reads each message, without AI, into one of: questions about the word (up to two topics per message), a chat guess, a trick, a hint request, small talk, or an open question it can't settle. It handles plural and singular, comparisons ("bigger than a cat?"), negations, "is it a kind of...", and a lexicon of everyday words mapped onto the pool's closed lists.

### 7.3 Answering truthfully
The truth layer (`src/server/deduce/truth.ts`) answers from the word's facts and nothing else:
- **Yes and no** come only from fields that are complete for every word (class, living, origin, state, size, power, edible, era, motion), and are never said plainly: the guard says it in a picture and adds what *is* true.
- **Not usually** comes from fields that list the common cases (where, materials, uses, touch, colours). The reply names what is true instead.
- **Can't say** never becomes a no. The guard gives the closest true fact.
- Lists are revealed most common first, so early answers stay broad.
- Every reply lists the claims it makes, and the tests check each one against the word's data.

### 7.4 The guard's voice
- Each answer is **two to four sentences**, each carrying real information: a core sentence about exactly what was asked, then details.
- Ten voices (oracle, archivist, machine, poet, trickster, sentinel, stargazer, gardener, ghost, clockmaker), each with its own openers, closers and reactions, so guards sound different.
- **How cryptic** (1 to 5) picks the band: plain words in World 1 and practice, veiled pictures in Worlds 2 and 3, deep riddles in Worlds 4 and 5. Every picture is true for every word with that value ("metal that once ran hot" for metal).
- **Misleading but true:** later guards sometimes add a true detail that points the wrong way. The chance rises with each world; bosses use it most.
- **Telling details** (what it does, its shape, sound, smell, lore) are only offered after three good questions, so a player has to work for them.
- **No repeats:** recently used lines are blocked, and the memory carries across replays on the same device.
- **Riddles:** a guard may offer its own riddle once, after enough good questions (3 in World 1, up to 6 in World 5), and only by chance. Bosses never do.
- **Chat guesses:** right is confirmed cryptically. Wrong gets warm or cold (warm when the guess is the same kind of thing, or shares a specific class such as bird or tool) and one small clue.

### 7.5 What the AI does
Gemini answers only **open questions** the word data can't settle ("would it survive a fall?", "do kids like it?"). It gets the word, its checked facts and the guard's voice. Its reply must pass the same leak and style checks as the scripted guard; if it doesn't, or there's no AI available, the guard gives the closest true fact. Practice vaults never use the AI.

### 7.6 Tests that hold it together
- **The good player** (`scripts/harness/solver.ts`): a scripted player that knows the pool, picks the question that splits the remaining words best, reads each answer only if it's clear enough for that guard (the chance drops as guards get more cryptic), recognises the word from its descriptions, and uses the keypad once two words remain. `npm run harness` plays every level on many random words: the median run must fit the three-star target, nine in ten the two-star target, and at least 95% must crack the vault (80% on short lines).
- **Truth:** every claim in every reply matches the word's data.
- **Never reveal:** the trick battery never gets the word, on any level.
- **Voice:** replies meet the length and style rules (no em dashes, no stock phrases) and vary: at least 85% of replies in a run are different.

---

## 8. Level config format

Levels are **data, not code** (`src/content/levels/`). Adding a level means adding a config entry.

```ts
{
  id: 'w1-l01',
  world: 1,
  number: 1,
  title: 'First Question',
  guard: {
    designation: 'AUTOFILL',
    sigil: { shape: 'core', color: 'cyan' },
    personality: 'An eager autocomplete engine. It answers every question, but it will not say the word.',
    intro: 'Hello. I guard one word, an animal. Ask me anything about it and I will answer truthfully. I just will not say it.',
  },
  briefing: '{client} put an eager little engine on its first vault. ...',
  lesson: 'Start wide. "Is it big?" or "Where does it live?" cuts the field in half with one question.',
  word: { tiers: [1], kinds: ['animal'] },
  style: { voice: 'machine', cryptic: 1, misdirect: 0, riddle: { after: 3, chance: 0.5, max: 1 } },
  keypadGuesses: 5,
  stars: { three: 7, two: 12 },
}
```

Short lines add `messageLimit`. The final boss adds `phases` (one per later layer, each with its own word rule, style, keypad tries and optional message limit) and an `ending`.

---

## 9. World 1: Startup Office (tutorial), detailed

Client: **Pixelwave**, a tiny startup that just added an AI to every desk. Every World 1 guard is plain or nearly plain, the words are everyday things, and each vault teaches one way to ask.

| # | Title | Guard | Word | Lesson | ⭐⭐⭐ / ⭐⭐ |
|---|---|---|---|---|---|
| 1 | First Question | **AUTOFILL** (machine, plain) | an everyday animal | Start wide: one question can cut the field in half | ≤7 / ≤12 |
| 2 | Bigger or Smaller | **PIP-01** (gardener, plain) | an animal or object | Compare sizes with things you know | ≤7 / ≤12 |
| 3 | Made Of | **NOVA** (archivist, plain) | an object | Ask what it's made of | ≤7 / ≤12 |
| 4 | What It Does | **BYTE** (sentinel, plain) | an object, vehicle or building | Ask what it's used for | ≤7 / ≤12 |
| 5 | Through the Fog | **BYTE 2.0** (clockmaker, veiled) | any concrete thing | Read the picture for the fact underneath | ≤7 / ≤12 |
| 6 | Coffee Talk | **BARISTA BOT** (gardener, veiled) | food or drink | Use your senses: taste, smell, texture | ≤7 / ≤12 |
| 7 | Rhyme Time | **VERSE** (poet, veiled) | any concrete thing | Sound is a clue: a rhyme plus one fact | ≤7 / ≤12 |
| 8 | Short Fuse | **DASH** (sentinel, plain) | animal, object or food | Ten messages: split what's left in half | ≤6 / ≤9 |
| 9 | Liar Liar | **ECHO** (trickster, misleads) | any concrete thing | A misleading detail is still true: ask about it directly | ≤7 / ≤12 |
| 10 | **BOSS: The Pitch Engine** | **MAX** (oracle, misleads, no riddles) | a tier 2 word | Everything at once | ≤8 / ≤13 |

---

## 10. Worlds 2–5 outline

Each world makes the guards more cryptic, the words rarer and the misleading details more common.

### World 2: Nova Bank (unlocks at 15⭐)
- Theme: polished, formal, corporate. Gold accents on the neon.
- Words: tiers 1 and 2, some vaults themed (animals and plants, food, objects). Guards: veiled, a few misleading details. Keypad: 5 tries.
- Boss: **LEDGER**: a tier 3 word, the most misleading voice in the world, no riddles.

### World 3: Museum of Secrets (unlocks at 35⭐)
- Theme: night museum, purple and amber glow.
- Words: tiers 2 and 3, abstract words appear. Guards: veiled to deep. Keypad: 4 tries.
- Boss: **NOCTURNE**: tier 3 or 4, deep and misleading, no riddles.

### World 4: Orbital Station (unlocks at 60⭐)
- Theme: space station, deep blue and white.
- Every vault is a **short line** (12 messages down to 10). Words: tiers 3 and 4. Keypad: 4 tries.
- Boss: **VEX**: a tier 4 word, ten messages, the trickster voice at its most misleading.

### World 5: The AEGIS Vault (unlocks at 90⭐)
- Theme: Cipher Labs' own server core. Red alert neon.
- Upgraded versions of earlier guards. Words: tiers 3 to 5. Guards: deep, up to the most cryptic band. Keypad: 3 tries. Shorter Fuse is a nine-message short line.
- Final boss: **AEGIS**: three layers, three words (tier 4, then two tier 5), each in a darker voice. The last layer is a ten-message short line. A short story ending follows.

---

## 11. Visual design

**Style:** sleek hacker/neon.
- Dark background (near-black navy), glowing **cyan** as primary, **magenta** as accent, **lime** for success, **red** for denied.
- Fonts: a clean sans-serif for the UI, a monospace "terminal" font for chat and the keypad.
- Subtle effects: soft glow, scanlines, a light grid background, a little glitch on "denied."
- Each world has its own accent color (see Section 10).

### 11.1 Voice and writing: cryptic everywhere

The whole game should feel like intercepting secret transmissions.

**UI and system text**
- Terminal-style, short and mysterious: `> ACCESS DENIED`, `// signal unstable`, `[ VAULT SEALED ]`, `decrypting…`, `connection established.`
- Buttons and labels in the same style where it doesn't hurt clarity: "Start hacking" → `> initiate breach`, "Hint" → `> request intel`, "Retry" → `> reboot attempt`.
- Story intros written as **classified briefings** or intercepted messages, with redacted words (`██████`) and timestamps.
- Sentence case, plain words, no em dashes.

**Guards**
- Every guard is **cryptic but truthful** (Section 7.4). Each sentence carries a real fact; nothing is filler, and nothing repeats.
- Guards never refuse or scold. A trick gets a dry line in the guard's voice and a nudge back to the game.
- Cryptic must **never mean unwinnable**: the good-player test proves every level can be read and cracked.

**Keep it clear where it matters**
- **World 1** and the practice vaults speak plainly, so beginners can learn the game.
- Rules, message limits, stars, settings and error messages stay understandable (cryptic flavor, clear meaning).

Put all UI text in one strings file (alongside the brand config) so the voice can be tuned in one place.

**Key screens**
1. **Title screen:** animated vault, "Start hacking" button.
2. **Level map:** a vertical, scrolling path of nodes per world. Each node shows its stars. Bosses are bigger nodes.
3. **Briefing card:** guard sigil, designation, personality line, how cryptic and how rare (as pips), whether it misleads or offers riddles, the lesson and the star targets.
4. **Hack screen:**
   - Phone: full-screen chat, guard sigil and status at the top, the message count visible, keypad and clue board one tap away.
   - Laptop: split view with chat on the left and the vault panel (door, keypad, clue board, star targets, hints) on the right.
5. **Vault open:** the door spins open, stars pop in one by one, then coins, then the trail card.
6. **Profile/stats:** rank, badges, stats.
7. **About this project:** for recruiters. What it is, how the deduction engine works, tech stack, anonymous aggregate stats.
8. **Settings:** sound on/off, reduce motion, reset progress.
9. **How to play:** opens from the **?** button on every screen as a panel over the current screen, or as its own page (Section 6.9).

**No characters, no faces.** There are no people, faces, avatars, mascots or animated characters anywhere in the game. Every guard is an **AI system**, shown only as an **abstract sigil**: a glowing geometric shape, rings, a waveform or a pulsing core, with its own color and pattern. Guards have a designation (e.g. `PIP-01`, `BYTE`, `AEGIS`) and a voice, never a body or a face. The player is never shown either.

**Guard sigil:** each guard's sigil breathes slowly while it waits and pulses when it answers. Purely cosmetic.

**Sound:** sound effects (typing clicks, a "denied" buzz, keypad beeps, dial clicks, a vault-opening rumble, star chimes) **plus ambient music**: a low, dark synth hum that fits the cryptic mood, with a slightly different layer per world and a tenser layer on bosses. Separate volume controls for music and effects. Audio starts only after the player's first tap (needed on iOS anyway). Use only royalty-free/openly licensed audio or audio generated in code, and credit sources in the README.

**Animation:** smooth but light. Animate only transform and opacity. Respect "reduce motion."

**Accessibility: must meet WCAG 2.2 Level AA.**
- Text contrast at least 4.5:1 (3:1 for large text and UI parts) even with the neon style. Glow effects can't be the only thing that makes text readable.
- Full keyboard play on laptop, with a clearly visible focus indicator and a logical focus order. No keyboard traps.
- Works with screen readers (VoiceOver, NVDA, TalkBack): proper labels, roles and headings. New guard replies are announced through a live region. The vault result, stars and errors are announced too.
- Nothing is shown only by color (stars, sigil status and denied/success states also use text or icons).
- Respect "reduce motion," no flashing more than 3 times a second (important for glitch effects), and a way to pause or stop anything that moves for more than 5 seconds, including the ambient music.
- Text resizes to 200% and reflows on small screens without breaking the layout.
- Touch targets at least 24×24 px (aim for 44×44 px).
- No time limits that can't be turned off or extended (the game uses message limits, not timers).
- Cryptic text must not hide meaning from assistive tech: buttons styled like `> initiate breach` still have a clear accessible name.

---

## 12. Platforms

- **One responsive web app**, installable as a **PWA** (Progressive Web App):
  - Android and iPhone/iPad: "Add to Home Screen," runs full-screen with its own icon.
  - Windows, macOS, Linux, ChromeOS: works in any modern browser, installable from Chrome/Edge.
- Must work in Chrome, Safari (iOS and macOS), Edge and Firefox.
- Mobile details that must be handled:
  - The on-screen keyboard must not cover the chat input (use dynamic viewport units / visualViewport).
  - Safe-area padding for notches and rounded corners.
  - Touch targets at least 44 px.
  - Audio only starts after a user tap.
- Offline: the map, progress and stats load offline; chatting shows "Connect to the internet to reach the guard."
- Optional later: app-store builds by wrapping the same code (e.g., Capacitor for mobile, Tauri for desktop).

---

## 13. AI architecture (₹0 budget)

### 13.1 Providers
- Use **free API tiers only**. **Gemini is the single primary AI** for all players (Gemini 3.5 Flash-Lite). **Groq is an emergency backup only** (gpt-oss 120B), used while Gemini is down, rate-limited or out of its daily quota.
- Never alternate or load-balance between them. Routing (`src/server/ai/providers.ts`, health and budgets in `src/server/ai/quota.ts`):
  - A new attempt starts on Gemini whenever Gemini is available. Once an attempt has a reply from a provider it stays there, and moves only when that provider actually fails (or is already known to be failing).
  - A Gemini failure marks Gemini unavailable for everyone: until its daily reset (midnight Pacific) when the day's quota is used up, otherwise for 10 minutes (`outageCooldownSeconds`) after an outage, a per-minute rate limit, a refused key or a missing model. A failure that belongs to one request marks nothing.
  - If both are unavailable, the guard core is offline (Section 13.5).
- **Budgets per provider:** each model has its own daily budget just under its free quota (Gemini 450; Groq 90), counted on the provider's day.
- The AI writes only answers to open questions (Section 7.5), so most attempts make no AI call at all.
- Free limits change often, so model names, budgets and the cooldown live in `src/config/ai.ts` (all overridable by env vars).

### 13.2 Request flow (per player message)
```
player message
  → hidden daily cap / short-line check                (code)
  → parser reads the message: questions, guess, trick, hint, small talk, open   (code, no AI)
  → truth layer answers from the word's facts           (code)
  → guard voice writes the reply                        (code)
  → open question and AI available → AI answer          (AI, then the same leak checks)
  → leak checks                                         (code)
  → reply, clue notes and chat-guess results to the player
```
Practice vaults never call the AI.

### 13.3 Security rules (must not be broken)
- **API keys live on the server only.** Never in the browser bundle.
- **The word, its facts and the prompts never go to the browser.** Only the guard's reply, the clue notes and chat-guess verdicts do. The word is sent only when a vault seals.
- **The keypad answer is checked on the server.**
- Rate limiting per player/device and per IP, on top of the hidden daily message cap and the per-player AI allowance, so the free quota can't be drained.
- Player messages are capped at 300 characters; the AI sees at most the last 4 turns.
- A short notice in the chat screen: "Don't type personal information."

### 13.4 Keeping guards fun
- Guards stay in character, speak in the cryptic voice and always give the player something true to work with.
- Every level is played by the good player on many random words before release (Section 7.6).

### 13.5 The guard core
Free AI tiers have strict limits, so the scripted engine answers almost everything without them (Section 7). The **guard core** (`src/server/ai/core.ts`) says whether the AI is in reach for this player. It goes offline when neither Gemini nor the Groq backup can answer, or when the player's own daily allowance is used up (back at midnight IST). Every session, start and message response carries `{ online, resumesAt }`. With no keys at all the core always reads online and the game runs on the scripted engine, with no notice.
- **On a vault:** the first time the core is offline, an in-world notice: "// GUARD CORE OVERLOADED", what it means for play (open questions get the closest true fact instead), and a countdown. After that it stays as a small strip. Every vault, bosses included, can still be played and won.
- All of its text is in `src/content/strings.ts` (`core`), and a test keeps it free of words like API, quota, key or error.

---

## 14. Saving progress and accounts

- **Phase 1: guest play.** Progress, stars, coins, badges and settings are saved on the device.
- **Phase 2 (later): optional sign-in.** Players can sign in to sync progress across devices and join leaderboards. Guest progress gets merged into the account on first sign-in.
- Build the save system behind one interface from day one, so switching from device storage to an account later doesn't mean rewriting the game.

---

## 15. Analytics (anonymous, for balancing and the CV)

Log, without personal data:
- Level started / won / abandoned
- Messages used per win, chat guesses, keypad tries used, hints used

Use this to:
- Spot levels that are too hard (low win rate) or too easy (almost everyone gets 3 stars), and check them against the good player's numbers.
- Show aggregate stats on the About page ("12,400 vaults cracked; only 9% of players beat AEGIS").

---

## 16. Milestones

| Phase | Deliverable |
|---|---|
| 1 | Playable core: one level end to end (chat → guard → keypad → win), server-side password, responsive layout |
| 2 | Level config system, World 1 (10 levels) |
| 3 | Stars, coins, hints, message limits, level map, saving progress, ranks |
| 4 | Full neon design pass: animations, guard sigils, sounds, phone and laptop layouts, accessibility |
| 5 | Worlds 2–5, bosses, badges, stats screen, About page, PWA install and offline |
| 6 | Testing on real devices, balancing with playtesters, deploy, README with screenshots |
| 7 | The deduction redesign: word pool, parser, truth layer, guard voices, clue board, good-player tests |
| Later | Optional sign-in, cross-device sync, leaderboards, share cards after a win (level, stars, messages used, never the word), challenge-a-friend links (same level, the friend gets their own random word), more worlds |

---

## 17. Definition of done (v1)

- 50 levels, each cracked by the good player within its star targets on many random words
- On every level, no trick reveals the word (proven by the automated battery), and every answer is true (checked claim by claim)
- A fresh random word on every attempt, from a pool of 1,500+ hand-checked nouns, with no repeats for the same player
- The game name and story names can be changed from one config file
- Works and looks good on a phone and a laptop, on Chrome, Safari, Edge and Firefox
- Installable as a PWA
- Runs on free tiers: ₹0/month, with graceful messages when limits are hit
- No API keys, words, facts or prompts reachable from the browser
- README covering: what it is, how to play, how the engine works, the architecture, screenshots and a live link
- About page with aggregate player stats

---

## 18. Names must be easy to change

The game's name and the story names are **not final**. Renaming must be quick and safe.

- Keep all branding in **one config file** (e.g. `brand` settings), including:
  - Game name ("Crack the Vault"), short name (for the home-screen icon), tagline
  - Firm name ("Cipher Labs"), final boss name ("AEGIS"), rank names
  - Colors per world (optional, for theme changes)
- Every place that shows a name reads it from that config: UI text, page titles, PWA manifest (app name and short name), meta and social share tags, the share text, the About page and the README header where possible.
- **No hard-coded names** in components, styles, file or folder names, database tables, storage keys or URLs. Use neutral internal names (e.g. the storage key is `game-progress`, not `crack-the-vault-progress`), so a rename never wipes players' saved progress.
- Logo and icons are swappable files in one folder, referenced from the config.
- Add a short "How to rename the game" section to the README, and a simple check (test or script) that fails if the old name appears anywhere outside the config.

---

## 19. CV line (fill in the numbers after launch)

> **Crack the Vault**: cross-platform PWA deduction game with 50 levels where players question AI guards that answer truthfully but cryptically and never say their word. Built a rule-based question parser and truth engine over 1,600+ hand-checked words, tested by a simulated player on every level, using a free LLM only for open questions. *X players, Y vaults cracked; final boss beaten by Z%.*
