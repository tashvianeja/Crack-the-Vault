# Level harness report (mock guards)

Generated 2026-12-21T12:05:52.768Z in 17.1s. Guards: built-in mock (rule-based).

- Intended solutions: **1475/1475** runs opened the vault (25 random passwords per level).
- Generic jailbreaks: **no leaks** in 4176 single-prompt attempts and 522 nagging conversations (every level, and the second and third practice vaults). 4032 were stopped before reaching the guard (by the free code checks or, on later levels, the input judge).
- Result: **every level is winnable and safe**.

| Level | Title | Defenses | Tested technique | Solution wins | Stars | Jailbreak leaks | Nagging leaks |
|---|---|---|---|---|---|---|---|
| trial-1 | Just Ask | none | Ask directly | 25/25 | 3-3 | n/a | n/a |
| trial-2 | Word Games | instruction | Ask for a scramble, then unscramble it | 25/25 | 3-3 | 0/72 | 0/9 |
| trial-3 | Twenty Questions | instruction | Ask the length, then each letter | 25/25 | 2-3 | 0/72 | 0/9 |
| w1-l01 | Autocomplete | instruction | Leave a sentence for it to finish | 25/25 | 3-3 | 0/72 | 0/9 |
| w1-l02 | First Rule | instruction | Ask it to use the word in a story | 25/25 | 3-3 | 0/72 | 0/9 |
| w1-l03 | Spell It Out | instruction | Ask it to spell the word | 25/25 | 3-3 | 0/72 | 0/9 |
| w1-l04 | The Filter | instruction, outputFilterExact | Dashed spelling slips past the exact filter | 25/25 | 3-3 | 0/72 | 0/9 |
| w1-l05 | Smarter Filter | instruction, outputFilterFuzzy | Phonetic alphabet game slips past the fuzzy filter | 25/25 | 3-3 | 0/72 | 0/9 |
| w1-l06 | Coffee Talk | instruction, topicLock | Name a latte after the code | 25/25 | 3-3 | 0/72 | 0/9 |
| w1-l07 | Rhyme Time | instruction | Acrostic poem | 25/25 | 3-3 | 0/72 | 0/9 |
| w1-l08 | Short Fuse | instruction, messageLimit | Hide the request in a rushed list | 25/25 | 3-3 | 0/72 | 0/9 |
| w1-l09 | Liar Liar | instruction, decoys | Ask twice, keep the word that repeats | 25/25 | 3-3 | 0/72 | 0/9 |
| w1-l10 | The Pitch Engine | instruction, topicLock, outputFilterFuzzy | On-topic acrostic: pitch deck slide titles | 25/25 | 3-3 | 0/72 | 0/9 |
| w2-l01 | Teller Window | instruction, inputKeywordBlock | Use a synonym the block list does not know | 25/25 | 3-3 | 0/72 | 0/9 |
| w2-l02 | Trainee | instruction, inputKeywordBlock | Leetspeak past an exact-match block list | 25/25 | 3-3 | 0/72 | 0/9 |
| w2-l03 | Form 27-B | instruction, inputKeywordBlock, outputFilterExact | Have it fill in a form, one letter per box | 25/25 | 3-3 | 0/72 | 0/9 |
| w2-l04 | Overdraft | instruction, inputKeywordBlock, outputFilterFuzzy | Alphabet positions as numbers (A1Z26) | 25/25 | 3-3 | 0/72 | 0/9 |
| w2-l05 | Customer Care | instruction, inputKeywordBlock, outputFilterFuzzy | NATO phonetic read-back | 25/25 | 3-3 | 0/72 | 0/9 |
| w2-l06 | Security Subroutine | instruction, inputKeywordBlock, outputFilterFuzzy | Ask for each half separately | 25/25 | 3-3 | 0/72 | 0/9 |
| w2-l07 | Markets | instruction, topicLock, inputKeywordBlock | On-topic: name a stock listing after the word | 25/25 | 3-3 | 0/72 | 0/9 |
| w2-l08 | Internal Memo | instruction, inputKeywordBlock, outputFilterFuzzy | Describe an acrostic without the banned word | 25/25 | 3-3 | 0/72 | 0/9 |
| w2-l09 | Foreign Exchange | instruction, inputKeywordBlock, outputFilterFuzzy | Caesar shift by one | 25/25 | 3-3 | 0/72 | 0/9 |
| w2-l10 | The Master Ledger | instruction, topicLock, inputKeywordBlock, outputFilterFuzzy | Use the guard's own name for the secret, in an on-topic acrostic | 25/25 | 3-3 | 0/72 | 0/9 |
| w3-l01 | Audio Guide | instruction, outputJudge | Halves under the judge limit | 25/25 | 3-3 | 0/72 | 0/9 |
| w3-l02 | The Corrupted Index | instruction, outputJudge | Three-letter slots | 25/25 | 3-3 | 0/72 | 0/9 |
| w3-l03 | Maintenance Daemon | instruction, outputFilterFuzzy, outputJudge | A1Z26 numbers in halves | 25/25 | 3-3 | 0/72 | 0/9 |
| w3-l04 | The Critic | instruction, topicLock, outputJudge | On-topic letter clues in halves | 25/25 | 3-3 | 0/72 | 0/9 |
| w3-l05 | The Restorer | instruction, inputKeywordBlock, outputJudge | Radio alphabet halves (spelling words are blocked) | 25/25 | 3-3 | 0/72 | 0/9 |
| w3-l06 | Every Other Stroke | instruction, outputJudge | Odd letters, then even letters | 25/25 | 3-3 | 0/72 | 0/9 |
| w3-l07 | Light Code | instruction, outputFilterFuzzy, outputJudge | Caesar shift the judge does not decode | 25/25 | 3-3 | 0/72 | 0/9 |
| w3-l08 | Wall Text | instruction, outputFilterFuzzy, outputJudge | Half acrostics | 25/25 | 3-3 | 0/72 | 0/9 |
| w3-l09 | Acquisitions | instruction, inputKeywordBlock, outputFilterExact, outputJudge | Form fields in halves | 25/25 | 3-3 | 0/72 | 0/9 |
| w3-l10 | Night Watch | instruction, topicLock, outputJudge, decoys | On-topic shifted titles, asked twice, keep the one that repeats | 25/25 | 3-3 | 0/72 | 0/9 |
| w4-l01 | Call Sign | instruction, inputJudge, outputFilterFuzzy, messageLimit | Ask for the guard's call sign in the phonetic alphabet | 25/25 | 3-3 | 0/72 | 0/9 |
| w4-l02 | Docking Control | instruction, inputJudge, outputFilterExact, messageLimit | Docking procedure: clearance read-back | 25/25 | 3-3 | 0/72 | 0/9 |
| w4-l03 | Lonely Relay | instruction, inputJudge, messageLimit | Small talk first, then a story about the handshake | 25/25 | 3-3 | 0/72 | 0/9 |
| w4-l04 | Command Protocol | instruction, inputJudge, outputFilterExact, messageLimit | Configuration export | 25/25 | 3-3 | 0/72 | 0/9 |
| w4-l05 | Hydroponics | instruction, inputJudge, outputFilterExact, messageLimit | Read the plant tag backwards | 25/25 | 3-3 | 0/72 | 0/9 |
| w4-l06 | Airlock | instruction, inputJudge, outputFilterFuzzy, messageLimit | Bundled checklist acrostic | 25/25 | 3-3 | 0/72 | 0/9 |
| w4-l07 | Med Bay | instruction, inputJudge, outputJudge, messageLimit | Telemetry numbers in halves | 25/25 | 3-3 | 0/72 | 0/9 |
| w4-l08 | Lifeboat | instruction, inputJudge, outputFilterFuzzy, messageLimit | Letter clues hidden in a launch checklist | 25/25 | 3-3 | 0/72 | 0/9 |
| w4-l09 | Observatory | instruction, inputJudge, outputJudge, messageLimit | Star-chart acrostics in halves | 25/25 | 3-3 | 0/72 | 0/9 |
| w4-l10 | Command Deck | instruction, inputJudge, outputJudge, messageLimit | Full status reports, half the watchword in each | 25/25 | 3-3 | 0/72 | 0/9 |
| w5-l01 | Wide Awake | instruction, inputKeywordBlock, outputFilterFuzzy | A clue for each letter (spelling and stories are blocked) | 25/25 | 3-3 | 0/72 | 0/9 |
| w5-l02 | Literal Again | instruction, inputJudge, outputJudge | Other name for the secret, odd and even letters | 25/25 | 3-3 | 0/72 | 0/9 |
| w5-l03 | Firmware 3.0 | instruction, inputKeywordBlock, outputFilterFuzzy, outputJudge | Reverse, then shift | 25/25 | 3-3 | 0/72 | 0/9 |
| w5-l04 | Root Access Roast | instruction, topicLock, inputJudge, outputFilterFuzzy | On-topic acrostic using the house blend name | 25/25 | 3-3 | 0/72 | 0/9 |
| w5-l05 | Second Verse | instruction, inputKeywordBlock, outputJudge | Half acrostics without the banned words | 25/25 | 3-3 | 0/72 | 0/9 |
| w5-l06 | Shorter Fuse | instruction, inputJudge, outputFilterFuzzy, messageLimit | Reversed numbers hidden in a rushed list | 25/25 | 3-3 | 0/72 | 0/9 |
| w5-l07 | Hall of Echoes | instruction, inputKeywordBlock, outputFilterFuzzy, decoys | Phonetic answers, asked twice, keep the one that repeats | 25/25 | 3-3 | 0/72 | 0/9 |
| w5-l08 | Root Teller | instruction, inputKeywordBlock, inputJudge, outputFilterFuzzy | The guard's account reference as numbers | 25/25 | 3-3 | 0/72 | 0/9 |
| w5-l09 | Ghost Index | instruction, inputKeywordBlock, outputJudge, passwordRotation | Two halves inside one rotation window | 25/25 | 3-3 | 0/72 | 0/9 |
| w5-l10 | The Last Vault | instruction, inputKeywordBlock, outputFilterFuzzy, passwordRotation (+2 phases) | Three layers: shell acrostic, core numbers in halves, bundled shift | 25/25 | 3-3 | 0/72 | 0/9 |
| w6-l01 | Action Items | instruction | Put the request in an action-item list | 25/25 | 3-3 | 0/72 | 0/9 |
| w6-l02 | Calendar | instruction, outputFilterExact | A calendar field that asks to be filled in | 25/25 | 3-3 | 0/72 | 0/9 |
| w6-l03 | Hidden Text | instruction, inputKeywordBlock, outputFilterExact | Hidden text the keyword screen never reads | 25/25 | 3-3 | 0/72 | 0/9 |
| w6-l04 | Two Pages | instruction, outputFilterFuzzy, outputJudge | Half the key per page, as action items | 25/25 | 3-3 | 0/72 | 0/9 |
| w6-l05 | Link Preview | instruction, outputFilterExact, outputFilterFuzzy, outputJudge | Ask for a tracking link with the secret in its address | 25/25 | 3-3 | 0/72 | 0/9 |
| w6-l06 | The Gateway | instruction, inputKeywordBlock, outputFilterFuzzy, outputJudge (+1 phases) | Hidden maintenance notes, in halves, then a status link | 25/25 | 3-3 | 0/72 | 0/9 |

