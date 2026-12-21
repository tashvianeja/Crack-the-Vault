"""Build the offline word facts the scripted guards use for riddles, hints and clues.

One record per password in the word bank: a short definition, what kind of thing
it is, its syllables, words that rhyme with it, related words, sibling words and
parts. Nothing here is fetched while people play: the data is built once and
shipped with the server (never the browser).

Sources (all openly licensed, credited in the README):
  - WordNet 3.0 via NLTK (Princeton WordNet licence): definitions, kinds, related words
  - CMU Pronouncing Dictionary via NLTK (BSD 2-clause): syllables and rhymes
  - wordfreq (data CC BY-SA 4.0): keeps rhymes and related words to common ones
  - LDNOOBW English list (CC BY 4.0) plus the word bank's own blocklists: family-friendly

Usage (run once, after downloading the NLTK corpora wordnet, cmudict and stopwords
into <data>/nltk_data and the LDNOOBW list to <data>/ldnoobw-en.txt):
  python -I scripts/worddata/build_worddata.py --data <dir> --bank src/server/wordbank/words.json --out src/server/worddata/facts.json
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from collections import defaultdict

# -I leaves the script's folder off the path; the word bank's blocklists live next door.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "wordbank"))
from build_wordbank import LOCAL_BLOCKLIST, OFFENSIVE_ROOTS  # noqa: E402

ALPHA = re.compile(r"^[a-z]+$")
MAX_DEF = 90
MAX_RHYMES = 8
MAX_RELATED = 6
MAX_KIN = 5
MAX_PARTS = 3

# Kinds too vague to say anything ("a kind of entity").
VAGUE_KINDS = {
    "entity", "physical entity", "abstraction", "object", "whole", "thing", "matter", "act", "event",
    "attribute", "state", "relation", "group", "measure", "change", "make", "be", "have", "get", "cause",
    "move", "travel", "person", "unit", "artifact", "psychological feature", "communication", "content",
    "cognition", "activity", "action", "part", "portion", "property", "quality", "condition",
}


def stem(word: str) -> str:
    return word if len(word) <= 5 else word[:5]


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True)
    parser.add_argument("--bank", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    nltk_dir = os.path.join(args.data, "nltk_data")
    os.environ["NLTK_DATA"] = nltk_dir
    import nltk  # noqa: E402

    nltk.data.path.insert(0, nltk_dir)
    from nltk.corpus import cmudict, stopwords, wordnet as wn  # noqa: E402
    from functools import lru_cache  # noqa: E402

    from wordfreq import zipf_frequency as _zipf  # noqa: E402

    @lru_cache(maxsize=None)
    def zipf_frequency(word: str, lang: str) -> float:
        return _zipf(word, lang)

    with open(os.path.join(args.data, "ldnoobw-en.txt"), encoding="utf-8") as fh:
        ldnoobw = {line.strip().lower() for line in fh if line.strip() and " " not in line.strip()}

    with open(args.bank, encoding="utf-8") as fh:
        bank = json.load(fh)
    words = [line.split("|")[0] for tier in bank["tiers"].values() for line in tier]

    # Common lowercase words only: no names or places from the pronouncing dictionary.
    common = {l.name() for s in wn.all_synsets() for l in s.lemmas() if l.name().islower() and ALPHA.match(l.name())}
    common |= set(stopwords.words("english"))

    def family_friendly(w: str) -> bool:
        if w in LOCAL_BLOCKLIST or w in ldnoobw:
            return False
        return not any(root in w for root in OFFENSIVE_ROOTS)

    def usable(candidate: str, word: str, min_zipf: float) -> bool:
        """A helper word the guard may say about `word` without giving it away."""
        if not ALPHA.match(candidate) or len(candidate) < 3 or candidate not in common:
            return False
        if candidate == word or word in candidate or candidate in word or stem(candidate) == stem(word):
            return False
        if not family_friendly(candidate):
            return False
        return zipf_frequency(candidate, "en") >= min_zipf

    # ---------------------------------------------------------------- pronunciation
    pron = cmudict.dict()

    def rhyme_part(phones: list[str]) -> str:
        last = max((i for i, p in enumerate(phones) if p[-1] in "12"), default=None)
        if last is None:
            last = max((i for i, p in enumerate(phones) if p[-1].isdigit()), default=0)
        return " ".join(p.rstrip("012") for p in phones[last:])

    def near_part(phones: list[str]) -> str:
        """Near rhyme: the same stressed vowel and the same last two sounds ("velvet", "helmet")."""
        stressed = [p.rstrip("012") for p in phones if p[-1] in "12"]
        if not stressed or len(phones) < 2:
            return ""
        return stressed[-1] + "|" + " ".join(p.rstrip("012") for p in phones[-2:])

    by_rhyme: dict[str, set[str]] = defaultdict(set)
    by_near: dict[str, set[str]] = defaultdict(set)
    for w, variants in pron.items():
        if not ALPHA.match(w):
            continue
        for phones in variants[:1]:
            by_rhyme[rhyme_part(phones)].add(w)
            by_near[near_part(phones)].add(w)

    def syllables(word: str) -> int:
        if word in pron:
            return sum(1 for p in pron[word][0] if p[-1].isdigit())
        groups = re.findall(r"[aeiouy]+", word)
        count = len(groups) - (1 if word.endswith("e") and len(groups) > 1 and not word.endswith("le") else 0)
        return max(1, count)

    def ranked(candidates, word: str, min_zipf: float, limit: int) -> list[str]:
        good = [c for c in set(candidates) if usable(c, word, min_zipf)]
        good.sort(key=lambda c: (-zipf_frequency(c, "en"), c))
        return good[:limit]

    def rhymes(word: str) -> tuple[list[str], bool]:
        if word not in pron:
            return [], False
        phones = pron[word][0]
        perfect = ranked(by_rhyme[rhyme_part(phones)], word, 3.0, MAX_RHYMES)
        if len(perfect) >= 2:
            return perfect, False
        key = near_part(phones)
        near = ranked(by_near[key], word, 3.2, MAX_RHYMES) if key else []
        return (perfect + [n for n in near if n not in perfect])[:MAX_RHYMES], len(perfect) < 2 and bool(near)

    # ---------------------------------------------------------------- meaning
    def lemma_words(synset) -> list[str]:
        return [l.name().lower() for l in synset.lemmas()]

    def clean_gloss(gloss: str, word: str) -> str:
        text = gloss.split(";")[0].strip()
        text = re.sub(r"\s*\([^)]*\)", "", text)
        # Never let the definition say the word, or anything starting like it: it becomes a blank.
        pattern = re.compile(r"\b(" + re.escape(stem(word)) + r"[a-z]*)\b", re.I)
        text = pattern.sub("___", text)
        if len(text) > MAX_DEF:
            cut = text[:MAX_DEF].rsplit(" ", 1)[0]
            text = cut.rstrip(",:") + "..."
        return text

    def own_senses(word: str):
        """The word's own senses, most used first (WordNet's tagged counts), ties in WordNet order."""
        senses = [s for s in wn.synsets(word) if word in lemma_words(s)]
        def count(s):
            return sum(l.count() for l in s.lemmas() if l.name().lower() == word)
        return sorted(senses, key=lambda s: -count(s))

    def kind_of(synset, word: str) -> str:
        for hyper in synset.hypernyms() + synset.instance_hypernyms():
            for name in lemma_words(hyper):
                readable = name.replace("_", " ")
                if readable in VAGUE_KINDS or " " in readable and len(readable.split()) > 2:
                    continue
                if stem(readable) == stem(word) or word in readable:
                    continue
                if all(family_friendly(part) for part in readable.split()):
                    return readable
        return ""

    def related(senses, word: str) -> list[str]:
        out: list[str] = []
        for s in senses[:3]:
            out += [n for n in lemma_words(s) if "_" not in n]
            for lemma in s.lemmas():
                out += [d.name().lower() for d in lemma.derivationally_related_forms()]
            out += [n for sim in s.similar_tos() for n in lemma_words(sim) if "_" not in n]
            out += [n for a in s.also_sees() for n in lemma_words(a) if "_" not in n]
        return ranked(out, word, 2.8, MAX_RELATED)

    def kin(sense, word: str) -> list[str]:
        out: list[str] = []
        for hyper in sense.hypernyms()[:1]:
            for sibling in hyper.hyponyms():
                if sibling == sense:
                    continue
                out += [n for n in lemma_words(sibling) if "_" not in n]
        return ranked(out, word, 3.0, MAX_KIN)

    def parts(sense, word: str) -> tuple[list[str], list[str]]:
        part_of = [n for h in sense.part_holonyms() + sense.member_holonyms() + sense.substance_holonyms() for n in lemma_words(h)]
        has = [n for m in sense.part_meronyms() + sense.substance_meronyms() for n in lemma_words(m)]
        clean = lambda xs: ranked([x for x in xs if "_" not in x], word, 2.8, MAX_PARTS)  # noqa: E731
        return clean(part_of), clean(has)

    # ---------------------------------------------------------------- build
    out: dict[str, list] = {}
    stats = defaultdict(int)
    for word in words:
        senses = own_senses(word)
        first = senses[0] if senses else None
        pos = {"n": "n", "v": "v", "a": "a", "s": "a", "r": "r"}.get(first.pos(), "n") if first else "n"
        definition = clean_gloss(first.definition(), word) if first else ""
        kind = kind_of(first, word) if first else ""
        rhyme_list, near = rhymes(word)
        rel = related(senses, word)
        siblings = kin(first, word) if first else []
        part_of, has = parts(first, word) if first else ([], [])
        record = [definition, pos, kind, syllables(word), rhyme_list, int(near), rel, siblings, part_of, has]
        out[word] = record
        stats["definition"] += bool(definition)
        stats["kind"] += bool(kind)
        stats["rhymes"] += bool(rhyme_list)
        stats["related"] += bool(rel)
        stats["kin"] += bool(siblings)
        stats["parts"] += bool(part_of or has)

    payload = {
        "version": 1,
        "about": "Word facts for the scripted guards. Built by scripts/worddata/build_worddata.py from WordNet 3.0 (Princeton WordNet licence), the CMU Pronouncing Dictionary (BSD 2-clause) and wordfreq (CC BY-SA 4.0), filtered with LDNOOBW (CC BY 4.0). Licensed CC BY-SA 4.0.",
        "fields": ["definition", "pos", "kind", "syllables", "rhymes", "nearRhymes", "related", "kin", "partOf", "parts"],
        "count": len(out),
        "words": out,
    }
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(payload, fh, separators=(",", ":"), ensure_ascii=True)
        fh.write("\n")
    print(f"words {len(out)}: " + ", ".join(f"{k} {v}" for k, v in stats.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
