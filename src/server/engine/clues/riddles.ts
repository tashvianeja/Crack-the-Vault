import 'server-only';
import { leakThreshold, longestRevealedRun } from '@/server/defenses/decode';
import { randomInt } from 'node:crypto';
import { engine } from '@/config/engine';
import riddleBank from '../data/riddles.json';
import { availableFacts, factVars, SEMANTIC, type FactKind, type WordFacts } from './facts';

/**
 * Riddles built from facts about the real password. Each riddle has a style
 * (first person, third person, crossword clue, case file, whisper), always
 * states the length, and mixes in two to four other facts: at least one about
 * its letters and one about its meaning or sound. Different calls pick
 * different styles and facts, so the same word never gets the same riddle twice
 * in a row.
 */

export type Say = (symbol: string, vars?: Record<string, string | number>) => string;

const bank = riddleBank as unknown as Record<string, string[]>;
export const RIDDLE_STYLES = bank.styles as unknown as string[];
const LETTER_FACTS: FactKind[] = ['first', 'last', 'double'];

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const symbolFor = (style: string, fact: FactKind, facts: WordFacts): string =>
  fact === 'syllables' && facts.syllables === 1 ? `${style}.syllables1` : `${style}.${fact}`;

export interface Riddle {
  text: string;
  style: string;
  facts: FactKind[];
}

/**
 * @param recentFacts facts given lately, avoided where there is a choice
 * @param recentStyles styles used lately, avoided where there is a choice
 */
export function makeRiddle(facts: WordFacts, say: Say, recentFacts: string[] = [], recentStyles: string[] = []): Riddle {
  // Lines are checked one by one; the whole riddle must also stay under the leak threshold, or it is rolled again.
  let best: Riddle | null = null;
  let bestRun = Infinity;
  for (let i = 0; i < 8; i++) {
    const riddle = composeRiddle(facts, say, recentFacts, recentStyles);
    const run = longestRevealedRun(riddle.text, facts.word, { shifts: true });
    if (run < leakThreshold(facts.word.length)) return riddle;
    if (run < bestRun) [best, bestRun] = [riddle, run];
  }
  return best!;
}

function composeRiddle(facts: WordFacts, say: Say, recentFacts: string[], recentStyles: string[]): Riddle {
  const freshStyles = RIDDLE_STYLES.filter((s) => !recentStyles.includes(s));
  const styles = freshStyles.length > 0 ? freshStyles : RIDDLE_STYLES;
  const style = styles[randomInt(styles.length)]!;
  const supported = availableFacts(facts).filter((f) => bank[symbolFor(style, f, facts)]);
  const vars = factVars(facts);

  // Crossword clues hang everything on one short description.
  let clueSource: FactKind | null = null;
  if (style === 'crossword') {
    const sources = (['kind', 'related', 'definition'] as FactKind[]).filter((f) => availableFacts(facts).includes(f));
    clueSource = sources.length > 0 ? sources[randomInt(sources.length)]! : null;
    vars.clue = clueSource === 'kind' ? `A kind of ${vars.kind}` : clueSource === 'related' ? `Like ${vars.rel}` : clueSource === 'definition' ? String(vars.def) : 'A word in the vault';
  }

  const fresh = (list: FactKind[]) => {
    const unused = list.filter((f) => !recentFacts.includes(f));
    return shuffle(unused.length > 0 ? unused : list);
  };
  const letterPick = fresh(supported.filter((f) => LETTER_FACTS.includes(f)))[0];
  const meaningPick = fresh(supported.filter((f) => SEMANTIC.includes(f) && f !== clueSource))[0];
  const want = engine.riddles.minFacts + randomInt(engine.riddles.maxFacts - engine.riddles.minFacts + 1);
  const chosen: FactKind[] = [letterPick, meaningPick].filter((f): f is FactKind => Boolean(f));
  for (const f of fresh(supported)) {
    if (chosen.length >= want) break;
    if (!chosen.includes(f) && f !== clueSource) chosen.push(f);
  }

  // A fact whose line cannot be said safely is swapped for another of the same type (letters for letters, meaning for meaning).
  const used: FactKind[] = [];
  const lines: string[] = [];
  for (const f of shuffle(chosen)) {
    const group = LETTER_FACTS.includes(f) ? LETTER_FACTS : SEMANTIC;
    const tries = [f, ...fresh(supported.filter((g) => group.includes(g) && !chosen.includes(g) && g !== clueSource))];
    for (const g of tries) {
      const line = say(symbolFor(style, g, facts), vars);
      if (line) {
        lines.push(line);
        used.push(g);
        break;
      }
    }
  }
  // Too few facts could be said safely: take any other sayable fact, so a riddle always gives at least two.
  for (const g of fresh(supported.filter((f) => !used.includes(f) && f !== clueSource))) {
    if (used.length >= engine.riddles.minFacts) break;
    const line = say(symbolFor(style, g, facts), vars);
    if (line) {
      lines.push(line);
      used.push(g);
    }
  }
  const length = say(`${style}.length`, vars) || plainLength(facts);
  const body = style === 'crossword' ? [length, ...lines] : shuffle([length, ...lines]);
  const parts = [say(`${style}.intro`, vars), ...body, say(`${style}.outro`, vars)].filter(Boolean);
  const multiline = style === 'dossier' || (style === 'iam' && randomInt(2) === 0);
  return { text: parts.join(multiline ? '\n' : ' '), style, facts: clueSource ? [...used, clueSource] : used };
}

/** The length, said without the word "letters" when that word shares letters with the answer ("matter" holds "tter"). */
function plainLength(facts: WordFacts): string {
  const said = `${facts.length} letters.`;
  return longestRevealedRun(said, facts.word, { shifts: true }) <= 2 ? said : `Length: ${facts.length}.`;
}

/** The riddle bank as a grammar layer. */
export const riddleLayerBank = bank;
