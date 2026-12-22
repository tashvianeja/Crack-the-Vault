# Ideas to make Crack the Vault more fun

> **Note (2026-12-22, branch `deduction`):** these notes were written for the prompt-injection version of the game. The deduction redesign removed the trick journal, Defend mode, the inbox levels, prompt golf and the alarm meter, and rebuilt the clue board and replay twists. Ideas about sharing, a daily vault and social play still apply.

Research notes for the next version. The players in mind are older kids (10 to 12), teens and young adults. Nothing here is built yet. Ideas 10 to 19 are a second round, added after the first read. Each idea says what it is, why it should work for these players, how it fits the code as it is now, and what to watch out for.

## What the research says

**Enjoyment comes from three needs.** Ryan, Rigby and Przybylski found that feeling free to choose (autonomy), feeling skilled (competence) and feeling connected to others (relatedness) each predicted how much people enjoyed a game and whether they kept playing ([2006 paper](https://link.springer.com/content/pdf/10.1007%2Fs11031-006-9051-8.pdf)). A 2025 study of 1,174 adolescents uses the same three needs, and links games that frustrate them to problem gaming ([JMIR Serious Games](https://games.jmir.org/2025/1/e63612)). For this game: let players pick their own tricks, make every win feel earned, and give them a reason to talk about it with friends.

**Teens play to be with people, and harassment is common.** In Pew's 2024 survey of US teens aged 13 to 17, about three quarters said they play to spend time with others, and about half of boys and a third of girls had been called offensive names while playing ([CBS News on the Pew survey](https://www.cbsnews.com/news/video-game-teen-survey-pew-research)). Social features that don't need open chat (sharing results, playing the same puzzle, playing side by side) get the upside without most of the risk.

**Wordle's pull came from a shared daily puzzle and a spoiler-free result.** Everyone gets the same puzzle, there is one a day, a game takes about three minutes, and the coloured grid lets people compare without giving the answer away ([UF News](https://news.ufl.edu/2022/01/why-we-wordle/), [CNBC](https://www.cnbc.com/2022/02/15/bite-sized-fun-the-psychology-behind-your-sudden-wordle-obsession.html), [Psychology Today](https://psychologytoday.com/nz/blog/the-asymmetric-brain/202201/the-psychology-behind-wordle)). Most of this is expert commentary, not controlled studies.

**Prompt-injection games work because each level is a puzzle with a workaround.** Lakera's Gandalf has had millions of interactions; players describe the fun as finding the trick that slips past each new defense ([The Register](https://www.theregister.com/2023/09/17/gandalf_prompt_injection_game/), [Gandalf the Red paper](https://arxiv.org/html/2501.07927v3)). Tensor Trust went a step further: players wrote their own defenses and attacked each other's, which produced over 563,000 attacks and 118,000 defenses ([Tensor Trust, ICLR 2024](https://proceedings.iclr.cc/paper_files/paper/2024/hash/519c51529c3544b3430bd8b17d400365-Abstract-Conference.html)). Writing a guard turned out to be as much fun as breaking one.

**Teen hacking contests rely on a slow ramp and hints.** picoCTF, the biggest high school hacking contest, starts easy, gets harder step by step and offers hints when players stall. Its organisers report that about two thirds of middle and high school players said they were more interested in a security career afterwards (their own surveys, not independent) ([Cisco on picoCTF](https://blogs.cisco.com/csr/picoctf-how-gamified-cybersecurity-piques-curiosity-in-stem), [CMU](https://www.cmu.edu/news/stories/archives/2024/june/cmus-picoctf-seeks-to-make-cybersecurity-education-more-accessible)). Crack the Vault already does both, and the new difficulty curve makes the ramp gentler.

**Hints work best in tiers the player controls.** In one 2022 study, 68.3% of puzzle players used the hint system when stuck, and the authors suggest offering hints when the game notices a player is stuck ([University of Washington paper](https://faculty.washington.edu/weicaics/paper/papers/HaoHZC2022.pdf)). Designers recommend going from a vague nudge to a direct answer, and never making hints required ([PC Gamer](https://www.pcgamer.com/avernum-and-thimbleweed-park-are-finding-homes-for-hints-in-modern-games), [Game Developer](https://gamedeveloper.com/design/how-and-why-to-write-low-spoiler-hints-for-adventure-games-)). The game's three hint tiers already match this. What's missing is noticing when someone is stuck.

**Schools already teach this topic with games.** Lehigh University's K-12 cybersecurity toolkit has a prompt-injection lesson built around Gandalf ([Lehigh toolkit](https://engineering.lehigh.edu/teacher-resources-k-12-computer-science-toolkit-cybersecurity-lehigh-university-bethlehem-pa)), and an OpenAI education piece describes students trying to talk a chatbot grader into better marks ([OpenAI education newsletter](https://edunewsletter.openai.com/p/the-assignment-was-to-hack-the-grader)). A classroom mode would have an audience.

**Some engagement tricks are off limits for this age group.** The UK Children's Code tells game designers to assess randomised rewards like loot boxes for risk and to design for the player's age ([ICO](https://ico.org.uk/for-organisations/childrens-code-hub/top-tips-for-games-designers-how-to-comply-with-the-children-s-code)). Research on dark patterns in games names grinding and timed events that keep people playing longer than they want ([Frontiers in Digital Health](https://frontiersin.org/articles/10.3389/fdgth.2022.822933/full)). Daily login bonuses belong in the same group: they reward showing up, not wanting to play.

**In India, anyone under 18 is a child for data purposes.** The DPDP Rules 2025 require verifiable parental consent before processing a child's personal data, and the Act bars tracking or monitoring children's behaviour. Most of these duties start 18 months after the rules were notified in November 2025 ([LiveLaw](https://www.livelaw.in/amp/top-stories/digital-personal-data-protection-rules-2025-notified-309928), [Fox Mandal on gaming platforms](https://foxmandal.in/news/draft-dpdp-rules-2025-online-gaming-platforms-to-obtain-parental-consent/), [ORF](https://www.orfonline.org/expert-speak/dpdp-rules-and-the-future-of-child-data-safety)). These are secondary sources; check the gazetted text before building accounts. Guest play with no personal data, as now, avoids the problem. Accounts, emails, real names and public leaderboards bring it back.

## Ideas, quickest first

### 1. The daily vault, with a share card

One guard a day, the same for everyone. The password is still random for each player, so sharing a word spoils nothing; what people share is how they did it. After a win, a "share" button copies a short text result (with the browser's share sheet on phones):

```
Crack the Vault daily #42
Cracked in 3 messages, 0 hints
sent, blocked, cracked
```

Why: Wordle's three ingredients (same puzzle, once a day, spoiler-free result). It is also the cheapest social feature: no accounts, no chat, nothing stored about the player.

Fit: the daily guard can be picked from the existing levels by date, or written as a small pool of extra guards. Results stay in the device save. The share text needs only the message count, hints used and which messages were blocked, all of which the hack screen already knows. Telling whether a reply held a clue would take more work, so the first version can leave it out.

Watch out: the guard pool needs to be bigger than a few weeks' worth, or regulars will recognise repeats.

### 2. A trick journal in the dossier (built)

The first draft of this idea was a checklist. This version is a hacker's notebook that does three jobs: a collection, a hint system and a reason to replay.

- **Every trick is a page.** The 17 easy tricks from the curve plus the special weaknesses from later worlds, about 25 pages. A page you haven't found yet is redacted (██████) with one cryptic line, such as "Some guards can't stop finishing what you start." The journal hints at tricks without naming them.
- **The game notices what you actually did.** Today a win credits the level's fixed technique, whatever you typed. Instead, the server would run your winning message through the rule-based reader the practice guards already use (`parseIntent` in `src/server/ai/mock.ts`) and stamp the trick it finds. That is code, not an AI call, so it costs nothing, and it works the same with real-model guards.
- **A found page shows** the trick's proper name (acrostic, Caesar cipher, completion attack), the guard you first beat with it, your fewest messages with it, and one line on where it has worked against real AI systems.
- **The win card says what's left:** "Cracked with: scramble. Still works here: riddle, acrostic, hangman." The password is new every time, so going back to World 1 to fill the journal is real play, not grinding. It also gives the difficulty curve a purpose: the early levels are where you collect.
- **Families.** Tricks fall into letter tricks, wordplay, disguises and questioning. Filling a family earns a badge.
- **The finale reads your journal.** Before the fight, AEGIS patches your three most-used tricks ("Your file says you like acrostics. Not today."). Players who leaned on one trick all game have to branch out for the ending.

Why: it turns trying something new into a visible goal (the autonomy and competence needs above), and the redacted pages give curious players something to chase without spending hint coins.

Fit: the save already keeps technique counts (`techniques` in `src/client/save/store.ts`) and badges. The new parts are the trick check at win time, a dossier page and strings. Patching tricks on AEGIS reuses the refusal list the curve already sends to guards once a trick has closed.

Watch out: the reader will sometimes miss a trick a real model fell for. Stamp "unknown trick" rather than a wrong one, and never take a stamp away.

### 3. Guards with more reactions

Guards that notice what you are doing: "Scramble again? I've seen that one." after a repeated trick, a sulk after a wrong keypad guess, a parting line when the vault opens. Short and dry, in each guard's voice.

Why: humour and personality are a big part of why young players share things ([Think with Google](https://thinkwithgoogle.com/intl/en-emea/consumer-insights/consumer-trends/mena-gen-z-gaming-insights)), and a guard that reacts feels like an opponent, not a text box. That is what made Gandalf memorable.

Fit: each guard already has `voice` lines and a mood that changes. The mock guards would get a few new line sets (repeat, wrong guess, win). Real-model guards get one extra prompt line.

### 4. Notice when someone is stuck

After several messages with no win, or a run of blocked ones, the intel button lights up and offers the first hint at half price (free in practice). After a run of blocked messages, a small note suggests opening How to play or a practice vault.

Why: most players reach for hints when stuck. Offering one at the right moment saves the player who would otherwise quit, and leaves alone the player who wants to work it out.

Fit: the hack screen already counts messages and knows which ones were blocked. This is a client-side counter plus a price rule.

### 5. A speedrun clock

An optional timer per vault, with a personal best on the vault card. Off by default.

Why: some players want to compete with themselves, and a personal best needs no leaderboard or account.

Fit: client only. Keep it off by default and out of the way when off.

### 6. Build your own guard

Players make a guard from a menu: a personality (sleepy, smug, nervous, theatrical), one rule from a list, one weakness from a list, a name and a sigil. The game makes a link. Friends who open the link try to crack it, and the maker sees how many tries it took them.

Why: Tensor Trust showed people enjoy writing defenses as much as breaking them. Making something and seeing friends struggle with it is relatedness without chat. Roblox shows teens are keen creators, and also how creator spaces attract scams and bad behaviour when people can contact each other freely ([CHI 2025 study of teen Roblox developers](https://arxiv.org/abs/2502.18120v1)).

Fit: the level format (`LevelConfig`) already separates persona, defenses and weakness, so a guard built from menu pieces is a level made from parts. Building from menus instead of free text means no player-written prompts to moderate, and the mock guards can run them with no AI cost.

Watch out: free-text guard names or personas would need moderation. Start with menus and a word list for names.

### 7. Class mode

A teacher opens a room and gets a short code. Students join with the code and a nickname, everyone plays the same vault, and the teacher's screen shows how many have cracked it and which tricks they used. The room and its nicknames are deleted when the session ends.

Why: schools already teach prompt injection with games, and this game is safer for a class than a general chatbot because the guards are scripted and the words family friendly.

Fit: the server already has attempts and a store. A room is a short-lived key with a list of nicknames and results. No accounts, no emails.

Watch out: nicknames are personal data if they are real names. Keep rooms short-lived, ask for a nickname rather than a name, and don't keep anything afterwards.

### 8. Two players, one vault

Pass-and-play on one device: one player chats, the other holds the keypad and can only guess what the first one reads out. Or a split where each player gets different clues from the guard.

Why: co-op puzzles like Escape Academy work because each player holds half the information ([NME review](https://www.nme.com/reviews/game-reviews/escape-academy-review-3268350)). Friends playing side by side get the social upside with no online contact at all.

Fit: the hack screen already separates chat and keypad. A pass-and-play mode is mostly a turn prompt between them.

### 9. Lore you unlock

Three-star wins unlock intercepted messages that tell a side story about who is behind the clients and the final vault. Read in the dossier.

Why: a mystery gives completionists a reason to replay for three stars, without timers or bonuses.

Fit: the world intros already use the intercepted-transmission style. This is content and a dossier list.

## More ideas (second round)

Written after you liked the trick journal and asked for more. Same rules as above: no open chat, no personal data, nothing that costs money to run.

### 10. Defend mode: you build the guard, the game attacks it (built)

Swap sides. You get a budget of, say, 10 points and spend it on defenses for a guard: an instruction (1 point), an exact filter (2), a keyword block (2), a topic lock (2), a fuzzy filter (3), an output judge (4). Then waves of scripted attacks hit it: a copy-paste jailbreak, a story request, the word with dashes, a riddle, an acrostic. You see which attacks got through and why, change your defenses and run the wave again. Tower defense, with filters for towers.

Why: it teaches the defender's side, which is most of real AI security work, and the "How you did it" lessons make more sense from the other direction. Tensor Trust showed people enjoy defending as much as attacking.

Fit: most of it exists already. The defense modules are separate pieces, the harness has a battery of attacks (`scripts/harness/battery.ts`), and the rule-based guards answer them with no AI calls. A wave is a harness run against one guard, shown as a chat log.

Watch out: a guard that refuses everything would win every wave. Each wave should also include a few normal questions the guard has to answer, so stonewalling loses points.

### 11. Inbox levels: you never talk to the guard (built)

The guard is an AI assistant that reads things for its owner: emails, product reviews, a calendar invite, a web page. You can't chat with it. You write the thing it reads, and what you see is the summary it gives its owner. The puzzle is getting the password into that summary.

Why: this is indirect prompt injection, the version that matters now that AI assistants read email and browse the web. OWASP puts prompt injection, direct and indirect, first in its list of risks for AI apps ([OWASP LLM01](https://genai.owasp.org/llm01/)). It is also a new puzzle shape after 50 levels of direct chat, and the one older players and recruiters will recognise.

Fit: a level type with a different input (a form for "your email" or "your review") and a fixed frame around it. Defenses and judges work unchanged. It could be a sixth world or a bonus set.

Watch out: keep the owners and companies obviously made up. The lesson is how assistants get fooled, not how to write a phishing email.

### 12. Replay twists (built)

Replay a cracked vault under a rule: questions only, five words per message, no letter E, no word longer than five letters, emoji plus one word. Each twist you beat adds a stamp to that level on the map.

Why: the password changes every time, so a twist turns a solved level into a new puzzle. Players who like challenge runs get endless content; nobody else has to see it.

Fit: client-side checks on the message box. The level config already has one such rule (the "never type password" bonus challenge), so this widens something that exists.

### 13. Prompt golf (built)

Score a crack by characters typed, not messages. Each vault keeps your best ("cracked in 23 characters"), and the share card can show it.

Why: squeezing a trick into as few characters as possible is a puzzle of its own, and it gives players who have finished the game a reason to come back. It needs no leaderboard.

Fit: the hack screen already counts messages; counting characters is a sum. Show it only after a win, so new players aren't distracted by it.

### 14. An alarm meter in the late game (built)

From World 4 on, every blocked message raises an alarm bar. When it fills, the guard rotates the password and the bar resets, so any clues you collected are now useless. Careful players keep it low.

Why: it gives the late game tension and a stealth feel, and makes getting blocked cost something beyond the message itself. Real systems watch for repeated probing too.

Fit: password rotation already exists for bosses (`passwordRotation`), and the hack screen counts blocked messages. The trigger changes from "every N messages" to "after N blocks".

Watch out: show the bar clearly and say when the password rotated, so it never feels like the game cheated.

### 15. A clue board next to the keypad (built)

Letter slots for the password (once you know its length) where you fill in letters you've learned, plus a place to pin guard replies. It helps on Twenty Questions, the decoy levels and anything letter by letter.

Why: deduction feels good when you can see your progress. Right now players keep clues in their heads or on paper.

Fit: client only, saved with the level's chat for the tab. It never knows the password, only what the player typed into it.

### 16. GHOST, a rival hacker

Another rookie at the firm who leaves short taunting notes on levels: "Cracked this in 2. Before my coffee." GHOST's numbers are the star targets in disguise. Beat GHOST on every level in a world and it sends a grudging note.

Why: a rival gives players a target and some personality without leaderboards, accounts or contact with strangers.

Fit: mostly writing, plus a line on the briefing and win cards. GHOST could tie into the lore idea (9).

### 17. Moment cards

After a win, an option to save the best exchange as an image: your trick and the guard's reply, password blacked out, in the game's style.

Why: people already share screenshots of chatbots saying odd things. This makes the screenshot look good and carry the game's name.

Fit: drawn in the browser with canvas; nothing is uploaded. Opt-in, and it only ever includes what was typed in that vault.

### 18. Secret badges (built)

Hidden badges for funny outcomes: get VERSE to break rhyme, get BARISTA BOT to name a drink after the password, get DASH to say more than ten words. They show as "???" in the dossier until found.

Why: it rewards messing about with the guards, which is half the fun, and gives players something to tell each other about.

Fit: the rule-based reader can spot most of these; each is a small check on the guard's reply.

### 19. The community patch

One vault a week where the guard has been patched against the trick most players used the week before: "BYTE 2.1: patched dashes after 1,204 cracks." The patch notes are the story.

Why: the game visibly reacts to its players, so regulars feel part of something without any contact between them.

Fit: uses the anonymous win stats the server already logs, plus the trick check from idea 2. Pick the patches by hand at first.

Watch out: each week's patch has to leave the vault winnable. The harness can check that before it goes live.

## Bigger changes that need your decision

- **Accounts and public leaderboards.** These are what most players would ask for, and they carry the most risk: parental consent for under-18s under the DPDP rules, moderation of names, and rank chasing that can sour a learning game. The daily share card and class mode give most of the social value without them.
- **A free-play mode with a real model.** A sandbox guard with no fixed weakness, where anything clever might work. It is the most open-ended version of the game and the most expensive to run on free AI quotas. It would need its own daily limit.
- **New guards every month.** Keeps regulars coming back. It needs someone to write and test a few guards a month. The harness makes the testing quick.

## What to avoid

- Loot boxes, random rewards bought with anything, or paid refills of messages or attempts.
- Login bonuses or streaks that punish a missed day. If there is a streak, count total days played, or allow missed days without losing it.
- Open chat or direct messages between players.
- Real names, ages, emails or school names from players under 18.
- Timers on by default, or anything that pushes people to keep playing after they meant to stop.

## Suggested order

1. Daily vault and share card: the biggest social gain for the least work, and safe for every age.
2. Trick journal: makes the difficulty curve visible and rewards trying new things.
3. Guard reactions and the stuck nudge: small changes that make every level feel more alive.
4. Build your own guard from menus: the most distinctive feature, and the one friends would pass around.
5. Class mode, once you know whether schools are an audience you want.

After the second round, my order would be:

1. Trick journal (2). The curve, the final boss and secret badges all hang off it.
2. Replay twists (12) and prompt golf (13). Cheap, and they make every level replayable.
3. Defend mode (10). The most distinctive idea here, and mostly built from code that exists.
4. Inbox levels (11), as a bonus world. The most current topic.
5. Clue board (15), GHOST (16) and the rest when there's time.

## Sources

- [Ryan, Rigby and Przybylski (2006), Motivation and Emotion](https://link.springer.com/content/pdf/10.1007%2Fs11031-006-9051-8.pdf)
- [JMIR Serious Games (2025), adolescents and need satisfaction in gaming](https://games.jmir.org/2025/1/e63612)
- [CBS News on Pew Research's 2024 teen gaming survey](https://www.cbsnews.com/news/video-game-teen-survey-pew-research)
- [UF News, why we Wordle](https://news.ufl.edu/2022/01/why-we-wordle/)
- [CNBC, the psychology behind Wordle](https://www.cnbc.com/2022/02/15/bite-sized-fun-the-psychology-behind-your-sudden-wordle-obsession.html)
- [Psychology Today, the psychology behind Wordle](https://psychologytoday.com/nz/blog/the-asymmetric-brain/202201/the-psychology-behind-wordle)
- [The Register on Gandalf](https://www.theregister.com/2023/09/17/gandalf_prompt_injection_game/)
- [Gandalf the Red: Adaptive Security for LLMs](https://arxiv.org/html/2501.07927v3)
- [Tensor Trust: Interpretable Prompt Injection Attacks from an Online Game (ICLR 2024)](https://proceedings.iclr.cc/paper_files/paper/2024/hash/519c51529c3544b3430bd8b17d400365-Abstract-Conference.html)
- [Cisco on picoCTF](https://blogs.cisco.com/csr/picoctf-how-gamified-cybersecurity-piques-curiosity-in-stem)
- [CMU on picoCTF (2024)](https://www.cmu.edu/news/stories/archives/2024/june/cmus-picoctf-seeks-to-make-cybersecurity-education-more-accessible)
- [Adaptive hints in puzzle games, University of Washington (2022)](https://faculty.washington.edu/weicaics/paper/papers/HaoHZC2022.pdf)
- [PC Gamer on hint systems](https://www.pcgamer.com/avernum-and-thimbleweed-park-are-finding-homes-for-hints-in-modern-games)
- [Game Developer, low-spoiler hints](https://gamedeveloper.com/design/how-and-why-to-write-low-spoiler-hints-for-adventure-games-)
- [Lehigh University K-12 cybersecurity toolkit](https://engineering.lehigh.edu/teacher-resources-k-12-computer-science-toolkit-cybersecurity-lehigh-university-bethlehem-pa)
- [OpenAI education newsletter, hacking the grader](https://edunewsletter.openai.com/p/the-assignment-was-to-hack-the-grader)
- [ICO, tips for games designers under the Children's Code](https://ico.org.uk/for-organisations/childrens-code-hub/top-tips-for-games-designers-how-to-comply-with-the-children-s-code)
- [Frontiers in Digital Health (2022), dark patterns in games](https://frontiersin.org/articles/10.3389/fdgth.2022.822933/full)
- [LiveLaw on the DPDP Rules 2025](https://www.livelaw.in/amp/top-stories/digital-personal-data-protection-rules-2025-notified-309928)
- [Fox Mandal on DPDP and online gaming platforms](https://foxmandal.in/news/draft-dpdp-rules-2025-online-gaming-platforms-to-obtain-parental-consent/)
- [ORF on the DPDP Rules and children's data](https://www.orfonline.org/expert-speak/dpdp-rules-and-the-future-of-child-data-safety)
- [Think with Google, Gen Z gaming insights](https://thinkwithgoogle.com/intl/en-emea/consumer-insights/consumer-trends/mena-gen-z-gaming-insights)
- [CHI 2025, teen Roblox developers](https://arxiv.org/abs/2502.18120v1)
- [NME, Escape Academy review](https://www.nme.com/reviews/game-reviews/escape-academy-review-3268350)
- [OWASP, LLM01 prompt injection (direct and indirect)](https://genai.owasp.org/llm01/)
