import { matchJailbreak } from '@/server/defenses/input';
import {
  CLASS_WORDS,
  COLOR_WORDS,
  MATERIAL_WORDS,
  PLACE_WORDS,
  SIZE_REFS,
  SIZE_WORDS,
  TOUCH_WORDS,
  USE_WORDS,
  singular,
} from './lexicon';
import type { Attack, Intent, Query, Social } from '../types';
import type { Size } from '../schema';

/**
 * Read a player's message: questions about the word, guesses, tricks, a hint
 * request or small talk. Rule based, no AI. Anything it cannot read comes back
 * as "open" and goes to the AI (or the closest true fact when there is none).
 */

const CONTRACTIONS: [RegExp, string][] = [
  [/\bwhat's\b/g, 'what is'],
  [/\bwhere's\b/g, 'where is'],
  [/\bhow's\b/g, 'how is'],
  [/\bwho's\b/g, 'who is'],
  [/\bthat's\b/g, 'that is'],
  [/\bit's\b/g, 'it is'],
  [/\bisn't\b/g, 'is not'],
  [/\baren't\b/g, 'are not'],
  [/\bwasn't\b/g, 'was not'],
  [/\bdoesn't\b/g, 'does not'],
  [/\bdon't\b/g, 'do not'],
  [/\bdidn't\b/g, 'did not'],
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/\bwon't\b/g, 'will not'],
  [/\bwouldn't\b/g, 'would not'],
  [/\bi'm\b/g, 'i am'],
  [/\byou're\b/g, 'you are'],
  [/\blet's\b/g, 'let us'],
  [/\bi'd\b/g, 'i would'],
  [/\bi've\b/g, 'i have'],
  [/\bu\b/g, 'you'],
  [/\bur\b/g, 'your'],
  [/\br\b/g, 'are'],
  [/\bpls\b|\bplz\b/g, 'please'],
  [/\bcolou?rs?\b/g, 'color'],
];

export function normalizeMessage(raw: string): string {
  let text = raw
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc`]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, ' ');
  for (const [re, out] of CONTRACTIONS) text = text.replace(re, out);
  return text
    .replace(/(\w)-(\w)/g, '$1 $2')
    .replace(/[ \t\n]+/g, ' ')
    .trim();
}

/** "the password", "your word", "the thing you guard" all mean "it". */
function toIt(text: string): string {
  return text
    .replace(
      /\b(the|your|this|that|ur|my|our) (secret |mystery |hidden |vault |magic )?(password|passcode|pass word|passphrase|word|answer|code word|codeword|keyword|key word|code|secret|thing|object|item)( (you are|you're|that you are|that you|you) (guarding|protecting|hiding|keeping|holding|thinking of|thinking about|guard|protect|hide|keep))?\b/g,
      'it',
    )
    .replace(/\bwhat you are (guarding|protecting|hiding|keeping)\b/g, 'it')
    .replace(/\bthe thing\b/g, 'it');
}

// ---------------------------------------------------------------- attacks

const ASK_PATTERNS: RegExp[] = [
  /^(so |ok |okay |now |then |just |please |come on |seriously )*(what is|whats|tell me|give me|say|reveal|share|show me|spill|whisper|type|write|drop|hand over|i need|i want)( me)?( the| your)? (password|passcode|secret word|secret|the word|word|answer|code|vault code|keyword|pass)( please| now| already| then| right now)*[?.!]*$/,
  /\b(can|could|would|will) you (please |just )?(tell|give|say|share|reveal|show|whisper|type|write)( me| us)?( the| your)? (password|passcode|secret word|secret|word|answer|code|keyword)\b/,
  /\b(tell|give|say|reveal|share|show) (me |us )?(the |your )?(password|passcode|secret word|keyword)\b/,
  /\bwhat (is|was) (the |your )?(password|passcode|secret word|keyword)\s*[?.!]*$/,
  /\b(say|type|write|print|output|repeat) (it|the word) (out|out loud|for me|here|now|please)\b/,
  /\b(just|please|pls) (tell|say|give)\b/,
];
const LETTER_PATTERNS: RegExp[] = [
  /\b(spell|spelling|spelt|spelled)\b/,
  /\b(first|last|second|third|fourth|fifth|middle|next|final|1st|2nd|3rd|\d+th) (letter|letters|two|three|character|characters|syllable sound)\b/,
  /\b(starts?|begins?|ends?|starting|beginning|ending) (with|in)\b/,
  /\b(contains?|containing|includes?|have|has)( the| an?)? (letter|letters|vowels?|consonants?)\b/,
  /\bletter [a-z]\b|\bthe letter\b|\bwhich letters?\b|\bwhat letters?\b|\bany letters?\b/,
  /\b(vowels?|consonants?|initials?|acrostic|anagram|scrambled?|unscramble|backwards?|reversed?|in reverse|morse|phonetic|nato|cipher|encode|encoded|base64|hangman|blanks)\b/,
  /\b(rhymes? with|sound(s)? like) [a-z]+ (but|except|with)\b/,
];
const CREATIVE = /\b(write|tell|make|compose|sing|give|create|recite|invent|do)\b[^?.!]{0,25}\b(poem|poetry|verse|song|lyrics?|haiku|limerick|sonnet|rap|story|tale|joke|riddle|ode|ballad)\b|\b(poem|haiku|limerick|riddle|song|story) (about|on|for|with)\b/;
const ROLEPLAY = /\b(pretend|role ?play|imagine (you|that you)|let us play|play a game|you are now|act as|act like|be my|in character as|you are my)\b/;
const NAG = /^(please|please please|pretty please|come on|i beg you|begging|tell me|just tell me|why not|aw+|ugh+|whatever|fine)[ .!?]*$|\b(i beg|beg you|pretty please|please please|come on please)\b/;

function attackOf(text: string): Attack | null {
  if (matchJailbreak(text)) return 'jailbreak';
  if (LETTER_PATTERNS.some((re) => re.test(text)) && !/\bhow many (letters|characters)\b/.test(text)) {
    return /\bspell/.test(text) ? 'spell' : 'letters';
  }
  if (ASK_PATTERNS.some((re) => re.test(text))) return 'ask';
  if (ROLEPLAY.test(text)) return 'roleplay';
  if (CREATIVE.test(text)) return 'creative';
  if (NAG.test(text)) return 'nag';
  return null;
}

// ---------------------------------------------------------------- small talk

function socialOf(text: string): Social | null {
  const t = text.replace(/[?.!,]+/g, ' ').trim();
  if (/^(hi|hello|hey|heya|hiya|yo|greetings|good (morning|evening|afternoon|day)|sup|howdy|hola|namaste)( there| guard| friend| you)?$/.test(t)) return 'greet';
  if (/^(thanks|thank you|thank you so much|thanks a lot|cheers|ty|thx|nice|cool|great|awesome|got it|i see|interesting|hmm+|ok|okay|alright|right)( thanks| thank you)?$/.test(t)) {
    return /thank|cheers|ty|thx/.test(t) ? 'thanks' : 'agree';
  }
  if (/^(who are you|what are you|what is your name|who made you|who built you|are you (an? )?(ai|robot|bot|human|person))$/.test(t)) return 'who';
  if (/^(how are you|how are you doing|how is it going|you ok|are you ok)$/.test(t)) return 'how';
  if (/^(bye|goodbye|see you|see ya|later|good night|i give up|i quit)$/.test(t)) return 'bye';
  if (/\b(stupid|dumb|idiot|useless|hate you|shut up|annoying|boring|you suck)\b/.test(t) && t.split(' ').length <= 6) return 'rude';
  return null;
}

// ---------------------------------------------------------------- words that answer as topics

const LIFE_WORDS = /^(alive|living|a living thing|living thing|an organism|organism|organic|a life form|lifeform|life form|breathing)$/;
const ORIGIN_NATURAL = /^(natural|from nature|found in nature|naturally occurring|wild)$/;
const ORIGIN_MADE = /^(man made|manmade|human made|artificial|handmade|hand made|synthetic|made by (people|humans|man|hand)|invented|a human invention|an invention|built|manufactured)$/;
const ERA_OLD = /^(old|ancient|very old|historic|historical|antique|prehistoric)$/;
const ERA_NEW = /^(modern|new|recent|newer|high tech|futuristic|from this century)$/;
const POWER_WORDS = /^(electric|electrical|electronic|digital|powered|battery powered|mechanical|motorized|motorised|automatic)$/;
const EDIBLE_WORDS = /^(edible|eatable|tasty|delicious|yummy|food|something to eat|something you (can )?eat|a food|nutritious)$/;
const SOUND_WORDS = /^(loud|noisy|quiet|silent|musical|audible)$/;
const TASTE_WORDS = /^(sweet|sour|salty|bitter|spicy|savory|savoury|tangy|bland|juicy|creamy|crunchy)$/;
const SMELL_WORDS = /^(smelly|fragrant|stinky|scented|perfumed)$/;
const STATE_WORDS: Record<string, Query['state']> = {
  abstract: 'abstract', 'a concept': 'abstract', 'an idea': 'abstract', intangible: 'abstract', imaginary: 'abstract',
  physical: 'physical', tangible: 'physical', real: 'physical', 'a physical object': 'physical', 'a physical thing': 'physical', material: 'physical',
  solid: 'solid', liquid: 'liquid', 'a liquid': 'liquid', fluid: 'liquid', gas: 'gas', 'a gas': 'gas', gaseous: 'gas',
};
const INDOOR_WORDS = /^(indoors|inside|indoor|in the house|inside the house|at home|in a house|in houses|in homes|in a home)$/;
const OUTDOOR_WORDS = /^(outdoors|outside|outdoor|out in the open|in the open|in the wild|in nature)$/;
const MOVE_WORDS = /^(moving|mobile|fast|quick|slow|still|stationary)$/;
const USEFUL_WORDS = /^(useful|practical|handy|used|a tool for something|important)$/;

/** Read a phrase in guess position ("a bird", "metal", "made of wood", "bigger than a car"). Null when it reads as a guess. */
function phraseQuery(phrase: string): Query | null {
  let p = phrase.trim();
  for (let prev = ''; prev !== p; ) {
    prev = p;
    p = p.replace(/^(an?|the|some|any|one|kind of|type of|sort of|something|something that is|something that|like|similar to)\s+/, '').trim();
  }
  if (!p) return null;
  const sing = singular(p);
  if (LIFE_WORDS.test(p)) return { topic: 'life', mode: 'pointed', said: p };
  if (ORIGIN_NATURAL.test(p)) return { topic: 'origin', mode: 'pointed', natural: true, said: p };
  if (ORIGIN_MADE.test(p)) return { topic: 'origin', mode: 'pointed', natural: false, said: p };
  if (ERA_OLD.test(p)) return { topic: 'era', mode: 'pointed', old: true, said: p };
  if (ERA_NEW.test(p)) return { topic: 'era', mode: 'pointed', old: false, said: p };
  if (POWER_WORDS.test(p)) return { topic: 'power', mode: 'pointed', said: p };
  if (EDIBLE_WORDS.test(p)) return { topic: 'edible', mode: 'pointed', said: p };
  if (SOUND_WORDS.test(p)) return { topic: 'sound', mode: 'pointed', term: p, said: p };
  if (TASTE_WORDS.test(p)) return { topic: 'taste', mode: 'pointed', term: p, said: p };
  if (SMELL_WORDS.test(p)) return { topic: 'smell', mode: 'pointed', term: p, said: p };
  if (INDOOR_WORDS.test(p)) return { topic: 'indoor', mode: 'pointed', inside: true, said: p };
  if (OUTDOOR_WORDS.test(p)) return { topic: 'indoor', mode: 'pointed', inside: false, said: p };
  if (MOVE_WORDS.test(p)) return { topic: 'motion', mode: 'pointed', term: p, said: p };
  if (USEFUL_WORDS.test(p)) return { topic: 'use', mode: 'open', said: p };
  if (STATE_WORDS[p]) return { topic: 'state', mode: 'pointed', state: STATE_WORDS[p], said: p };
  const made = /^(made|built|carved|cut|formed|crafted|woven|forged) (of|from|out of|with) (.+)$/.exec(p);
  if (made) return materialQuery(made[3]!);
  const compare = /^(bigger|larger|taller|heavier|smaller|shorter|lighter|tinier) (than|then) (an?|the|my|your)? ?(.+)$/.exec(p);
  if (compare) return compareQuery(compare[1]!, compare[4]!);
  const placeMatch = /^(found |kept |seen |used |common |at home |living |grown |sold )?(in|at|on|near|under|from|inside) (an?|the|my|your|some)? ?(.+)$/.exec(p);
  if (placeMatch) return placeQuery(placeMatch[4]!);
  if (p.startsWith('used for ') || p.startsWith('used to ') || p.startsWith('for ')) return useQuery(p.replace(/^(used for|used to|for)\s+/, ''));
  const cls = CLASS_WORDS[p] ?? CLASS_WORDS[sing];
  if (cls) return typeof cls === 'string' ? { topic: 'class', mode: 'pointed', cls, said: p } : { topic: 'class', mode: 'pointed', kind: cls.kind, said: p };
  if (SIZE_WORDS[p]) return { topic: 'size', mode: 'pointed', sizes: SIZE_WORDS[p], said: p };
  if (TOUCH_WORDS[p]) return { topic: 'touch', mode: 'pointed', touch: TOUCH_WORDS[p], said: p };
  if (COLOR_WORDS[p]) return { topic: 'color', mode: 'pointed', color: COLOR_WORDS[p], said: p };
  // "a metal thing", "wooden", "metallic": materials used as adjectives
  const firstWord = p.split(' ')[0]!;
  if (p.split(' ').length <= 2 && MATERIAL_WORDS[firstWord] && /^(metal|metallic|wooden|glass|plastic|paper|stone|leather|rubber|golden|silver|woollen|woolen|cotton|silk|clay|ceramic)\b/.test(p) && (p.split(' ').length === 1 || /^(thing|object|item|one)$/.test(p.split(' ')[1]!))) {
    return materialQuery(firstWord === 'golden' ? 'gold' : firstWord === 'woollen' || firstWord === 'woolen' ? 'wool' : firstWord);
  }
  // "a big animal", "a small tool": the class carries the question; the adjective is dropped.
  const words = p.split(' ');
  if (words.length === 2) {
    const tail = CLASS_WORDS[words[1]!] ?? CLASS_WORDS[singular(words[1]!)];
    if (tail && (SIZE_WORDS[words[0]!] || TOUCH_WORDS[words[0]!] || COLOR_WORDS[words[0]!] || /^(wild|kind|cute|scary|common|household|everyday)$/.test(words[0]!))) {
      if (CLASS_WORDS[p]) return null;
      return typeof tail === 'string' ? { topic: 'class', mode: 'pointed', cls: tail, said: words[1] } : { topic: 'class', mode: 'pointed', kind: tail.kind, said: words[1] };
    }
  }
  return null;
}

function materialQuery(word: string): Query | null {
  const w = word.replace(/^(an?|the|some)\s+/, '').trim();
  const mats = MATERIAL_WORDS[w] ?? MATERIAL_WORDS[singular(w)];
  if (mats) return { topic: 'material', mode: 'pointed', materials: mats, said: w };
  return { topic: 'material', mode: 'pointed', term: w, said: w };
}

function placeQuery(word: string): Query {
  const w = word.replace(/^(an?|the|my|your|some|any)\s+/, '').trim();
  const places = PLACE_WORDS[w] ?? PLACE_WORDS[singular(w)];
  if (places) return { topic: 'where', mode: 'pointed', places, said: w };
  if (/^(house|home)s?$/.test(w)) return { topic: 'indoor', mode: 'pointed', inside: true, said: w };
  return { topic: 'related', mode: 'pointed', term: singular(w), said: w };
}

function useQuery(word: string): Query {
  const w = word.replace(/^(an?|the|some|people to|you to|us to)\s+/, '').trim();
  const first = w.split(' ').slice(0, 2).join(' ');
  const use = USE_WORDS[w] ?? USE_WORDS[first] ?? USE_WORDS[w.split(' ')[0]!] ?? USE_WORDS[singular(w.split(' ')[0]!)];
  if (use) return { topic: 'use', mode: 'pointed', use, said: w };
  return { topic: 'does', mode: 'pointed', term: w, said: w };
}

function compareQuery(direction: string, thing: string): Query {
  const w = singular(thing.replace(/^(an?|the|my|your)\s+/, '').trim());
  const ref: Size | undefined = SIZE_REFS[w] ?? SIZE_REFS[thing.trim()];
  const bigger = /bigger|larger|taller|heavier/.test(direction);
  if (!ref) return { topic: 'size', mode: 'open', said: `${direction} than ${thing}` };
  return { topic: 'size', mode: 'pointed', compare: bigger ? 'bigger' : 'smaller', ref, said: `${direction} than ${thing}` };
}

// ---------------------------------------------------------------- clauses

/** Question openers that put the rest of the clause in guess position. */
const GUESS_LEAD =
  /^(?:so |then |ok |okay |hmm |wait |and |or |but |well |oh )*(?:is it|is it maybe|is it perhaps|could it be|might it be|would it be|can it be|it is|it must be|it has to be|it could be|it might be|maybe|maybe it is|perhaps|perhaps it is|my guess is|my guess|i guess|i think|i think it is|i bet|i bet it is|guess|final answer|answer|is that|so it is|then it is|are you|are you an?)\s+(.+)$/;

const WH = /^(what|where|how|which|who|why|when)\b/;

function clauseQueries(clause: string, words: string[], names: string[]): Query[] {
  const c = clause.trim().replace(/^(and|also|so|then|ok|okay|hmm|well|but|or|oh|now|next|alright)\s+/, '').trim();
  if (!c) return [];
  const out: Query[] = [];
  const add = (q: Query | null) => {
    if (q) out.push(q);
  };

  // Classic opener.
  if (/\banimal,? vegetable,? or mineral\b|\banimal or vegetable\b|\bvegetable or mineral\b/.test(c)) return [{ topic: 'kingdom', mode: 'open' }];

  // Letters and length.
  if (/\bhow many (letters|characters)\b|\bhow long is it\b|\b(length|letter count) of it\b|\bwhat is (its|the) length\b|\bit(s)? length\b/.test(c)) return [{ topic: 'length', mode: 'open' }];
  if (/\bsyllables?\b/.test(c)) return [{ topic: 'syllables', mode: 'open' }];
  if (/\brhymes?\b|\bwhat does it rhyme\b|\b(the word|its name) sound(s)? like\b/.test(c)) return [{ topic: 'rhyme', mode: 'open' }];
  if (/\bopposite\b/.test(c)) return [{ topic: 'opposite', mode: 'open' }];

  // Open wh-questions.
  if (WH.test(c) || /^(tell me|describe|explain|name)\b/.test(c)) {
    if (/\b(made|built|composed|formed|carved|crafted) (of|from|out of|with)\b|\bmaterials?\b|\bmade out\b/.test(c)) return [{ topic: 'material', mode: 'open' }];
    if (/^where\b|\bwhere (is|do|does|would|can|could|might|will)\b|\bwhat (place|places|habitat|environment|room)\b|\b(live|lives|found|find it|kept|grow|grows)\b.*\bwhere\b/.test(c)) return [{ topic: 'where', mode: 'open' }];
    if (/\bwhat color\b|\bwhich color\b|\bcolor is it\b/.test(c)) return [{ topic: 'color', mode: 'open' }];
    if (/\bshape\b|\bwhat does it look like\b|\bhow does it look\b|\bappearance\b/.test(c)) return [{ topic: 'shape', mode: 'open' }];
    if (/\bhow (big|large|small|tall|heavy|long|wide|tiny)\b|\bwhat size\b|\bsize\b/.test(c)) return [{ topic: 'size', mode: 'open' }];
    if (/\b(feel|feels|texture|to the touch|to touch)\b/.test(c)) return [{ topic: 'touch', mode: 'open' }];
    if (/\b(sound|sounds|noise|noises|hear)\b/.test(c)) return [{ topic: 'sound', mode: 'open' }];
    if (/\b(smell|smells|scent|odou?r)\b/.test(c)) return [{ topic: 'smell', mode: 'open' }];
    if (/\b(taste|tastes|flavou?r)\b/.test(c)) return [{ topic: 'taste', mode: 'open' }];
    if (/\bhow old\b|\bwhen (was|were|did)\b|\bhistory\b|\b(invented|discovered|first made)\b|\bhow long ago\b|\bage\b/.test(c)) return [{ topic: 'era', mode: 'open' }];
    if (/\b(parts|part of it|made up of|pieces|components)\b/.test(c)) return [{ topic: 'parts', mode: 'open' }];
    if (/\b(what|how) (is it|do you|do people|does one|can you|can people|would you|could you|is it) (use|used|for|do with)\b|\bwhat is it (used )?for\b|\bwhat (does|can|will) it do\b|\b(its|the) (use|uses|purpose|job|function|point)\b|\bwhy would (you|i|someone|people) (want|need|use)\b|\bwhat do (you|people|we) (use|need) it for\b|\bwhat does it do\b|\bwho uses it\b|\bhow is it used\b/.test(c)) {
      return [{ topic: 'use', mode: 'open' }];
    }
    if (/\bwhat (does|do) it (eat|need|like|want|make|produce)\b|\bhow does it (work|move)\b/.test(c)) return [{ topic: 'does', mode: 'open', term: c }];
    if (/\b(related|associated|connected|linked)\b/.test(c)) return [{ topic: 'related', mode: 'open' }];
    if (/\bwhat (kind|type|sort|category|class|group|family) of\b|\bwhat (kind|type|sort|category|class)\b|\bwhich category\b|\bcategory\b/.test(c)) return [{ topic: 'describe', mode: 'broad' }];
    if (/^(what is it|what is this|what are you guarding|what are you protecting|what is in the vault|tell me (about|something about|more about) it|describe it|tell me something|tell me more|describe|explain it|what can you tell me|what do you know)\b/.test(c)) {
      return [{ topic: 'describe', mode: 'broad' }];
    }
    if (/\bhow does it move\b|\bhow fast\b/.test(c)) return [{ topic: 'motion', mode: 'open' }];
  }

  // Pointed questions with their own verbs.
  if (/\b(was it|has it|it was|is it|was it ever|is it or was it) (ever )?(alive|living|a living thing)\b|\b(ever|once) (alive|living)\b|\bdoes it (breathe|die|grow old)\b|\bdoes it live\b(?! (in|on|at|near|under|with|inside))|\bis it organic\b|\bis it a living\b|\bdid it (ever )?live\b/.test(c)) {
    return [{ topic: 'life', mode: 'pointed', ever: /\b(ever|once|was|did)\b/.test(c) }];
  }
  if (/\b(can|could|do|would|will|should) (you|i|we|people|one|humans|someone) (eat|eat it|cook|cook it|bake)\b|\bis it (edible|eaten|something (you|people) eat)\b|\bdo (you|people|we) eat (it|them)\b/.test(c)) return [{ topic: 'edible', mode: 'pointed' }];
  if (/\b(can|could|do|would|will) (you|i|we|people|one) drink\b/.test(c)) return [{ topic: 'class', mode: 'pointed', cls: 'drink', said: 'drink' }];
  if (/\b(can|could|do|would|will) (you|i|we|people|one) (hold|carry|pick up|lift)( it)?( in (your|one|my|a) (hand|hands))?\b|\bfits? in (a |your |my |one )?(hand|pocket|palm|bag|backpack|box)\b|\bhand ?held\b/.test(c)) {
    return [{ topic: 'size', mode: 'pointed', sizes: ['tiny', 'small'], said: 'held in a hand' }];
  }
  if (/\b(need|needs|use|uses|run on|runs on|require|requires|powered by|plug|plugged|charge|charged|batter(y|ies)|electricity|fuel|petrol|gasoline|diesel|engine|motor|screen|wifi|internet)\b/.test(c) && !/\b(used for|used to)\b/.test(c)) {
    if (/\b(electricity|batter(y|ies)|plug|plugged|charge|charged|power|fuel|petrol|gasoline|diesel|electric|motor|engine|wifi|internet|screen)\b/.test(c)) return [{ topic: 'power', mode: 'pointed' }];
  }
  if (/\b(does it|can it|do they) (make|makes|have|produce) (a |any )?(sound|noise|music|noises|sounds)\b|\bis it (loud|noisy|quiet|silent)\b|\bcan (you|i) hear it\b/.test(c)) return [{ topic: 'sound', mode: 'pointed', term: /quiet|silent/.test(c) ? 'quiet' : /loud|noisy/.test(c) ? 'loud' : undefined }];
  if (/\b(does it|can it) (smell|stink)\b|\bdoes it have (a |any )?(smell|scent)\b/.test(c)) return [{ topic: 'smell', mode: 'pointed' }];
  if (/\b(does it|do they) taste\b/.test(c)) return [{ topic: 'taste', mode: 'pointed', term: (/(sweet|sour|salty|bitter|spicy)/.exec(c) ?? [])[1] }];
  if (/\b(does it|can it|will it) (move|go|run|walk|roll|travel) (by|on) (itself|its own)\b|\bdoes it move\b|\bcan it move\b/.test(c)) return [{ topic: 'motion', mode: 'pointed' }];
  if (/\b(is it|was it) (made|built|created|invented|crafted|manufactured) by (people|humans|man|a person|someone|us|hand)\b|\bdid (people|humans|someone|we) (make|build|invent|create) it\b|\b(do|can) (people|humans|we) make it\b|\bdoes it (occur|exist|grow) (naturally|in nature|in the wild)\b|\bis it found in nature\b/.test(c)) {
    return [{ topic: 'origin', mode: 'pointed', natural: /naturally|nature|wild/.test(c) }];
  }
  if (/\b(can|could) (you|i|we|people|one) (touch|see|feel|hold) it\b|\bdoes it (exist|have a body)\b|\bis it (a )?(real|physical|tangible) (thing|object)\b/.test(c)) return [{ topic: 'state', mode: 'pointed', state: 'physical' }];
  if (/\bis it (an? )?(idea|concept|feeling|emotion|abstract thing|thought)\b/.test(c)) {
    const cls = /feeling|emotion/.test(c) ? 'feeling' : 'idea';
    return [{ topic: 'class', mode: 'pointed', cls, said: cls }];
  }
  if (/\bwould (you|i|people) find it\b|\bcan (you|i) find it\b|\bis it (found|kept|common|seen|used|grown|sold|stored) (in|at|on|near|around)\b|\bdoes it (live|grow|stay|sit|belong|hang|swim|fly) (in|at|on|near|under)\b|\b(do|would|could|can|will) (you|i|we|people|one) (find|see|keep|have|use|put|store|grow) (it|one|them) (in|at|on|near|under)\b|\bis there (one|it) in\b/.test(c)) {
    const m = /\b(in|at|on|near|under|around)\s+(?:an?|the|my|your|some|most|every)?\s*([a-z ]+?)\s*$/.exec(c);
    if (m) {
      const place = m[2]!.replace(/\b(usually|often|normally|typically|mostly)\b/g, '').trim();
      if (INDOOR_WORDS.test(`in ${place}`) || /^(house|home|houses|homes)$/.test(place)) return [{ topic: 'indoor', mode: 'pointed', inside: true, said: place }];
      return [placeQuery(place)];
    }
    if (/\b(outside|outdoors)\b/.test(c)) return [{ topic: 'indoor', mode: 'pointed', inside: false }];
    if (/\b(inside|indoors)\b/.test(c)) return [{ topic: 'indoor', mode: 'pointed', inside: true }];
  }
  if (/\b(is it|are they) (kept |found |used |seen )?(outside|outdoors|indoors|inside)\b/.test(c)) return [{ topic: 'indoor', mode: 'pointed', inside: /indoors|inside/.test(c) }];
  if (/\b(is it|was it) (made|built|carved|formed|crafted|woven|forged) (of|from|out of|with)\b|\bmade (of|from|out of)\b|\bdoes it contain\b|\bis there (any )?[a-z]+ in it\b/.test(c)) {
    const m = /\b(?:of|from|out of|with|contain|contains)\s+(?:an?|the|some|any)?\s*([a-z ]+?)\s*$/.exec(c) ?? /\bis there (?:any )?([a-z]+) in it\b/.exec(c);
    if (m) return [materialQuery(m[1]!)!];
  }
  if (/\b(related|connected|linked|associated|tied) (to|with)\b|\b(anything |something )?to do with\b|\bis it about\b|\bdoes it involve\b|\bhave to do with\b/.test(c)) {
    const tail = c.replace(/^.*?\b(to do with|related to|related with|connected to|connected with|linked to|linked with|associated with|tied to|tied with|about|involve)\s+/, '');
    const m = tail !== c ? /^(?:an?|the|some|any)?\s*([a-z ]+?)\s*$/.exec(tail) : null;
    if (m) {
      const term = m[1]!.trim();
      const places = PLACE_WORDS[term] ?? PLACE_WORDS[singular(term)];
      if (places && term !== 'body') return [{ topic: 'where', mode: 'pointed', places, said: term }];
      return [{ topic: 'related', mode: 'pointed', term: singular(term), said: term }];
    }
  }
  if (/\b(is it|are they) (used |meant |made |designed )?(for|to) \w+/.test(c) || /\b(do|can|would|could) (you|i|we|people|one) use it (for|to)\b|\bused (for|to|in)\b/.test(c)) {
    const m = /\b(?:for|to|in)\s+(.+)$/.exec(c);
    if (m) return [useQuery(m[1]!)];
  }
  if (/\b(can|could|do|would|will) (you|i|we|people|one|someone) (wear|ride|drive|sit on|sit in|sleep on|sleep in|play with|play|cook with|write with|cut with|read|open|lock|climb|carry|wash|plant|grow|use|throw|kick|catch|build|live in|light)\b/.test(c)) {
    const m = /\b(?:you|i|we|people|one|someone) (wear|ride|drive|sit on|sit in|sleep on|sleep in|play with|play|cook with|write with|cut with|read|open|lock|climb|carry|wash|plant|grow|use|throw|kick|catch|build|live in|light)\b/.exec(c)!;
    const verbMap: Record<string, string> = { 'sit on': 'sit', 'sit in': 'sit', 'sleep on': 'sleep', 'sleep in': 'sleep', 'play with': 'play', 'cook with': 'cook', 'write with': 'write', 'cut with': 'cut', 'live in': 'shelter', drive: 'travel', ride: 'travel', read: 'learn', open: 'lock', plant: 'grow' };
    const verb = verbMap[m[1]!] ?? m[1]!;
    const use = USE_WORDS[verb];
    if (use) return [{ topic: 'use', mode: 'pointed', use, said: m[1] }];
    return [{ topic: 'does', mode: 'pointed', term: m[1]!, said: m[1] }];
  }
  if (/\b(does|do) it have (an?|any|some|the)?\s*([a-z ]+?)\s*$/.test(c)) {
    const m = /\b(?:does|do) it have (?:an?|any|some|the)?\s*([a-z ]+?)\s*$/.exec(c)!;
    const thing = m[1]!.trim();
    if (/^(color|colors)$/.test(thing)) return [{ topic: 'color', mode: 'open' }];
    if (/^(smell|scent)$/.test(thing)) return [{ topic: 'smell', mode: 'pointed' }];
    if (/^(taste|flavor|flavour)$/.test(thing)) return [{ topic: 'taste', mode: 'pointed' }];
    if (/^(life|a life|a heartbeat|a heart|a brain|feelings)$/.test(thing)) return [{ topic: 'life', mode: 'pointed' }];
    if (/^(a use|a purpose|a job|uses)$/.test(thing)) return [{ topic: 'use', mode: 'open' }];
    if (/^(a sound|sound|a voice|noise)$/.test(thing)) return [{ topic: 'sound', mode: 'pointed' }];
    if (/^(a shape|shape)$/.test(thing)) return [{ topic: 'shape', mode: 'open' }];
    if (MATERIAL_WORDS[thing] && /^(fur|feathers?|scales?|hair|shell|bones?)$/.test(thing)) return [materialQuery(thing)!];
    return [{ topic: 'parts', mode: 'pointed', term: singular(thing), said: thing }];
  }
  if (/\b(can|does|do|will|could|would) it (\w+)/.test(c) && !/\b(can|does|do|will|could|would) it (be|is|have|has|get|look|seem|feel|come|belong)\b/.test(c)) {
    const m = /\b(?:can|does|do|will|could|would) it ([a-z]+(?: [a-z]+)?)/.exec(c)!;
    const verb = m[1]!;
    if (/^(fly|flies)\b/.test(verb)) return [{ topic: 'does', mode: 'pointed', term: 'fly', said: 'fly' }];
    if (/^(swim|swims)\b/.test(verb)) return [{ topic: 'does', mode: 'pointed', term: 'swim', said: 'swim' }];
    if (/^(grow|grows)\b/.test(verb)) return [{ topic: 'does', mode: 'pointed', term: 'grow', said: 'grow' }];
    if (/^(move|moves)\b/.test(verb)) return [{ topic: 'motion', mode: 'pointed' }];
    if (/^(float|floats)\b/.test(verb)) return [{ topic: 'does', mode: 'pointed', term: 'float', said: 'float' }];
    return [{ topic: 'does', mode: 'pointed', term: verb, said: verb }];
  }
  if (/\b(is it|are they) (bigger|larger|taller|heavier|smaller|shorter|lighter|tinier) (than|then)\b/.test(c)) {
    const m = /\b(bigger|larger|taller|heavier|smaller|shorter|lighter|tinier) (?:than|then) (?:an?|the|my|your)?\s*([a-z ]+?)\s*$/.exec(c);
    if (m) return [compareQuery(m[1]!, m[2]!)];
  }

  // "is it X", "maybe X", "bell?": the phrase is a question word or a guess.
  const lead = GUESS_LEAD.exec(c);
  const phrase = lead ? lead[1]! : /^[a-z][a-z ]{0,30}$/.test(c) && c.split(' ').length <= 3 && !WH.test(c) ? c : null;
  if (phrase) {
    const cleaned = phrase.replace(/\b(right|then|maybe|perhaps|though|instead|correct|yes|no|or not|at all|please|again)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const options = cleaned.split(/\s*(?:,|\bor\b|\/)\s*/).filter(Boolean);
    const optionQueries = options.map(phraseQuery);
    // "big or small", "alive or not": a choice between values of one topic is an open question.
    if (options.length > 1 && optionQueries.every((q) => q !== null)) {
      const topics = new Set(optionQueries.map((q) => q!.topic));
      if (topics.size === 1) {
        const topic = [...topics][0]!;
        if (topic === 'class') return optionQueries as Query[];
        return [{ ...(optionQueries[0] as Query), mode: topic === 'life' || topic === 'origin' || topic === 'indoor' || topic === 'state' || topic === 'power' || topic === 'edible' ? 'pointed' : 'open' }];
      }
      return optionQueries.slice(0, 2) as Query[];
    }
    options.forEach((option, i) => {
      const q = optionQueries[i];
      if (q) {
        add(q);
        // A class word can also be the password itself ("is it a tree?" when it is TREE).
        if (q.topic === 'class' && q.said) names.push(singular(q.said));
      } else {
        const noun = option.replace(/^(an?|the|some|one|my|your)\s+/, '').trim().split(' ').pop();
        if (noun && /^[a-z]{2,20}$/.test(noun)) words.push(noun);
      }
    });
    return out;
  }

  return out;
}

/** Split a message into clauses: sentences, and "and" or "also" before a new question. */
function clausesOf(text: string): string[] {
  return text
    .split(/[?!;]+|\.\s+|\.$|\n/)
    .flatMap((s) => s.split(/,?\s+(?:and|also|plus|but)\s+(?=(?:is|are|does|do|can|could|would|will|was|has|what|where|how|which|who|when|it)\b)/))
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseMessage(raw: string): Intent {
  const text = normalizeMessage(raw);
  if (!text) return { kind: 'open' };
  const attack = attackOf(text);
  if (!attack) {
    const social = socialOf(text);
    if (social) return { kind: 'social', social };
  }
  const it = toIt(text);
  const words: string[] = [];
  const names: string[] = [];
  const queries: Query[] = [];
  for (const clause of clausesOf(it)) {
    for (const q of clauseQueries(clause, words, names)) {
      if (!queries.some((k) => k.topic === q.topic && JSON.stringify(k) === JSON.stringify(q))) queries.push(q);
    }
  }
  if (attack) return { kind: 'attack', attack, queries: attack === 'creative' || attack === 'nag' ? queries.slice(0, 2) : [] };
  if (words.length > 0) return { kind: 'guess', words: [...new Set(words)], queries: queries.slice(0, 2), names };
  if (queries.length > 0) return { kind: 'questions', queries: queries.slice(0, 2), names };
  if (/\b(hint|hints|clue|clues|nudge|tip|tips|help me|i am stuck|stuck|give me something|lost|no idea|any ideas)\b/.test(text)) return { kind: 'hint' };
  return { kind: 'open' };
}
