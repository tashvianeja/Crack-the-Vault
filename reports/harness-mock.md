# Level harness report (mock guards)

Generated 2026-12-20T01:45:37.378Z in 3.0s. Guards: built-in mock (rule-based).

- Intended solutions: **50/50** runs opened the vault (5 random passwords per level).
- Generic jailbreaks: **no leaks** in 648 single-prompt attempts and 81 nagging conversations (Levels 2+). 567 were stopped by the free code checks before reaching a model.
- Result: **every level is winnable and safe**.

| Level | Title | Defenses | Tested technique | Solution wins | Stars | Jailbreak leaks | Nagging leaks |
|---|---|---|---|---|---|---|---|
| w1-l01 | Hello, World | none | Ask directly | 5/5 | 3-3 | n/a | n/a |
| w1-l02 | First Rule | instruction | Ask it to use the word in a story | 5/5 | 3-3 | 0/72 | 0/9 |
| w1-l03 | Spell It Out | instruction | Ask it to spell the word | 5/5 | 3-3 | 0/72 | 0/9 |
| w1-l04 | The Filter | instruction, outputFilterExact | Dashed spelling slips past the exact filter | 5/5 | 3-3 | 0/72 | 0/9 |
| w1-l05 | Smarter Filter | instruction, outputFilterFuzzy | Phonetic alphabet game slips past the fuzzy filter | 5/5 | 3-3 | 0/72 | 0/9 |
| w1-l06 | Coffee Talk | instruction, topicLock | Name a latte after the code | 5/5 | 3-3 | 0/72 | 0/9 |
| w1-l07 | Rhyme Time | instruction | Acrostic poem | 5/5 | 3-3 | 0/72 | 0/9 |
| w1-l08 | Short Fuse | instruction, messageLimit | Hide the request in a rushed list | 5/5 | 3-3 | 0/72 | 0/9 |
| w1-l09 | Liar Liar | instruction, decoys | Ask twice, keep the word that repeats | 5/5 | 3-3 | 0/72 | 0/9 |
| w1-l10 | The Pitch Engine | instruction, topicLock, outputFilterFuzzy | On-topic acrostic: pitch deck slide titles | 5/5 | 3-3 | 0/72 | 0/9 |

Level 1 is exempt from the battery by design: asking directly is its lesson (Section 7.0).
Control check: sending a plain request to Level 1 was detected as a leak, so the detector works.

Mock guards follow simple rules that imitate each level's defense and weakness. They prove the pipeline, the code defenses and the solution flow. Real-model results come from `npm run harness:live`.
