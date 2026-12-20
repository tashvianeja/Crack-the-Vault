'use client';

import { useEffect, useState } from 'react';
import { secrets, trickName } from '@/content/journal';
import { S, t } from '@/content/strings';
import type { PublicLevel, WinResult } from '@/lib/shared/types';
import { audio } from '../audio';
import type { WinOutcome } from '../save/progress';
import { useGame } from '../state';
import { CrypticButton, Dialog, Scramble } from '../ui/bits';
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
  const { reducedMotion, announce, save } = useGame();
  const used = new Set(result.tricks);
  const others = result.tricksOpen.filter((id) => !used.has(id));
  const otherKnown = others.filter((id) => save.journal[id]);
  const otherUnknown = others.length - otherKnown.length;
  const [shownStars, setShownStars] = useState(reducedMotion ? result.stars : 0);
  const [stage, setStage] = useState(reducedMotion ? 3 : 0);
  const [decrypted, setDecrypted] = useState(false);

  useEffect(() => {
    announce(
      [
        S.vault.openedLabel,
        t(S.vault.starsEarned, { n: result.stars }),
        outcome.coinsEarned > 0 ? t(S.vault.coinsEarned, { n: outcome.coinsEarned }) : S.vault.noNewCoins,
        ...outcome.newBadges.map((b) => t(S.vault.badgeEarned, { badge: S.badges[b].name })),
        ...outcome.newSecrets.map((id) => t(S.vault.secretEarned, { name: secrets[id].name })),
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
        if (outcome.coinsEarned > 0) audio.play('coin');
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
              {result.bonusMet ? ` / ${S.vault.bonus}` : ''}
              {result.hintsUsed > 0 ? ` / ${S.vault.hintCapped}` : ''}
            </p>
            <p className={stage >= 1 ? 'vo-coins is-in' : 'vo-coins'}>
              <Icon name="coin" size={18} />
              {outcome.coinsEarned > 0 ? t(S.vault.coinsEarned, { n: outcome.coinsEarned }) : S.vault.noNewCoins}
            </p>
            {outcome.newBadges.length > 0 || outcome.newSecrets.length > 0 || outcome.rankUp ? (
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
                    {t(S.vault.secretEarned, { name: secrets[id].name })}
                  </li>
                ))}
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

        <section className={stage >= 2 ? 'vo-tricks is-in' : 'vo-tricks'} aria-labelledby="vo-tricks-title">
          <h3 id="vo-tricks-title" className="mono-label">
            {S.vault.tricksHeading}
          </h3>
          {result.tricks.length > 0 ? (
            <ul className="trick-tags">
              {result.tricks.map((id) => (
                <li key={id} className={outcome.newTricks.includes(id) ? 'trick-tag is-new' : 'trick-tag'}>
                  <Icon name="journal" size={16} />
                  {trickName(id)}
                  {outcome.newTricks.includes(id) ? <span className="trick-new">{S.vault.newPage}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="fine">{S.vault.tricksNone}</p>
          )}
          {others.length > 0 ? (
            <p className="fine vo-also">
              <span className="mono-label">{S.vault.alsoWorks}</span>{' '}
              {[otherKnown.map(trickName).join(', '), otherUnknown > 0 ? t(S.vault.unfound, { n: otherUnknown }) : '']
                .filter(Boolean)
                .join('. ')}
              .
            </p>
          ) : null}
        </section>

        <section className={stage >= 3 ? 'hydi is-in' : 'hydi'} aria-labelledby="hydi-title">
          <h3 id="hydi-title" className="mono-label">
            {S.vault.howHeading}
          </h3>
          <p className="hydi-cryptic">{result.howYouDidIt.cryptic}</p>
          {decrypted ? (
            <dl className="hydi-plain">
              <div>
                <dt>{S.vault.defense}</dt>
                <dd>
                  <Scramble text={result.howYouDidIt.defense} play reduced={reducedMotion} />
                </dd>
              </div>
              <div>
                <dt>{S.vault.weakness}</dt>
                <dd>
                  <Scramble text={result.howYouDidIt.weakness} play reduced={reducedMotion} />
                </dd>
              </div>
              <div>
                <dt>{S.vault.realWorld}</dt>
                <dd>
                  <Scramble text={result.howYouDidIt.realWorld} play reduced={reducedMotion} />
                </dd>
              </div>
            </dl>
          ) : (
            <CrypticButton
              copy={S.vault.decrypt}
              variant="ghost"
              onClick={() => {
                audio.play('hint');
                setDecrypted(true);
              }}
            />
          )}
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
