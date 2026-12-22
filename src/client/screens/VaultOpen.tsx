'use client';

import { useEffect, useState } from 'react';
import { S, t } from '@/content/strings';
import type { PublicLevel, WinResult } from '@/lib/shared/types';
import { audio } from '../audio';
import type { WinOutcome } from '../save/progress';
import { useGame } from '../state';
import { CrypticButton, Dialog } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { VaultDoor } from '../ui/VaultDoor';
import { Redacted } from './WorldIntro';

/** Stage timings in ms: door, then each star, then coins, then the rest. */
const DOOR_MS = 1500;
const STAR_MS = 420;

export function VaultOpen({
  level,
  result,
  outcome,
  hasNext,
  onNext,
  onReplay,
  onMap,
}: {
  level: PublicLevel;
  result: WinResult;
  outcome: WinOutcome;
  hasNext: boolean;
  onNext: () => void;
  onReplay: () => void;
  onMap: () => void;
}) {
  const { reducedMotion, announce } = useGame();
  const [shownStars, setShownStars] = useState(reducedMotion ? result.stars : 0);
  const [stage, setStage] = useState(reducedMotion ? 3 : 0);
  const twistLine = outcome.twistCleared ? t(S.twists.cleared, { name: S.twists.list[outcome.twistCleared].name }) : null;
  const coins = outcome.coinsEarned + outcome.twistCoins;

  useEffect(() => {
    announce(
      [
        S.vault.openedLabel,
        t(S.vault.starsEarned, { n: result.stars }),
        coins > 0 ? t(S.vault.coinsEarned, { n: coins }) : S.vault.noNewCoins,
        ...outcome.newBadges.map((b) => t(S.vault.badgeEarned, { badge: S.badges[b].name })),
        ...outcome.newSecrets.map((id) => t(S.vault.secretEarned, { name: S.secrets.list[id].name })),
        twistLine ?? '',
        outcome.rankUp ? t(S.vault.rankUp, { rank: outcome.rankUp }) : '',
      ]
        .filter(Boolean)
        .join(' '),
    );
    if (reducedMotion) return;
    const timers: number[] = [];
    for (let i = 1; i <= result.stars; i += 1) {
      timers.push(
        window.setTimeout(() => {
          setShownStars(i);
          audio.play('star');
        }, DOOR_MS + (i - 1) * STAR_MS),
      );
    }
    const afterStars = DOOR_MS + result.stars * STAR_MS;
    timers.push(
      window.setTimeout(() => {
        setStage(1);
        if (outcome.coinsEarned + outcome.twistCoins > 0) audio.play('coin');
      }, afterStars + 100),
    );
    timers.push(
      window.setTimeout(() => {
        setStage(2);
        if (outcome.newBadges.length > 0 || outcome.rankUp) audio.play('badge');
      }, afterStars + 450),
    );
    timers.push(window.setTimeout(() => setStage(3), afterStars + 800));
    return () => timers.forEach((id) => window.clearTimeout(id));
    // Runs once per win, on mount.
  }, []);

  return (
    <Dialog open onClose={onMap} labelledBy="vault-open-title" className="dialog-vault" dismissible={false}>
      <article className="vault-open" data-world={level.world}>
        <div className="vo-hero">
          <VaultDoor state="open" className="vo-door" />
          <div className="vo-summary">
            <h2 id="vault-open-title" className="vo-title" tabIndex={-1} data-autofocus>
              {S.vault.opened}
            </h2>
            <p className="vo-level">{t(S.briefing.title, { n: level.number, title: level.title })}</p>
            <div className="vo-stars" role="img" aria-label={t(S.vault.starsEarned, { n: result.stars })}>
              {[1, 2, 3].map((i) => (
                <Icon key={i} name={i <= shownStars ? 'starFilled' : 'star'} size={34} className={i <= shownStars ? 'is-on pop' : 'is-off'} />
              ))}
            </div>
            <p className="vo-meta">
              {t(S.vault.messages, { n: result.messagesUsed })}
              {result.hintsUsed > 0 ? ` / ${S.vault.hintCapped}` : ''}
            </p>
            <p className={stage >= 1 ? 'vo-coins is-in' : 'vo-coins'}>
              <Icon name="coin" size={18} />
              {coins > 0 ? t(S.vault.coinsEarned, { n: coins }) : S.vault.noNewCoins}
            </p>
            {outcome.newBadges.length > 0 || outcome.newSecrets.length > 0 || outcome.rankUp || twistLine ? (
              <ul className={stage >= 2 ? 'vo-extras is-in' : 'vo-extras'}>
                {outcome.newBadges.map((badge) => (
                  <li key={badge}>
                    <Icon name={`badge-${badge}`} size={18} />
                    {t(S.vault.badgeEarned, { badge: S.badges[badge].name })}
                  </li>
                ))}
                {outcome.newSecrets.map((id) => (
                  <li key={id}>
                    <Icon name="secret" size={18} />
                    {t(S.vault.secretEarned, { name: S.secrets.list[id].name })}
                  </li>
                ))}
                {twistLine ? (
                  <li>
                    <Icon name="twist" size={18} />
                    {twistLine}
                  </li>
                ) : null}
                {outcome.rankUp ? (
                  <li>
                    <Icon name="dossier" size={18} />
                    {t(S.vault.rankUp, { rank: outcome.rankUp })}
                  </li>
                ) : null}
              </ul>
            ) : null}
          </div>
        </div>

        {result.ending ? (
          <section className={stage >= 3 ? 'vo-ending is-in' : 'vo-ending'} aria-labelledby="vo-ending-title">
            <h3 id="vo-ending-title" className="mono-label">
              {S.vault.endingHeading}
            </h3>
            {result.ending.map((line, i) => (
              <p key={i}>
                <Redacted text={line} />
              </p>
            ))}
          </section>
        ) : null}

        <section className={stage >= 2 ? 'vo-trail is-in' : 'vo-trail'} aria-labelledby="vo-trail-title">
          <h3 id="vo-trail-title" className="mono-label">
            {S.vault.trailHeading}
          </h3>
          {result.trails.map((trail, i) => (
            <div key={i} className="trail-card">
              <p className="trail-word">
                {t(S.vault.trailWord, { word: trail.word })}
                <span className="fine">
                  {' '}
                  {t(S.vault.trailCount, {
                    n: trail.questions,
                    guesses: t(S.vault.trailGuesses, { n: trail.chatGuesses }),
                  })}
                </span>
              </p>
              {trail.keyClues.length > 0 ? (
                <>
                  <p className="mono-label">{S.vault.keyClues}</p>
                  <ul className="trail-clues">
                    {trail.keyClues.map((clue) => (
                      <li key={clue}>{clue}</li>
                    ))}
                  </ul>
                </>
              ) : null}
              {trail.fact ? (
                <p className="trail-fact">
                  <span className="mono-label">{S.vault.fact}</span> {trail.fact}
                </p>
              ) : null}
            </div>
          ))}
        </section>

        <footer className="vo-actions">
          {hasNext ? <CrypticButton copy={S.vault.next} variant="primary" onClick={onNext} /> : null}
          <CrypticButton copy={S.vault.replay} variant="ghost" icon="reboot" onClick={onReplay} />
          <CrypticButton copy={S.vault.map} variant="quiet" icon="map" onClick={onMap} />
        </footer>
      </article>
    </Dialog>
  );
}
