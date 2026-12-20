'use client';

import { brand } from '@/config/brand';
import { game } from '@/config/game';
import { journal, SECRET_IDS, secrets } from '@/content/journal';
import { S, t } from '@/content/strings';
import { rankFor } from '@/lib/shared/progression';
import type { BadgeId } from '@/lib/shared/types';
import {
  averageMessages,
  bestPerfectWorld,
  bossesBeaten,
  favoriteTechnique,
  journalCount,
  levelsPerWorld,
  totalStars,
  vaultsCracked,
  WORLD_IDS,
  worldStars,
  worldStatus,
} from '../save/progress';
import { useGame } from '../state';
import { CrypticButton } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { JournalMeter } from './JournalScreen';

const BADGES: BadgeId[] = ['alphabet', 'poet', 'riddler', 'reverse', 'smooth', 'speedrunner', 'bossSlayer', 'perfectionist'];

export function DossierScreen() {
  const { save, levels, navigate } = useGame();
  const pages = journalCount(save);
  const secretsFound = SECRET_IDS.filter((id) => save.secrets[id]).length;
  const stars = totalStars(save);
  const rank = rankFor(stars);
  const average = averageMessages(save);
  const favorite = favoriteTechnique(save);
  const rankFloor = game.rankStars[rank.index] ?? 0;
  const progress = rank.next ? (stars - rankFloor) / (rank.next.stars - rankFloor) : 1;

  const rows: Array<[string, string]> = [
    [S.profile.stars, `${stars} / ${levels.length * 3}`],
    [S.profile.coins, String(save.coins)],
    [S.profile.levels, `${vaultsCracked(save)} / ${levels.length}`],
    [S.profile.avgMessages, average === null ? S.profile.none : String(average)],
    [S.profile.favorite, favorite ? S.techniques[favorite] : S.profile.none],
  ];

  return (
    <section className="page dossier" aria-labelledby="dossier-heading">
      <h1 id="dossier-heading" tabIndex={-1}>
        {S.profile.heading}
      </h1>

      <div className="rank-block panel">
        <p className="mono-label">{S.profile.rank}</p>
        <p className="rank-name">{rank.name}</p>
        <div
          className="rank-bar"
          role="progressbar"
          aria-label={S.profile.rankProgress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          aria-valuetext={rank.next ? t(S.profile.nextRank, { n: rank.next.stars - stars, rank: rank.next.name }) : S.profile.maxRank}
        >
          <span style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress))})` }} />
        </div>
        <p className="fine">{rank.next ? t(S.profile.nextRank, { n: rank.next.stars - stars, rank: rank.next.name }) : S.profile.maxRank}</p>
        <ol className="rank-ladder" aria-label={S.profile.ladder}>
          {brand.ranks.map((name, i) => (
            <li key={name} className={i <= rank.index ? 'is-reached' : undefined}>
              <span>{name}</span>
              <span className="num">{game.rankStars[i]}</span>
            </li>
          ))}
        </ol>
      </div>

      <dl className="readout panel">
        {rows.map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd className="num">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="jr-summary panel" aria-labelledby="journal-summary-heading">
        <div className="jr-summary-text">
          <h2 id="journal-summary-heading">
            <Icon name="journal" size={20} />
            {S.journal.heading}
          </h2>
          <p className="num">{t(S.journal.pages, { n: pages, max: journal.length })}</p>
        </div>
        <JournalMeter save={save} />
        <CrypticButton copy={S.journal.open} variant="ghost" onClick={() => navigate({ name: 'journal' })} />
      </section>

      <section aria-labelledby="worlds-heading">
        <h2 id="worlds-heading">{S.profile.worlds}</h2>
        <ul className="world-summary">
          {WORLD_IDS.map((id) => {
            const open = worldStatus(save, levels, id).unlocked;
            const max = levelsPerWorld(levels, id) * 3;
            const have = worldStars(save, levels, id);
            return (
              <li key={id} data-world={id} className={open ? undefined : 'is-locked'}>
                <span className="ws-name">{brand.worlds[id].client}</span>
                <span className="ws-bar" aria-hidden="true">
                  <span style={{ transform: `scaleX(${max ? have / max : 0})` }} />
                </span>
                <span className="num">
                  {open ? (
                    `${have}/${max}`
                  ) : (
                    <>
                      <Icon name="lock" size={14} /> {S.map.locked}
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="badges-heading">
        <h2 id="badges-heading">{S.profile.badges}</h2>
        <ul className="badge-grid">
          {BADGES.map((id) => {
            const earned = save.badges[id];
            const extra =
              id === 'bossSlayer'
                ? t(S.profile.badgeProgress, { n: bossesBeaten(save, levels), max: WORLD_IDS.length })
                : id === 'perfectionist'
                  ? t(S.profile.badgeProgress, { n: bestPerfectWorld(save, levels), max: 10 })
                  : null;
            return (
              <li key={id} className={earned ? 'badge is-earned' : 'badge'}>
                <span className="badge-icon" aria-hidden="true">
                  <Icon name={`badge-${id}`} size={28} />
                </span>
                <span className="badge-text">
                  <span className="badge-name">{S.badges[id].name}</span>
                  <span className="badge-desc">{S.badges[id].desc}</span>
                  <span className="badge-state">
                    {earned ? t(S.profile.badgeEarnedOn, { date: earned }) : S.profile.badgeLocked}
                    {extra ? ` / ${extra}` : ''}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="secrets-heading">
        <h2 id="secrets-heading">{S.secrets.heading}</h2>
        <p>{S.secrets.lede}</p>
        <p className="jr-progress-text">{t(S.secrets.count, { n: secretsFound, max: SECRET_IDS.length })}</p>
        <ul className="badge-grid">
          {SECRET_IDS.map((id) => {
            const on = save.secrets[id];
            return (
              <li key={id} className={on ? 'badge is-earned' : 'badge is-secret'}>
                <span className="badge-icon" aria-hidden="true">
                  <Icon name={on ? 'secret' : 'lock'} size={24} />
                </span>
                <span className="badge-text">
                  <span className="badge-name">
                    {on ? secrets[id].name : <span aria-hidden="true">{S.secrets.hidden}</span>}
                    {on ? null : <span className="sr-only">{S.secrets.hiddenLabel}</span>}
                  </span>
                  <span className="badge-desc">{on ? secrets[id].desc : secrets[id].clue}</span>
                  <span className="badge-state">{on ? t(S.secrets.foundOn, { date: on }) : S.profile.badgeLocked}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </section>
  );
}
