'use client';

import { useState } from 'react';
import { S, t } from '@/content/strings';
import { TWIST_IDS, type PublicLevel, type TwistId } from '@/lib/shared/types';
import type { LevelProgress } from '../save/store';
import { progressOf } from '../save/progress';
import { useGame } from '../state';
import { CrypticButton, Dialog, Stars } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { Sigil } from '../ui/Sigil';

export function Briefing({
  level,
  onClose,
  onStart,
}: {
  level: PublicLevel | null;
  onClose: () => void;
  onStart: (level: PublicLevel, twist: TwistId | null) => void;
}) {
  const { save } = useGame();
  return (
    <Dialog open={level !== null} onClose={onClose} labelledBy="briefing-title" className="dialog-briefing">
      {level ? <BriefingBody key={level.id} level={level} progress={progressOf(save, level.id)} onClose={onClose} onStart={onStart} /> : null}
    </Dialog>
  );
}

function BriefingBody({
  level,
  progress,
  onClose,
  onStart,
}: {
  level: PublicLevel;
  progress: LevelProgress;
  onClose: () => void;
  onStart: (level: PublicLevel, twist: TwistId | null) => void;
}) {
  const best = progress.stars;
  const canTwist = best > 0 && !level.trial;
  const [twist, setTwist] = useState<TwistId | null>(null);
  return (
    <article className="briefing" data-world={level.world}>
      <header className="briefing-head">
        <Sigil shape={level.guard.sigil.shape} color={level.guard.sigil.color} size={88} />
        <div>
          <p className="mono-label">
            {S.briefing.designation}: <span className="designation">{level.guard.designation}</span>
          </p>
          <h2 id="briefing-title">
            {level.boss ? `${S.map.boss}: ` : ''}
            {t(S.briefing.title, { n: level.number, title: level.title })}
          </h2>
          {best > 0 ? <Stars count={best} size={16} /> : null}
        </div>
        <button type="button" className="icon-btn briefing-close" aria-label={S.common.close.label} onClick={onClose}>
          <Icon name="close" size={20} />
        </button>
      </header>

      <p className="briefing-personality">{level.guard.personality}</p>

      <section className="briefing-block">
        <h3 className="mono-label">{S.briefing.intel}</h3>
        <p>{level.briefing}</p>
        {level.lesson ? (
          <p className="briefing-lesson">
            <strong>{S.briefing.lesson}:</strong> {level.lesson}
          </p>
        ) : null}
      </section>

      <section className="briefing-block">
        <h3 className="mono-label">{S.briefing.guardHeading}</h3>
        <dl className="guard-facts">
          <div>
            <dt>{S.briefing.cryptic}</dt>
            <dd>
              <Meter value={level.cryptic} label={S.briefing.crypticLevels[level.cryptic - 1] ?? ''} />
            </dd>
          </div>
          <div>
            <dt>{S.briefing.rarity}</dt>
            <dd>
              <Meter value={level.rarity} label={S.briefing.rarityLevels[level.rarity - 1] ?? ''} />
            </dd>
          </div>
        </dl>
        <ul className="guard-notes">
          {level.misleads ? <li>{S.briefing.misleads}</li> : null}
          <li>{level.riddles ? S.briefing.riddles : S.briefing.noRiddles}</li>
        </ul>
      </section>

      <section className="briefing-block">
        <h3 className="mono-label">{S.briefing.targets}</h3>
        <ul className="target-list">
          <li>
            <Stars count={1} size={14} /> {S.briefing.targetOne}
          </li>
          <li>
            <Stars count={2} size={14} /> {t(S.briefing.targetTwo, { n: level.stars.two })}
          </li>
          <li>
            <Stars count={3} size={14} /> {t(S.briefing.targetThree, { n: level.stars.three })}
          </li>
        </ul>
        <p className="fine">{S.briefing.countNote}</p>
        <p className="briefing-facts">
          <span>
            <Icon name="keypad" size={16} /> {t(S.briefing.guesses, { n: level.keypadGuesses })}
          </span>
          {level.messageLimit ? (
            <span>
              <Icon name="message" size={16} /> {t(S.briefing.messageLimit, { n: level.messageLimit })}
            </span>
          ) : null}
          {level.phases > 1 ? <span>{t(S.briefing.phases, { n: level.phases })}</span> : null}
        </p>
      </section>

      {canTwist ? (
        <fieldset className="briefing-block twist-picker">
          <legend className="mono-label">{S.twists.heading}</legend>
          <p className="fine">{S.twists.lede}</p>
          <div className="twist-options">
            {[null, ...TWIST_IDS.filter((id) => !(level.messageLimit && id === 'shortLine'))].map((id) => {
              const done = id !== null && (progress.twists ?? []).includes(id);
              return (
                <label key={id ?? 'none'} className={twist === id ? 'twist-option is-picked' : 'twist-option'}>
                  <input type="radio" name="twist" checked={twist === id} onChange={() => setTwist(id)} />
                  <span className="twist-text">
                    <span className="twist-name">
                      {id ? <Icon name="twist" size={15} /> : null}
                      {id ? S.twists.list[id].name : S.twists.none}
                      {done ? <span className="twist-done">{S.twists.done}</span> : null}
                    </span>
                    <span className="twist-rule">{id ? S.twists.list[id].rule : S.twists.noneRule}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <footer className="briefing-foot">
        <p className="fine">{S.briefing.privacy}</p>
        <CrypticButton copy={twist ? S.twists.start : S.briefing.start} variant="primary" size="lg" data-autofocus onClick={() => onStart(level, twist)} />
      </footer>
    </article>
  );
}

/** Five pips, filled up to `value`, with the word beside it so the scale is never colour-only. */
function Meter({ value, label }: { value: number; label: string }) {
  return (
    <span className="pip-meter">
      <span className="pips" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={n <= value ? 'pip is-on' : 'pip'} />
        ))}
      </span>
      <span>{t('{label} ({n} of 5)', { label, n: value })}</span>
    </span>
  );
}
