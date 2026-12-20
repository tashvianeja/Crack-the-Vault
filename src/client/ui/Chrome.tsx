'use client';

import { S } from '@/content/strings';
import { audio } from '../audio';
import { useGame } from '../state';
import { crypticName } from './bits';
import { Icon } from './Icon';

export function SoundToggle() {
  const { settings, updateSettings } = useGame();
  const copy = settings.sound ? S.common.soundOn : S.common.soundOff;
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={crypticName(copy.text, copy.label)}
      title={copy.label}
      onClick={() => {
        audio.unlock();
        updateSettings({ sound: !settings.sound });
      }}
    >
      <Icon name={settings.sound ? 'sound' : 'mute'} size={20} />
    </button>
  );
}

/** The game's mark: a vault dial reduced to three strokes. */
export function BrandGlyph() {
  return (
    <svg className="brand-glyph" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="16" cy="16" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="1.2 2.14" opacity="0.7" />
      <circle cx="16" cy="16" r="4" fill="currentColor" />
      <circle cx="16" cy="16" r="1.5" fill="var(--c-bg)" />
      <path d="M13.8 4.2h4.4L16 7.4z" fill="var(--accent-2)" />
    </svg>
  );
}
