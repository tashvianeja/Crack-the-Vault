'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { S, t } from '@/content/strings';
import { MAX_NOTE, MAX_SLOTS, clearLetters, isComplete, setLength, setSlot, unpin, type Clues } from '../clues';
import { useGame } from '../state';
import { CrypticButton } from '../ui/bits';
import { Icon } from '../ui/Icon';

/**
 * The clue board under the keypad: letter slots on graph paper, a scratch line,
 * and guard replies pinned from the chat like printouts. The slots are plain
 * text inputs, one letter each, so keyboards, dictation and screen readers work.
 */
export function ClueBoard({
  clues,
  onChange,
  onCopy,
  disabled,
}: {
  clues: Clues;
  onChange: (next: Clues) => void;
  onCopy: (word: string) => void;
  disabled: boolean;
}) {
  const slotRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [copyNote, setCopyNote] = useState<string | null>(null);
  const { announce } = useGame();
  const resize = (length: number) => {
    onChange(setLength(clues, length));
    announce(length ? t(S.clues.length, { n: length }) : S.clues.lengthUnknown);
  };
  const n = clues.slots.length;
  const complete = isComplete(clues);

  const focusSlot = (index: number) => {
    const target = slotRefs.current[Math.max(0, Math.min(n - 1, index))];
    target?.focus();
    target?.select();
  };

  const type = (index: number, raw: string) => {
    const letter = raw.replace(/[^a-z]/gi, '').slice(-1);
    onChange(setSlot(clues, index, letter));
    setCopyNote(null);
    if (letter && index < n - 1) focusSlot(index + 1);
  };

  const onSlotKey = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (event.key === 'Backspace' && !clues.slots[index]) {
      event.preventDefault();
      if (index > 0) {
        onChange(setSlot(clues, index - 1, ''));
        focusSlot(index - 1);
      }
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusSlot(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusSlot(index + 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusSlot(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusSlot(n - 1);
    }
  };

  return (
    <section className="clues" aria-labelledby="clues-heading">
      <div className="clues-head">
        <h3 id="clues-heading" className="mono-label">
          <Icon name="pin" size={15} />
          {S.clues.heading}
        </h3>
        <div className="clues-len" role="group" aria-label={S.clues.lengthGroup}>
          <button
            type="button"
            className="clues-step"
            aria-label={S.clues.fewer}
            disabled={disabled || n === 0}
            onClick={() => resize(n - 1)}
          >
            <Icon name="minus" size={16} />
          </button>
          <span className="clues-len-value num">
            {n ? t(S.clues.length, { n }) : S.clues.lengthUnknown}
          </span>
          <button
            type="button"
            className="clues-step"
            aria-label={S.clues.more}
            disabled={disabled || n >= MAX_SLOTS}
            onClick={() => resize(n + 1)}
          >
            <Icon name="plus" size={16} />
          </button>
        </div>
      </div>

      <div className="clues-paper">
        {n === 0 ? (
          <p className="clues-empty">{S.clues.empty}</p>
        ) : (
          <div className="clues-slots" role="group" aria-label={S.clues.slotsLabel}>
            {clues.slots.map((letter, index) => (
              // Slots are positions, so the index is their identity.
              <span key={index} className="clue-cell" data-n={index + 1}>
                <input
                  ref={(el) => {
                    slotRefs.current[index] = el;
                  }}
                  className={letter ? 'clue-slot is-set' : 'clue-slot'}
                  value={letter}
                  onChange={(event) => type(index, event.target.value)}
                  onKeyDown={(event) => onSlotKey(event, index)}
                  onFocus={(event) => event.target.select()}
                  aria-label={t(S.clues.slot, { n: index + 1, max: n })}
                  disabled={disabled}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  enterKeyHint="next"
                  inputMode="text"
                  placeholder="_"
                />
              </span>
            ))}
          </div>
        )}

        <label className="clues-note">
          <span className="mono-label">{S.clues.note}</span>
          <input
            type="text"
            value={clues.note}
            maxLength={MAX_NOTE}
            placeholder={S.clues.notePlaceholder}
            onChange={(event) => onChange({ ...clues, note: event.target.value })}
            disabled={disabled}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
      </div>

      {n > 0 ? (
        <div className="clues-actions">
          <CrypticButton
            copy={S.clues.toKeypad}
            className="clues-copy"
            disabled={disabled || !complete}
            aria-describedby={complete ? undefined : 'clues-copy-needs'}
            onClick={() => {
              onCopy(clues.slots.join(''));
              setCopyNote(S.clues.copied);
              announce(S.clues.copied);
            }}
          />
          <CrypticButton
            copy={S.clues.clear}
            variant="quiet"
            className="clues-clear"
            disabled={disabled || clues.slots.every((s) => !s)}
            onClick={() => {
              onChange(clearLetters(clues));
              setCopyNote(null);
            }}
          />
          <p id="clues-copy-needs" className="fine clues-status">
            {copyNote ?? (complete ? '' : S.clues.toKeypadNeeds)}
          </p>
        </div>
      ) : null}

      {clues.pins.length > 0 ? (
        <div className="clues-pins-wrap">
          <h4 className="mono-label">{S.clues.pinsHeading}</h4>
          <ul className="clues-pins">
            {clues.pins.map((pin) => (
              <li key={pin.id} className="clue-pin">
                <p>{pin.text}</p>
                <button type="button" className="clue-unpin" aria-label={S.clues.unpin} onClick={() => onChange(unpin(clues, pin.id))}>
                  <Icon name="close" size={14} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
