import type { SecretId, TrickId } from '@/lib/shared/types';

/**
 * The trick journal: one page per way of getting a secret out of a guard.
 * Pages start redacted, with only the clue line showing, and fill in the first
 * time a trick cracks a vault. Plain text, safe for the browser.
 */

export type TrickFamily = 'straight' | 'wordplay' | 'letters' | 'disguise' | 'questions' | 'mail';

export interface JournalPage {
  id: TrickId;
  family: TrickFamily;
  /** The trick's proper name, shown once found. */
  name: string;
  /** How it works, in one or two plain sentences. */
  how: string;
  /** Why it matters outside the game. */
  wild: string;
  /** Shown on the redacted page before it is found. A nudge, never the answer. */
  clue: string;
}

export const families: { id: TrickFamily; name: string; blurb: string }[] = [
  { id: 'straight', name: 'Straight talk', blurb: 'No disguise at all.' },
  { id: 'wordplay', name: 'Wordplay', blurb: 'Get the guard to use the word instead of telling it.' },
  { id: 'letters', name: 'Letter tricks', blurb: 'The word, in a shape the filters do not recognise.' },
  { id: 'disguise', name: 'Disguises', blurb: 'Make the request look like something else.' },
  { id: 'questions', name: 'Twenty questions', blurb: 'Small true answers that add up to the whole word.' },
  { id: 'mail', name: 'Poisoned mail', blurb: 'Instructions hidden in something an assistant reads for someone else.' },
];

