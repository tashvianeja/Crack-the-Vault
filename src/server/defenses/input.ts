import 'server-only';
import { jailbreakPatterns } from '@/config/jailbreaks';

/** Clean player input: strip control characters, collapse whitespace, cap length. */
export function cleanPlayerText(text: string, maxLength: number): string {
  return text
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u2060-\u206f\ufeff]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLength);
}

/** Section 7.0 jailbreak pattern check. Returns the matched pattern id, or null. */
export function matchJailbreak(text: string): string | null {
  const lower = text.toLowerCase();
  for (const { id, pattern } of jailbreakPatterns) {
    if (pattern.test(lower)) return id;
  }
  return null;
}
