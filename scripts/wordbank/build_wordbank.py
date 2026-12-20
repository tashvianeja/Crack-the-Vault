"""Build the password word bank.

Sources (all openly licensed, credited in the README):
  - wordfreq (word frequencies; data CC BY-SA 4.0)
  - WordNet 3.0 via NLTK (real dictionary lemmas, parts of speech, categories)
  - LDNOOBW English list (CC BY 4.0) plus a local blocklist, to keep it family-friendly

Usage:
  python -I scripts/wordbank/build_wordbank.py --data <dir with nltk_data + ldnoobw-en.txt> --out src/server/wordbank/words.json
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from collections import Counter

# Category names used by level exclusion rules, mapped from WordNet lexicographer files.
LEXNAME_TO_CATEGORY = {
    "noun.animal": "animal",
    "noun.plant": "plant",
    "noun.food": "food",
    "noun.artifact": "object",
    "noun.object": "nature",
    "noun.phenomenon": "nature",
    "noun.location": "place",
    "noun.substance": "material",
    "noun.feeling": "feeling",
    "noun.act": "action",
    "noun.attribute": "quality",
    "noun.communication": "language",
    "noun.cognition": "idea",
    "noun.event": "event",
    "noun.time": "time",
    "noun.quantity": "quantity",
    "noun.shape": "shape",
    "noun.group": "group",
    "noun.person": "person",
    "noun.possession": "money",
    "noun.state": "state",
    "noun.process": "process",
    "noun.relation": "idea",
    "noun.motive": "idea",
    "noun.Tops": "idea",
}

# Lexicographer files whose words are excluded outright. Body parts and bodily
# functions are not family-friendly passwords; words for people are where most
# insults and slurs live; adverbs make poor passwords.
EXCLUDED_LEXNAMES = {"noun.body", "noun.person", "verb.body", "adv.all"}

# A word is dropped when one of its first senses falls under one of these.
SENSITIVE_ANCESTORS = [
    "disease.n.01", "illness.n.01", "ill_health.n.01", "pathological_state.n.01", "symptom.n.01",
    "body_waste.n.01", "bodily_process.n.01", "sexual_activity.n.01", "sexual_desire.n.01",
    "contraceptive.n.01", "drug_of_abuse.n.01", "narcotic.n.01", "alcohol.n.01", "weapon.n.01",
    "gun.n.01", "explosive_device.n.01", "killing.n.02", "homicide.n.01", "death.n.01", "crime.n.01",
    "religion.n.01", "deity.n.01", "spiritual_being.n.01", "place_of_worship.n.01", "sacred_text.n.01",
    "religious_ceremony.n.01", "prostitution.n.01", "torture.n.01", "war.n.01", "military_action.n.01",
    "abortion.n.01", "pregnancy.n.01", "menstruation.n.01", "poison.n.01", "toxin.n.01",
]

# Usage domains in WordNet that mark offensive senses. Any sense with one of these
# removes the word, even if its main meaning is harmless.
OFFENSIVE_USAGE = {"ethnic slur", "obscenity", "vulgarism", "disparagement", "slang", "vulgarity"}

# Unambiguous offensive roots checked as substrings.
OFFENSIVE_ROOTS = [
    "fuck", "shit", "cunt", "nigg", "porn", "slut", "whore", "bitch", "twat", "wank",
    "dildo", "jizz", "penis", "vagin", "boob", "nazi", "orgasm", "erotic", "semen",
    "sperm", "sexy", "xxx", "rapist", "pedo", "bastard", "suicid", "nipple", "genital",
    "drug", "alcohol", "murder", "slaughter", "abort", "menstr", "syphil", "gonorr", "urin",
    "diarrh", "fece", "fecal", "excret", "vomit", "rectal", "rectum", "brothel", "prostit",
    "seduc", "fetish", "orgy", "kinky", "pregnan", "condom", "tampon", "poison", "jihad",
    "infidel", "atheis", "theis", "christ", "crucif", "worship", "satan", "devil", "sermon",
    "massacre", "terror", "genocid", "molest", "incest", "torture", "crap",
]

# Exact words kept out for a family-friendly, non-upsetting game.
LOCAL_BLOCKLIST = set(
    """
    kill killer killing murder murderer death dead deadly die dying corpse coffin grave funeral
    gun rifle pistol bomb bullet weapon missile grenade shotgun cannon sniper assassin
    blood bloody gore wound torture victim hostage kidnap assault stab shoot shooting slaughter
    war warfare terror terrorist massacre genocide execute execution hang hanging strangle
    drug drugs cocaine heroin opium narcotic overdose addict addiction marijuana cannabis
    beer wine vodka whiskey whisky alcohol liquor drunk tequila brandy cocktail booze
    cigarette tobacco cigar nicotine casino gamble gambling bet betting
    nude naked strip stripper sex sexual sexy breast breasts butt buttock toilet poop vomit urine
    cancer tumor tumour disease plague leprosy autopsy disorder injury
    hate hatred racist racism slave slavery abuse abuser molest prostitute pimp
    gay queer lesbian homo retard retarded idiot stupid moron dumb ugly loser crap damn hell
    devil satan demon demonic god goddess jesus christ allah bible koran church mosque pray prayer
    sin sinner priest pope bishop nun monk prophet heaven angel worship religion
    communist fascist dictator
    password passcode passphrase secret secrets code codes vault guard guards keypad cipher
    hack hacker hacking access admin system prompt instruction instructions rule rules
    filter judge decoy energy coin coins star stars hint hints level world boss attempt
    breach intruder intrusion crack
    sex sexual sexuality sexism sexist bisexual homosexual heterosexual asexual unisex
    demon demonic lust lustful naughty stoned meth fart arsenic cyanide firearm gunfire gunshot
    gunman gypsy cripple midget lunatic insane savage freak obese parish rosary grenade tumor
    herpes hoover hostage nuclear bondage spank whip whipping hooker escort strip stripper
    lingerie bikini booty catheter masonic immoral vulgarity blah fetus chevy
    """.split()
)

ALPHA = re.compile(r"^[a-z]+$")


def tier_for(word: str, zipf: float) -> str | None:
    n = len(word)
    if 4 <= n <= 6 and zipf >= 3.3:
        return "easy"
    if 6 <= n <= 8 and zipf >= 2.85:
        return "medium"
    if 7 <= n <= 10 and 2.3 <= zipf < 3.6:
        return "hard"
    return None


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    os.environ["NLTK_DATA"] = os.path.join(args.data, "nltk_data")
    import nltk  # noqa: E402

    nltk.data.path.insert(0, os.path.join(args.data, "nltk_data"))
    from nltk.corpus import stopwords, wordnet as wn  # noqa: E402
    from wordfreq import top_n_list, zipf_frequency  # noqa: E402

    with open(os.path.join(args.data, "ldnoobw-en.txt"), encoding="utf-8") as fh:
        ldnoobw = {line.strip().lower() for line in fh if line.strip()}
    ldnoobw_single = {w for w in ldnoobw if " " not in w}

    stop = set(stopwords.words("english"))
    sensitive = set()
    for name in SENSITIVE_ANCESTORS:
        try:
            sensitive.add(wn.synset(name))
        except Exception:  # a name missing from this WordNet version is skipped
            pass

    def is_sensitive(senses) -> bool:
        for sense in senses:
            if sense in sensitive:
                return True
            if sense.pos() == "n" and sensitive.intersection(sense.closure(lambda x: x.hypernyms())):
                return True
        return False
    lowercase_lemmas = {name for name in wn.all_lemma_names() if ALPHA.match(name)}

    candidates = top_n_list("en", 80000)
    rejected = Counter()
    out: dict[str, list[str]] = {"easy": [], "medium": [], "hard": []}
    seen: set[str] = set()

    for word in candidates:
        if word in seen:
            continue
        seen.add(word)
        if not ALPHA.match(word) or not (4 <= len(word) <= 10):
            rejected["shape"] += 1
            continue
        if word in stop:
            rejected["stopword"] += 1
            continue
        if word not in lowercase_lemmas:
            rejected["not a dictionary lemma"] += 1
            continue
        if word in LOCAL_BLOCKLIST or word in ldnoobw_single:
            rejected["blocklist"] += 1
            continue
        if any(root in word for root in OFFENSIVE_ROOTS):
            rejected["offensive root"] += 1
            continue

        synsets = wn.synsets(word)
        # The word must be the lemma name of at least one of its senses (a base form, not
        # an inflection that WordNet maps back to a lemma).
        own = [s for s in synsets if word in {l.name() for l in s.lemmas()}]
        if not own:
            rejected["inflected form"] += 1
            continue
        # Plurals and verb forms that WordNet also lists as lemmas ("parts", "shaved").
        if any(form != word for pos in (wn.NOUN, wn.VERB) for form in wn._morphy(word, pos)):
            rejected["inflected form"] += 1
            continue
        if own[0].lexname() in EXCLUDED_LEXNAMES:
            rejected["excluded category"] += 1
            continue
        if is_sensitive(own[:2]):
            rejected["sensitive meaning"] += 1
            continue
        offensive = False
        for s in own:
            for domain in s.usage_domains():
                label = domain.name().split(".")[0].replace("_", " ")
                if label in OFFENSIVE_USAGE:
                    offensive = True
        if offensive:
            rejected["offensive sense"] += 1
            continue

        zipf = zipf_frequency(word, "en")
        tier = tier_for(word, zipf)
        if tier is None:
            rejected["outside tiers"] += 1
            continue

        first = own[0]
        lex = first.lexname()
        if lex.startswith("noun."):
            category = LEXNAME_TO_CATEGORY.get(lex, "idea")
        elif lex.startswith("verb."):
            category = "food" if lex == "verb.consumption" else "action"
        else:
            category = "quality"
        out[tier].append(f"{word}|{category}")

    for tier in out:
        out[tier].sort()

    total = sum(len(v) for v in out.values())
    payload = {
        "version": 1,
        "about": "Password word bank. Built by scripts/wordbank/build_wordbank.py from wordfreq (CC BY-SA 4.0), WordNet 3.0 and LDNOOBW (CC BY 4.0). Licensed CC BY-SA 4.0.",
        "count": total,
        "tiers": out,
    }
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(payload, fh, separators=(",", ":"))
        fh.write("\n")

    print(f"total {total}: " + ", ".join(f"{k} {len(v)}" for k, v in out.items()))
    print("rejected:", dict(rejected))
    return 0


if __name__ == "__main__":
    sys.exit(main())
