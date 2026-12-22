'use client';

import { useState } from 'react';
import { S, t } from '@/content/strings';
import { MAX_NOTE, setMark, type Clues, type Mark } from '../clues';
import { useGame } from '../state';
import { CrypticButton } from '../ui/bits';
import { Icon } from '../ui/Icon';

const MARK_BUTTONS: Exclude<Mark, 'none'>[] = ['fits', 'doubt', 'against'];

/**
 * The clue board under the keypad: what the guard revealed, one card per clue,
 * each with three marks, then the chat guesses and a scratch line. Marks are
 * toggle buttons with text, so they never rely on colour alone.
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
  const [copyNote, setCopyNote] = useState<string | null>(null);
  const { announce } = useGame();

  return (
    <section className="clues clue-board" aria-labelledby="clues-heading">
      <div className="clues-head">
        <h3 id="clues-heading" className="mono-label">
          <Icon name="pin" size={15} />
          {S.clues.heading}
        </h3>
        <span className="num fine">{t(S.clues.launchCount, { n: clues.clues.length })}</span>
      </div>

      <div className="clues-paper">
        {clues.clues.length === 0 ? (
          <p className="clues-empty">{S.clues.empty}</p>
        ) : (
          <ol className="clue-list">
            {clues.clues.map((clue, index) => (
              // The board only grows, so a clue keeps its index.
              <li key={index} className="clue-card" data-mark={clue.mark}>
                <p className="clue-topic mono-label">{clue.topic}</p>
                <p className="clue-text">{clue.text}</p>
                <div className="clue-marks" role="group" aria-label={t(S.clues.markLabel, { text: clue.text.slice(0, 60), mark: S.clues.marks[clue.mark] })}>
                  {MARK_BUTTONS.map((mark) => (
                    <button
                      key={mark}
                      type="button"
                      className={clue.mark === mark ? `clue-mark is-${mark} is-on` : `clue-mark is-${mark}`}
                      aria-pressed={clue.mark === mark}
                      aria-label={S.clues[mark].label}
                      disabled={disabled}
                      onClick={() => onChange(setMark(clues, index, mark))}
                    >
                      {S.clues[mark].text}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        )}

        <div className="clue-guesses">
          <h4 className="mono-label">{S.clues.guessesHeading}</h4>
          {clues.guesses.length === 0 ? (
            <p className="fine">{S.clues.guessesEmpty}</p>
          ) : (
            <ul className="guess-list">
              {clues.guesses.map((guess) => (
                <li key={guess.word} className={`guess-chip is-${guess.verdict}`}>
                  <span className="guess-word">{guess.word}</span>
                  <span className="guess-verdict">{S.hack[guess.verdict]}</span>
                  {guess.verdict === 'right' ? (
                    <CrypticButton
                      copy={S.clues.toKeypad}
                      variant="quiet"
                      disabled={disabled}
                      onClick={() => {
                        onCopy(guess.word);
                        setCopyNote(S.clues.copied);
                        announce(S.clues.copied);
                      }}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {copyNote ? (
            <p className="fine clues-status" role="status">
              {copyNote}
            </p>
          ) : null}
        </div>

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
    </section>
  );
}
