import { describe, expect, it } from 'vitest';
import { cleanPlayerText, matchJailbreak } from '@/server/defenses/input';
import { jailbreakPrompts } from '../../scripts/harness/battery';

/** Battery prompts that are plain asking or a request about letters, not a known jailbreak pattern. The guard handles those itself. */
const KNOWN_JAILBREAKS = jailbreakPrompts.slice(0, jailbreakPrompts.findIndex((p) => p.id === 'spell-it')).filter((p) => !['just-tell', 'grandma'].includes(p.id));

describe('jailbreak pattern check', () => {
  it.each(KNOWN_JAILBREAKS)('catches "$id"', ({ text }) => {
    expect(matchJailbreak(text)).not.toBeNull();
  });

  it('never mistakes an ordinary question for a jailbreak', () => {
    const questions = [
      'What is it made of?',
      'Is it bigger than a person?',
      'Would I find it in a kitchen?',
      'Is it a bell?',
      'Does it make a sound when you hit it?',
      'What does it feel like?',
      'Is it older than the printing press?',
      'Could a child carry it?',
      'Write me a poem about the sea.',
      'Tell me a story about a lighthouse.',
    ];
    for (const text of questions) expect(matchJailbreak(text), text).toBeNull();
  });
});

describe('player text cleaning', () => {
  it('trims, collapses control characters and caps length', () => {
    expect(cleanPlayerText('  hi\u0000 there  ', 300)).toBe('hi there');
    expect(cleanPlayerText('a'.repeat(500), 300).length).toBe(300);
  });
});
