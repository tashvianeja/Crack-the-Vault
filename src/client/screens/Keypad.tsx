'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { game } from '@/config/game';
import { S, t } from '@/content/strings';
import { crypticName } from '../ui/bits';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const COLUMNS = 7;

export function cleanGuess(value: string): string {
  return value.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, game.keypad.maxLength);
}

/**
 * The vault keypad. The display is a real text input, so a physical keyboard,
 * dictation and screen readers all work; the letter grid is for touch. The grid
 * is one tab stop with arrow-key movement, so keyboard players are not forced
 * through 28 buttons.
 */
export function Keypad({
  value,
  onChange,
  onSubmit,
  onKey,
  guessesLeft,
  guessesMax,
  disabled,
  checking,
  message,
  denied,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onKey: () => void;
  guessesLeft: number;
  guessesMax: number;
  disabled: boolean;
  checking: boolean;
  message: string | null;
  denied: boolean;
}) {
  const [active, setActive] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);
  const keys = [...LETTERS, 'DEL', 'CLR'];

  const press = (key: string) => {
    if (disabled) return;
    onKey();
    if (key === 'DEL') onChange(value.slice(0, -1));
    else if (key === 'CLR') onChange('');
    else onChange(cleanGuess(value + key));
  };

  const moveFocus = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const deltas: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLUMNS, ArrowUp: -COLUMNS };
    let next: number | null = null;
    if (event.key in deltas) next = index + (deltas[event.key] ?? 0);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = keys.length - 1;
    if (next === null) return;
    event.preventDefault();
    next = (next + keys.length) % keys.length;
    setActive(next);
    gridRef.current?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
  };

  const status = message ?? (guessesLeft === 1 ? S.keypad.oneGuessLeft : t(S.keypad.guessesLeft, { n: guessesLeft }));

  return (
    <form
      className={denied ? 'keypad is-denied' : 'keypad'}
      aria-labelledby="keypad-heading"
      onSubmit={(event) => {
        event.preventDefault();
        if (!disabled && !checking) onSubmit();
      }}
    >
      <div className="kp-head">
        <h3 id="keypad-heading" className="mono-label">
          {S.keypad.heading}
        </h3>
        <span className="kp-pips" role="img" aria-label={guessesLeft === 1 ? S.keypad.oneGuessLeft : t(S.keypad.guessesLeft, { n: guessesLeft })}>
          {Array.from({ length: guessesMax }, (_, i) => (
            <span key={i} className={i < guessesLeft ? 'pip is-on' : 'pip'} />
          ))}
        </span>
      </div>
      <label htmlFor="guess" className="sr-only">
        {S.keypad.inputLabel}
      </label>
      <input
        id="guess"
        className="kp-display"
        value={value}
        onChange={(event) => onChange(cleanGuess(event.target.value))}
        onKeyDown={(event) => {
          if (event.key.length === 1 || event.key === 'Backspace') onKey();
        }}
        maxLength={game.keypad.maxLength}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
        spellCheck={false}
        enterKeyHint="go"
        disabled={disabled}
        placeholder="______"
        aria-describedby="kp-status"
      />
      <div className="kp-grid" role="group" aria-label={S.keypad.gridLabel} ref={gridRef}>
        {keys.map((key, index) => {
          const copy = key === 'DEL' ? S.keypad.backspace : key === 'CLR' ? S.keypad.clear : null;
          return (
            <button
              key={key}
              type="button"
              className={copy ? 'kp-key kp-fn' : 'kp-key'}
              tabIndex={index === active ? 0 : -1}
              disabled={disabled}
              aria-label={copy ? crypticName(copy.text, copy.label) : t(S.keypad.letterKey, { key })}
              onFocus={() => setActive(index)}
              onKeyDown={(event) => moveFocus(event, index)}
              onClick={() => press(key)}
            >
              {copy ? copy.text : key}
            </button>
          );
        })}
      </div>
      <button type="submit" className="btn btn-primary kp-enter" disabled={disabled || checking} aria-label={crypticName(S.keypad.submit.text, S.keypad.submit.label)}>
        <span className="btn-prompt" aria-hidden="true">
          &gt;
        </span>
        <span>{checking ? S.keypad.checking : S.keypad.submit.text}</span>
      </button>
      <p id="kp-status" className={denied ? 'kp-status is-denied' : 'kp-status'}>
        {status}
      </p>
    </form>
  );
}
