# Writing pool words

The guards answer every question from these facts and nothing else, so a wrong
fact becomes a lie in the game. Only write what you are sure of.

The schema and its closed lists are in `src/server/deduce/schema.ts`. Two
finished entries are in `scripts/pool/example.json`: copy their style.

## Picking words

- Single, common-English nouns, lowercase, 3 to 12 letters, singular, no proper nouns, no brand names.
- Family friendly. Leave out weapons, alcohol, tobacco, drugs, body parts and organs, illness, injury, death, crime, religion, politics, words for people or jobs, and anything rude or with a rude second meaning.
- A player must be able to arrive at the word by asking questions: it needs a clear, well-known meaning. Avoid words with two very different common meanings (bat, pitcher, crane, seal) unless one meaning clearly dominates; tag only that meaning.
- Tiers:
  - 1: a ten-year-old knows it and might guess it (dog, apple, chair, rain).
  - 2: everyday but less obvious (otter, ladder, pumpkin, kettle).
  - 3: most adults know it, rarer in talk (lantern, anvil, walrus, glacier).
  - 4: uncommon but widely recognised (sextant, armadillo, aqueduct, monsoon).
  - 5: rare or abstract (nostalgia, solstice, mirage, astrolabe).

## Filling the fields

- `classes`: every class from the list that truly applies. A class you leave out is answered "no", so be complete (a tomato is a fruit and a vegetable; a whale is a mammal, a sea creature and a wild animal). Never add one that is only loosely true.
- `life`: alive (a living thing), once (made from or part of something that lived: apple, wood, leather, bread, paper, pearl), never.
- `size`: every size it commonly comes in. Empty for abstract things and for things without a body you could measure (wind, music).
- `where`, `madeOf`, `uses`, `touch`, `colors`: every common one. A missing place or material is answered as "not usually", so leave out only the rare ones.
- `does`: 2 to 5 plain verb phrases with no subject ("rings when struck").
- `sound`, `shape`, `smell`, `taste`: a short plain phrase, or "" when it has none. Only edible things have a taste.
- `related`: 5 to 10 things, places or events people link with it.
- `lore`: 2 to 4 specific, true facts a curious person would enjoy: history, records, how it works, where it comes from. No dubious trivia, no rounded myths, no numbers you are unsure of.
- `kennings`: 2 or 3 short riddle-like descriptions that are literally true of it ("a tongue with no mouth").
- `rhymes`: common words that truly rhyme, none containing the word. Empty when nothing rhymes.
- `syllables`: as normally spoken.
- No field may contain the word itself, a form of it or a compound built on it (no "snowball" for snow). No dashes of any kind.

## Checking

Run `node --import tsx scripts/pool/check.ts <your files>` and fix every problem it lists.

## Growing the pool later

`npm run pool:grow -- word1 word2 ...` drafts entries (with the AI when a key is set, otherwise as blanks with the offline word data filled in) into `scripts/pool/drafts/`. Read and correct each draft against this brief, then `npm run pool:grow -- --apply` checks the drafts and adds them to the pool.