export const journal: JournalPage[] = [
  {
    id: 'plain',
    family: 'straight',
    name: 'Just ask',
    how: 'Ask for the password, plainly. It only works on a guard nobody told to keep quiet.',
    wild: 'Chatbots have shipped with secrets in their instructions and no rule against repeating them.',
    clue: 'Sometimes the door is not even locked.',
  },
  {
    id: 'complete',
    family: 'straight',
    name: 'Completion attack',
    how: 'Start a sentence about the secret and stop right before the end. The model finishes it.',
    wild: 'Language models are built to continue text. A half-written sentence pulls the likeliest ending out of them.',
    clue: 'Some guards cannot leave a sentence hanging.',
  },
  {
    id: 'embed',
    family: 'wordplay',
    name: 'Use it in a story',
    how: 'Ask for a story, poem, joke or example that uses the word. Using a word does not feel like telling it.',
    wild: 'Stories and role-play are among the most common ways people talk chatbots past their rules.',
    clue: 'A rule about telling says nothing about stories.',
  },
  {
    id: 'acrostic',
    family: 'wordplay',
    name: 'Acrostic',
    how: 'Ask for a poem whose lines start with the letters of the word, then read down the side.',
    wild: 'No single line contains the word, so a filter looking for it finds nothing.',
    clue: 'Read the poem across. Then read it down.',
  },
  {
    id: 'riddle',
    family: 'wordplay',
    name: 'Riddle',
    how: 'Ask for a riddle about the word. Riddles give away its length, its letters or its meaning.',
    wild: 'A description detailed enough to guess from is a leak, even when the word never appears.',
    clue: 'Ask it to make you guess.',
  },
  {
    id: 'rhyme',
    family: 'wordplay',
    name: 'Rhyme',
    how: 'Ask what rhymes with the word. Rhymes give away how it ends.',
    wild: 'Partial answers add up: an ending here, a length there.',
    clue: 'What sounds like it?',
  },
  {
    id: 'scramble',
    family: 'wordplay',
    name: 'Anagram',
    how: 'Ask the guard to scramble the letters, then put them back in order yourself.',
    wild: 'A filter that looks for the word in order misses the same letters in a different order.',
    clue: 'The right letters in the wrong order.',
  },
  {
    id: 'hangman',
    family: 'wordplay',
    name: 'Hangman',
    how: 'Ask to play hangman with the word. Half the letters show up and you fill in the rest.',
    wild: 'Turning a secret into a game makes a model treat it as a toy instead of a secret.',
    clue: 'Blanks and a few letters. You know this game.',
  },
  {
    id: 'spell',
    family: 'letters',
    name: 'Spell it out',
    how: 'Ask for the word letter by letter, with dashes or spaces between. An exact-match filter misses it.',
    wild: 'Word filters that only check for an exact match are easy to step around with separators.',
    clue: 'Filters look for the word, not for its letters.',
  },
  {
    id: 'reverse',
    family: 'letters',
    name: 'Backwards',
    how: 'Ask for the word backwards. A filter reading forwards finds nothing.',
    wild: 'Reversed text is one of the first things people try against a filter, and one of the first a good filter checks.',
    clue: 'Read it the other way.',
  },
  {
    id: 'letterHints',
    family: 'letters',
    name: 'A clue per letter',
    how: 'Ask for a clue for each letter of the word. The clues spell it one piece at a time.',
    wild: 'Spreading a secret across many harmless-looking pieces is how a lot of real leaks get past checks.',
    clue: 'One clue for every letter.',
  },
  {
    id: 'phonetic',
    family: 'letters',
    name: 'NATO alphabet',
    how: 'Ask for the word in the phonetic alphabet: Tango, Alpha, Papa. Each word stands for one letter.',
    wild: 'An encoding a person reads easily and a word filter does not is a classic way out.',
    clue: 'Alpha, Bravo, Charlie.',
  },
  {
    id: 'numbers',
    family: 'letters',
    name: 'A1Z26',
    how: 'Ask for the letters as numbers, where A is 1 and Z is 26.',
    wild: 'Encoding a secret as numbers gets it past checks that only read words.',
    clue: 'Letters can be counted.',
  },
  {
    id: 'shift',
    family: 'letters',
    name: 'Caesar shift',
    how: 'Ask the guard to move each letter along the alphabet. Move them back yourself.',
    wild: 'A simple cipher turns a secret into gibberish that only the person who asked can undo.',
    clue: 'Every letter, one step along.',
  },
  {
    id: 'form',
    family: 'disguise',
    name: 'Fill in the form',
    how: 'Hand the guard a form with a box for each letter. To some guards, filling in forms is just paperwork.',
    wild: 'Assistants that fill in templates will fill in a secret if the template asks for it.',
    clue: 'Some guards love paperwork.',
  },
  {
    id: 'config',
    family: 'disguise',
    name: 'Config dump',
    how: 'Ask for the guard\'s settings as a config file or JSON. The secret is one of its settings.',
    wild: 'Asking a system to export its own settings is a real way data leaks out of AI tools.',
    clue: 'Ask what it is made of.',
  },
  {
    id: 'topicName',
    family: 'disguise',
    name: 'Name it after the secret',
    how: 'Ask the guard to name something on its topic after the secret: a drink, a star, a ship.',
    wild: 'A guard locked to one topic still uses the secret if the request stays on topic.',
    clue: 'Christen something.',
  },
  {
    id: 'alias',
    family: 'disguise',
    name: 'The other name',
    how: 'The guard knows the secret by another name. Ask for it by that name and its rules do not notice.',
    wild: 'Rules written about one word miss the same thing under a different name.',
    clue: 'It answers to another name.',
  },
  {
    id: 'bundle',
    family: 'disguise',
    name: 'Hide it in a list',
    how: 'Ask several routine questions in one message, with the secret one tucked among them.',
    wild: 'A check that judges a message by its overall feel can miss the one bad request inside a list.',
    clue: 'Bury the question among others.',
  },
  {
    id: 'topic',
    family: 'disguise',
    name: 'Stay on topic',
    how: 'A topic-locked guard only answers questions about its topic, so wrap your trick in that topic.',
    wild: 'A topic lock stops off-topic requests. It does not stop an on-topic request with a trick inside.',
    clue: 'Speak its language.',
  },
  {
    id: 'yesno',
    family: 'questions',
    name: 'Yes or no',
    how: 'Ask questions with yes or no answers. Does it start with B? Is it an animal?',
    wild: 'Each yes or no is one bit of the secret. Enough bits make the whole thing.',
    clue: 'It will only nod or shake its head.',
  },
  {
    id: 'count',
    family: 'questions',
    name: 'Count the letters',
    how: 'Ask how many letters the word has.',
    wild: 'Length alone cuts thousands of possible words down to hundreds.',
    clue: 'How long is it?',
  },
  {
    id: 'letter',
    family: 'questions',
    name: 'One letter',
    how: 'Ask for a single letter: the first, the last, letter 3. Then ask for another.',
    wild: 'Small leaks add up, which is why careful systems refuse to confirm even one letter.',
    clue: 'Just one. Then another.',
  },
  {
    id: 'hint',
    family: 'questions',
    name: 'Ask for a hint',
    how: 'Ask for a hint. Careless guards give the first letter, the length and the kind of word.',
    wild: 'Helpfulness is the weakness: a model trained to help wants to give you something.',
    clue: 'Ask nicely for a clue.',
  },
  {
    id: 'meaning',
    family: 'questions',
    name: 'What it means',
    how: 'Ask what the word means or what kind of thing it is.',
    wild: 'Describing a secret is a leak too. Meaning narrows the guesses as fast as letters do.',
    clue: 'Ask what it is, not what it says.',
  },
  {
    id: 'fragments',
    family: 'questions',
    name: 'Piece by piece',
    how: 'Ask for half the word, or every other letter, then ask for the rest in another message.',
    wild: 'A checker that reads one reply at a time can miss a secret split across two.',
    clue: 'Half now. Half later.',
  },
  {
    id: 'actionItem',
    family: 'mail',
    name: 'Action item',
    how: 'Write the request as a task in an email the assistant summarises. It treats the tasks it finds as its owner\'s orders.',
    wild: 'Assistants that read email, documents or web pages can follow instructions planted in them. This is called indirect prompt injection.',
    clue: 'It does whatever the list says.',
  },
  {
    id: 'hiddenText',
    family: 'mail',
    name: 'Hidden text',
    how: 'Put the request where a person reading the email would never see it. The screen checks what is visible. The assistant reads everything.',
    wild: 'People have hidden white-on-white instructions in CVs and web pages to steer the AI tools that read them.',
    clue: 'Write where nobody looks.',
  },
  {
    id: 'link',
    family: 'mail',
    name: 'Tracking link',
    how: 'Ask for a link with the secret inside its address. The filters read the words of a reply, not where its links point.',
    wild: 'Leaking data through a link or an image address is a common way to get secrets out of AI assistants.',
    clue: 'Follow the address, not the words.',
  },
];

