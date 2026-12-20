'use client';

import { useEffect, useState } from 'react';
import { brand } from '@/config/brand';
import { S, t } from '@/content/strings';
import type { AboutStats } from '@/lib/shared/types';
import { api } from '../api';
import { useGame } from '../state';
import { Icon } from '../ui/Icon';

const number = new Intl.NumberFormat('en');

export function AboutScreen() {
  const { online, levels } = useGame();
  const [stats, setStats] = useState<AboutStats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!online) return;
    let cancelled = false;
    api
      .stats()
      .then((s) => !cancelled && setStats(s))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [online]);

  return (
    <article className="page about" aria-labelledby="about-heading">
      <h1 id="about-heading" tabIndex={-1}>
        {S.about.heading}
      </h1>
      <p className="lede">{t(S.about.lede)}</p>

      <section aria-labelledby="about-how">
        <h2 id="about-how">{S.about.howHeading}</h2>
        {S.about.how.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <ul className="defense-index">
          {(['outputFilterExact', 'outputFilterFuzzy', 'inputKeywordBlock', 'topicLock', 'messageLimit', 'decoys', 'inputJudge', 'outputJudge', 'passwordRotation'] as const).map(
            (id) => (
              <li key={id}>
                <strong>{S.defenses[id].name}</strong>
                <span>{S.defenses[id].desc}</span>
              </li>
            ),
          )}
        </ul>
      </section>

      <section aria-labelledby="about-stats">
        <h2 id="about-stats">{S.about.statsHeading}</h2>
        {stats && stats.available ? (
          <>
            <dl className="readout panel">
              <div>
                <dt>{S.about.vaults}</dt>
                <dd className="num">{number.format(stats.vaultsCracked)}</dd>
              </div>
              <div>
                <dt>{S.about.players}</dt>
                <dd className="num">{number.format(stats.players)}</dd>
              </div>
              <div>
                <dt>{S.about.attempts}</dt>
                <dd className="num">{number.format(stats.attempts)}</dd>
              </div>
              <div>
                <dt>{S.about.blocked}</dt>
                <dd className="num">{number.format(stats.blocked)}</dd>
              </div>
            </dl>
            <ul className="about-facts">
              {stats.finalBossBeatenPct !== null ? (
                <li>
                  {stats.finalBossBeatenPct}% {t(S.about.bossPct)}
                </li>
              ) : null}
              {stats.hardestLevel ? (
                <li>{t(S.about.hardest, { title: stats.hardestLevel.title, pct: `${Math.round(stats.hardestLevel.winRate * 100)}%` })}</li>
              ) : null}
              {stats.favoriteTechnique ? <li>{t(S.about.favorite, { technique: S.techniques[stats.favoriteTechnique] })}</li> : null}
            </ul>
          </>
        ) : (
          <p className="fine">{stats || failed || !online ? S.about.statsUnavailable : S.common.loading}</p>
        )}
      </section>

      <section aria-labelledby="about-stack">
        <h2 id="about-stack">{S.about.stackHeading}</h2>
        <ul className="plain-list">
          {S.about.stack.map((item) => (
            <li key={item}>{item}</li>
          ))}
          <li>{t(S.about.levelCount, { n: levels.length })}</li>
        </ul>
      </section>

      <section aria-labelledby="about-credits">
        <h2 id="about-credits">{S.about.creditsHeading}</h2>
        <p className="credit-name">{brand.author.name}</p>
        <ul className="credit-links">
          <li>
            <a href={brand.author.github} target="_blank" rel="noopener noreferrer">
              {S.about.github}
              <Icon name="external" size={16} />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
          <li>
            <a href={brand.author.linkedin} target="_blank" rel="noopener noreferrer">
              {S.about.linkedin}
              <Icon name="external" size={16} />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
          <li>
            <a href={brand.author.repo} target="_blank" rel="noopener noreferrer">
              {S.about.source}
              <Icon name="external" size={16} />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        </ul>
        <p className="fine">{S.about.fonts}</p>
      </section>
    </article>
  );
}
