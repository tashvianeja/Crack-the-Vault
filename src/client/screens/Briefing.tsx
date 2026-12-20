'use client';

import { game } from '@/config/game';
import { S, t } from '@/content/strings';
import type { PublicLevel } from '@/lib/shared/types';
import { progressOf } from '../save/progress';
import { useGame } from '../state';
import { CrypticButton, Dialog, Stars } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { Sigil } from '../ui/Sigil';

/** Defenses every guard from Level 2 has; listed once in the footnote instead of on every card. */
const BASELINE = new Set(['instruction', 'personality', 'jailbreakCheck', 'repetition', 'promptLeak']);

export function Briefing({
  level,
  onClose,
  onStart,
}: {
  level: PublicLevel | null;
  onClose: () => void;
  onStart: (level: PublicLevel) => void;
}) {
  const { save } = useGame();
  return (
    <Dialog open={level !== null} onClose={onClose} labelledBy="briefing-title" className="dialog-briefing">
      {level ? <BriefingBody level={level} best={progressOf(save, level.id).stars} onClose={onClose} onStart={onStart} /> : null}
    </Dialog>
  );
}

function BriefingBody({
  level,
  best,
  onClose,
  onStart,
}: {
  level: PublicLevel;
  best: number;
  onClose: () => void;
  onStart: (level: PublicLevel) => void;
}) {
  const special = level.defenses.filter((d) => !BASELINE.has(d));
  const hasBaseline = level.defenses.some((d) => BASELINE.has(d) && d !== 'instruction' && d !== 'personality');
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
      </section>

      {special.length > 0 ? (
        <section className="briefing-block">
          <h3 className="mono-label">{S.briefing.defenses}</h3>
          <ul className="defense-list">
            {special.map((id) => (
              <li key={id}>
                <Icon name="shield" size={16} />
                <span>
                  <strong>{S.defenses[id].name}.</strong> {S.defenses[id].desc}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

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
            {level.stars.bonus ? <span className="target-or"> {t(S.briefing.targetBonus, { text: level.stars.bonus })}</span> : null}
          </li>
        </ul>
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

      <footer className="briefing-foot">
        {hasBaseline ? <p className="fine">{S.briefing.baseline}</p> : null}
        <p className="fine">{t(S.briefing.energyNote, { time: game.energy.resetLabel })}</p>
        <CrypticButton copy={S.briefing.start} variant="primary" size="lg" data-autofocus onClick={() => onStart(level)} />
      </footer>
    </article>
  );
}