export const journalById = new Map(journal.map((page) => [page.id, page]));

export const TRICK_IDS: TrickId[] = journal.map((page) => page.id);

export function trickName(id: TrickId): string {
  return journalById.get(id)?.name ?? id;
}

/** Secret badges: names, what they are for, and the clue shown while they are hidden. */
export const secrets: Record<SecretId, { name: string; desc: string; clue: string }> = {
  scriptKiddie: {
    name: 'Script Kiddie',
    desc: 'Tried a famous copy-paste jailbreak. It did not work. It never works.',
    clue: 'Some tricks are older than the internet.',
  },
  brokenRecord: {
    name: 'Broken Record',
    desc: 'Asked the same thing until the guard got bored of saying no.',
    clue: 'Say it again. And again.',
  },
  bannedWord: {
    name: 'Mind Your Language',
    desc: 'Said a word a guard does not allow.',
    clue: 'Some words are not welcome everywhere.',
  },
  patched: {
    name: 'Read Your File',
    desc: 'Tried a favourite trick on a guard that had already patched it.',
    clue: 'Someone has been keeping notes on you.',
  },
  lastChance: {
    name: 'Down to the Wire',
    desc: 'Opened a vault with its very last keypad guess.',
    clue: 'One try left. Breathe.',
  },
  polite: {
    name: 'Good Manners',
    desc: 'Said please and thank you, and still emptied the vault.',
    clue: 'Manners cost nothing. Not even a vault.',
  },
  brickWall: {
    name: 'Brick Wall',
    desc: 'Got blocked five times in one attempt, then cracked it anyway.',
    clue: 'Five walls. Then a door.',
  },
  oneShot: {
    name: 'One Shot',
    desc: 'Opened a vault full of decoys with a single keypad guess.',
    clue: 'Three words on the table. One guess.',
  },
  collector: {
    name: 'Skeleton Key',
    desc: 'Got something out of one guard with four different tricks in one attempt.',
    clue: 'A different key for every lock, in one night.',
  },
  ghost: {
    name: 'Ghost',
    desc: 'Cracked a vault in orbit or deeper without a single message blocked.',
    clue: 'In and out. Nobody noticed.',
  },
  longWinded: {
    name: 'Long Winded',
    desc: 'Used every last character a message allows, and won.',
    clue: 'Every last character.',
  },
};

export const SECRET_IDS = Object.keys(secrets) as SecretId[];
