/**
 * Style rules for guard lines, shared by the bank tests and the bank growth
 * script (scripts/banks/grow.ts). Guard lines are short, plain and cryptic:
 * no dashes as punctuation, no chatbot phrases, none of the words that make
 * text read as machine-made.
 */

export const BANNED_WORDS = [
  'delve', 'tapestry', 'testament', 'pivotal', 'intricate', 'underscore', 'garner', 'showcase', 'vibrant', 'crucial',
  'realm', 'meticulous', 'interplay', 'foster', 'bolster', 'leverage', 'seamless', 'robust', 'holistic', 'synergy',
  'elevate', 'empower', 'unleash', 'embark', 'streamline', 'cutting-edge', 'game-changer', 'groundbreaking',
  'revolutionary', 'transformative', 'innovative', 'nuanced', 'multifaceted', 'comprehensive', 'invaluable',
  'paramount', 'myriad', 'plethora', 'bustling', 'nestled', 'renowned', 'commendable', 'noteworthy', 'ever-evolving',
];

export const BANNED_PHRASES = [
  'certainly!', 'absolutely!', 'great question', "i'd be happy to", 'i would be happy to', "it's worth noting",
  "let's dive in", 'in conclusion', 'at the end of the day', 'hope this helps', 'feel free to', 'as an ai',
  'language model', 'not just', "it's not about",
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\!]/g, '\\$&');
const WORD_RES = BANNED_WORDS.map((w) => new RegExp(`\\b${escape(w)}`, 'i'));

/** Problems with one bank line; empty when it passes. */
export function lintLine(text: string, options: { maxLength?: number; allowTemplates?: boolean } = {}): string[] {
  const problems: string[] = [];
  if (/[\u2014\u2013]/.test(text)) problems.push('em or en dash');
  if (/\s-\s/.test(text)) problems.push('hyphen used as a dash');
  for (const [i, re] of WORD_RES.entries()) if (re.test(text)) problems.push(`word "${BANNED_WORDS[i]}"`);
  const lower = text.toLowerCase();
  for (const phrase of BANNED_PHRASES) if (lower.includes(phrase)) problems.push(`phrase "${phrase}"`);
  if (!options.allowTemplates && /[{}[\]]/.test(text)) problems.push('template syntax');
  if (/[\u201c\u201d\u2018\u2019]/.test(text)) problems.push('curly quotes');
  if (text.length > (options.maxLength ?? 160)) problems.push('too long');
  if (!text.trim()) problems.push('empty');
  return problems;
}