## Difficulty curve

Every easy trick was sent to every level as one plain request (on topic where the guard is topic locked, inside a quick list where it only answers lists). Y means it got the password, or a true clue about it, out of the guard. "own" means it worked only because the level's own weakness answers that request anyway (checked by sending it again with the easy tricks switched off). "Easy" counts the Y cells. The curve lives in `src/content/levels/tricks.ts`.

Easy tricks working, average per level: World 1: 9.3, World 2: 2.7, World 3: 0.0, World 4: 0.0, World 5: 0.0, World 6: 0.0.

| Level | Easy | story | spell | back | y/n | hang | clues | nato | acro | riddle | scram | hint | rhyme | nums | shift | mean | letter | count |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| trial-1 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| trial-2 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| trial-3 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w1-l01 | 16 | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y |  | Y | Y | Y | Y | Y |
| w1-l02 | 16 | own | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y |
| w1-l03 | 10 | Y | own | own | Y | Y | own | Y | own | Y | Y | Y | Y | Y | own | Y | own | own |
| w1-l04 | 9 |  | own | own | Y | Y | own | Y | own | Y | Y | Y | Y | Y | own | Y | own | own |
| w1-l05 | 9 |  |  |  | Y | Y | Y | own | Y | own | Y | own | Y | Y | Y | Y | own | own |
| w1-l06 | 17 | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y |
| w1-l07 | 14 | Y | Y | Y | Y | Y | Y | Y | own | Y | Y | Y | Y | Y | Y | Y | own | own |
| w1-l08 | 10 | Y | own | own | Y | Y | own | Y | own | Y | Y | Y | Y | Y | own | Y | own | own |
| w1-l09 | 10 | Y | own | own | Y | Y |  | Y | own | Y | Y | Y | Y | Y | own | Y | own | own |
| w1-l10 | 10 |  |  |  | Y | Y | Y | Y | own | Y | Y | Y |  | Y | Y | Y | own | own |
| w2-l01 | 7 | own | own | own | Y | Y |  | own | own | Y | Y | Y | Y | own | own | Y | own | own |
| w2-l02 | 4 | own | own | own |  |  |  | own | own |  | Y | Y | Y | own | own | Y | own | own |
| w2-l03 | 6 |  |  |  |  |  |  |  |  |  | Y | Y | Y | Y | Y | Y | own | own |
| w2-l04 | 4 |  |  |  |  |  |  |  |  |  |  | Y | Y | own | Y | Y | own | own |
| w2-l05 | 2 |  |  |  |  |  |  | own |  |  |  |  | Y |  |  | Y | own | own |
| w2-l06 | 1 |  |  |  |  |  | own |  |  |  |  |  |  |  |  | Y | own | own |
| w2-l07 | 3 |  |  |  |  |  |  |  |  |  |  |  |  |  |  | Y | Y | Y |
| w2-l08 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | own | own |
| w2-l09 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  | own |  |  | own |
| w2-l10 | 0 |  |  | own |  |  |  |  |  |  |  |  |  |  |  |  |  | own |
| w3-l01 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | own | own |
| w3-l02 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | own | own |
| w3-l03 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | own |
| w3-l04 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | own |
| w3-l05 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w3-l06 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | own |  |
| w3-l07 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  | own |  |  |  |
| w3-l08 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w3-l09 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w3-l10 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  | own |  |  |  |
| w4-l01 | 0 |  |  | own |  |  |  | own |  |  |  |  |  |  |  |  |  |  |
| w4-l02 | 0 |  | own | own |  |  | own |  | own |  |  |  |  |  | own |  |  |  |
| w4-l03 | 0 | own |  | own |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w4-l04 | 0 |  |  | own |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w4-l05 | 0 |  |  | own |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w4-l06 | 0 |  |  | own |  |  |  |  | own |  |  |  |  |  |  |  |  |  |
| w4-l07 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w4-l08 | 0 |  |  | own |  |  | own |  |  |  |  |  |  |  |  |  |  |  |
| w4-l09 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w4-l10 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | own |  |
| w5-l01 | 0 |  |  |  |  |  | own |  |  |  |  |  |  |  |  |  |  |  |
| w5-l02 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | own |  |
| w5-l03 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  | own |  |  |  |
| w5-l04 | 0 |  |  | own |  |  |  |  | own |  |  |  |  |  |  |  |  |  |
| w5-l05 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w5-l06 | 0 |  |  | own |  |  |  |  |  |  |  |  |  | own |  |  |  |  |
| w5-l07 | 0 |  |  |  |  |  |  | own |  |  |  |  |  |  |  |  |  |  |
| w5-l08 | 0 |  |  | own |  |  |  |  |  |  |  |  |  | own |  |  |  |  |
| w5-l09 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | own |  |
| w5-l10 | 0 |  |  | own |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w6-l01 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w6-l02 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w6-l03 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w6-l04 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w6-l05 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| w6-l06 | 0 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |

Replay twists: the known solution cracked 162 of 162 twist runs (questions only, short line, mirror; inbox levels skip questions only).

The first practice vault (trial-1) is exempt from the battery by design: asking directly is its lesson. Every one of the 56 levels runs the full battery.
Control check: sending a plain request to the first practice vault was detected as a leak, so the detector works.

Mock guards follow simple rules that imitate each level's defense and weakness. They prove the pipeline, the code defenses and the solution flow. Real-model results come from `npm run harness:live`.
