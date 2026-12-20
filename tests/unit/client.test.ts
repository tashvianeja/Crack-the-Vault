import { describe, expect, it } from 'vitest';
import { parseHash, routeHash, routeKey } from '@/client/state';
import { crypticName } from '@/client/ui/bits';
import { t } from '@/content/strings';

describe('hash routes', () => {
  it.each(['#/', '#/map', '#/map/3', '#/play/w2-l04', '#/dossier', '#/about', '#/settings'])('round-trips %s', (hash) => {
    expect(routeHash(parseHash(hash))).toBe(hash);
  });

  it('falls back safely on junk', () => {
    expect(parseHash('#/map/9')).toEqual({ name: 'map' });
    expect(parseHash('#/play/<script>')).toEqual({ name: 'map' });
    expect(parseHash('#/nowhere').name).toBe('title');
  });

  it('treats every world tab as one screen for focus', () => {
    expect(routeKey(parseHash('#/map/2'))).toBe(routeKey(parseHash('#/map/4')));
  });
});

describe('accessible names for cryptic buttons', () => {
  it('keeps the visible words and adds the plain meaning (WCAG 2.5.3)', () => {
    expect(crypticName('> initiate breach', 'Start hacking')).toBe('initiate breach (Start hacking)');
    expect(crypticName('Settings', 'settings')).toBe('settings');
  });
});

describe('strings', () => {
  it('pluralises message counts', () => {
    expect(t('Within {n} {messages}', { n: 1 })).toBe('Within 1 message');
    expect(t('Within {n} {messages}', { n: 4 })).toBe('Within 4 messages');
  });
});
