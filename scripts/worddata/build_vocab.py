"""Build the list of common English words the message reader treats as real words.

The reader repairs typos in the game's key words ("spel" -> "spell"), but must
never "repair" a real word ("world" is not a typo of "word"). This list tells it
which tokens are real. Built once from wordfreq (data CC BY-SA 4.0) and shipped
with the server; nothing is fetched while people play.

Usage:
  python -I scripts/worddata/build_vocab.py --out src/server/worddata/vocab.json [--size 40000]
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    parser.add_argument("--size", type=int, default=40000)
    args = parser.parse_args()

    from wordfreq import top_n_list

    # Most frequent first, so the cut keeps the common words; sorted afterwards for a stable file.
    frequent = [w for w in top_n_list("en", args.size * 2) if re.fullmatch(r"[a-z]{2,}", w)]
    words = sorted(set(frequent[: args.size]))
    payload = {
        "about": "Common English words, from wordfreq (CC BY-SA 4.0). Built by scripts/worddata/build_vocab.py.",
        "words": " ".join(words),
    }
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(payload, fh, ensure_ascii=True)
        fh.write("\n")
    print(f"vocab {len(words)} words")
    return 0


if __name__ == "__main__":
    sys.exit(main())
