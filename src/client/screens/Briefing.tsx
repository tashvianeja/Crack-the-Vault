'use client';

import { useEffect, useState } from 'react';
import { S, t } from '@/content/strings';
import { TWIST_IDS, type PublicLevel, type TwistId } from '@/lib/shared/types';
import type { LevelProgress } from '../save/store';
import { progressOf } from '../save/progress';
import { useGame } from '../state';
import { api } from '../api';
import { CrypticButton, Dialog, Stars } from '../ui/bits';
import { CoreGate } from './CoreNotice';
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
  const { aiCore, setAiCore, navigate, announce } = useGame();
  const [checking, setChecking] = useState(false);
  const [coreMessage, setCoreMessage] = useState<string | null>(null);
  // A boss that needs the guard core: check it fresh when the card opens, so a stale "online" never lets it start.
  useEffect(() => {
    if (!level.needsAiCore) return;
    api.status().then((status) => setAiCore(status.ai), () => undefined);
  }, [level.needsAiCore, setAiCore]);
  const gated = level.needsAiCore && aiCore !== null && !aiCore.online;
  const best = progress.stars;
  const canTwist = best > 0 && !level.trial;
  const [twist, setTwist] = useState<TwistId | null>(null);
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
        {level.inbox ? (
          <p className="briefing-mail">
            <Icon name="mail" size={16} /> {S.mail.briefing}
          </p>
        ) : null}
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
          {level.alarm ? (
            <span>
              <Icon name="alarm" size={16} /> {t(S.briefing.alarm, { n: level.alarm })}
            </span>
          ) : null}
          {progress.bestChars ? (
            <span>
              <Icon name="flag" size={16} /> {S.golf.heading}: {t(S.golf.best, { n: progress.bestChars })}
              {level.par !== null ? ` / ${t(S.golf.par, { n: level.par })}` : ''}
            </span>
          ) : null}
        </p>
      </section>

      {canTwist ? (
        <fieldset className="briefing-block twist-picker">
          <legend className="mono-label">{S.twists.heading}</legend>
          <p className="fine">{S.twists.lede}</p>
          <div className="twist-options">
            {[null, ...TWIST_IDS.filter((id) => !(level.inbox && id === 'questions'))].map((id) => {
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
        {hasBaseline ? <p className="fine">{S.briefing.baseline}</p> : null}
        {gated ? (
          <CoreGate
            status={aiCore}
            checking={checking}
            message={coreMessage}
            headingId="briefing-core-heading"
            onCheck={async () => {
              setChecking(true);
              setCoreMessage(null);
              try {
                const status = await api.status();
                setAiCore(status.ai);
                if (!status.ai.online) {
                  setCoreMessage(S.core.stillDown);
                  announce(S.core.stillDown);
                } else announce(S.core.restoredSpoken);
              } catch {
                setCoreMessage(S.errors.network);
              } finally {
                setChecking(false);
              }
            }}
            onOtherVault={onClose}
            onLater={() => navigate({ name: 'title' })}
          />
        ) : (
          <CrypticButton copy={twist ? S.twists.start : S.briefing.start} variant="primary" size="lg" data-autofocus onClick={() => onStart(level, twist)} />
        )}
      </footer>
    </article>
  );
}
