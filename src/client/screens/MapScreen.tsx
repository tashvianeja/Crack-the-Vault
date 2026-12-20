'use client';

import { useEffect, useMemo, useState } from 'react';
import { brand } from '@/config/brand';
import { S, t } from '@/content/strings';
import { rankFor } from '@/lib/shared/progression';
import type { PublicLevel, WorldId } from '@/lib/shared/types';
import { audio } from '../audio';
import {
  currentLevel,
  defendUnlocked,
  isLevelUnlocked,
  levelsPerWorld,
  progressOf,
  totalStars,
  WORLD_IDS,
  unlockAfter,
  worldStars,
  worldStatus,
} from '../save/progress';
import { useGame } from '../state';
import { CrypticButton, Stars, VisuallyHidden } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { defendRounds } from '@/content/defend';
import { Briefing } from './Briefing';
import { WorldIntro } from './WorldIntro';

/** Horizontal position of each node along the path, in percent. */
const PATH_X = [50, 72, 80, 62, 38, 20, 28, 52, 74, 50];
const ROW_REM = 8.5;
const BOSS_REM = 12.5;

export function MapScreen({ world }: { world: WorldId }) {
  const { levels, save, hydrated, navigate, updateSave, startTrial } = useGame();
  const newcomer = hydrated && world === 1 && save.wins === 0 && save.trialsDone.length === 0 && !save.trialNudgeDismissed;
  const [briefing, setBriefing] = useState<PublicLevel | null>(null);
  const [introOpen, setIntroOpen] = useState(false);
  const status = worldStatus(save, levels, world);
  const stars = totalStars(save);
  const rank = rankFor(stars);

  // First visit to an open world plays its intercepted briefing.
  useEffect(() => {
    if (hydrated && status.unlocked && !save.seenIntros.includes(world)) setIntroOpen(true);
  }, [hydrated, status.unlocked, save.seenIntros, world]);

  const closeIntro = () => {
    setIntroOpen(false);
    if (!save.seenIntros.includes(world)) updateSave((s) => ({ ...s, seenIntros: [...s.seenIntros, world] }));
  };

  return (
    <section className="map-screen" aria-labelledby="map-heading">
      <header className="map-head">
        <div className="map-title">
          <h1 id="map-heading" tabIndex={-1}>
            {S.map.heading}
          </h1>
          <p className="map-rank">{t(S.map.rank, { rank: rank.name })}</p>
        </div>
        <nav className="world-tabs" aria-label="Clients">
          <ul>
            {WORLD_IDS.map((id) => {
              const ws = worldStatus(save, levels, id);
              const selected = id === world;
              const max = levelsPerWorld(levels, id) * 3;
              return (
                <li key={id}>
                  <button
                    type="button"
                    id={`world-tab-${id}`}
                    className="world-tab"
                    data-world={id}
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => {
                      audio.play('select');
                      navigate({ name: 'map', world: id }, { replace: true });
                    }}
                  >
                    <span className="wt-label">{t(S.map.worldLabel, { n: id })}</span>
                    <span className="wt-name">{brand.worlds[id].client}</span>
                    <span className="wt-meta">
                      {ws.unlocked ? (
                        <>
                          <Icon name="starFilled" size={14} />
                          {worldStars(save, levels, id)}/{max}
                        </>
                      ) : (
                        <>
                          <Icon name="lock" size={14} />
                          {S.map.locked}
                        </>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      <div className="world-panel" data-world={world}>
        <header className="world-head">
          <h2>{brand.worlds[world].client}</h2>
          <p>
            {[
              brand.worlds[world].place !== brand.worlds[world].client ? brand.worlds[world].place : null,
              status.unlocked ? t(S.map.worldStars, { n: worldStars(save, levels, world), max: levelsPerWorld(levels, world) * 3 }) : S.map.locked,
            ]
              .filter(Boolean)
              .join(' / ')}
          </p>
          {status.unlocked ? (
            <CrypticButton copy={S.map.replayIntro} variant="quiet" onClick={() => setIntroOpen(true)} />
          ) : null}
        </header>

        {newcomer ? (
          <aside className="trial-nudge" aria-labelledby="trial-nudge-heading">
            <Icon name="help" size={28} className="trial-nudge-icon" />
            <div className="trial-nudge-body">
              <h3 id="trial-nudge-heading">{S.map.nudgeHeading}</h3>
              <p>{S.map.nudgeBody}</p>
            </div>
            <div className="trial-nudge-actions">
              <CrypticButton
                copy={S.map.nudgeStart}
                variant="primary"
                onClick={() => {
                  audio.play('select');
                  startTrial(1);
                }}
              />
              <CrypticButton copy={S.map.nudgeDismiss} variant="quiet" onClick={() => updateSave((s) => ({ ...s, trialNudgeDismissed: true }))} />
            </div>
          </aside>
        ) : null}

        {status.unlocked ? (
          <LevelPath world={world} onOpen={(level) => setBriefing(level)} />
        ) : (
          <SealedWorld world={world} starsHave={stars} starsNeeded={status.starsNeeded} bossNeeded={status.bossNeeded} />
        )}
      </div>

      <DefendEntry />

      <WorldIntro world={world} open={introOpen} onClose={closeIntro} />
      <Briefing
        level={briefing}
        onClose={() => setBriefing(null)}
        onStart={(level, twist) => {
          setBriefing(null);
          audio.play('select');
          navigate(twist ? { name: 'play', levelId: level.id, twist } : { name: 'play', levelId: level.id });
        }}
      />
    </section>
  );
}

function LevelPath({ world, onOpen }: { world: WorldId; onOpen: (level: PublicLevel) => void }) {
  const { levels, save, announce } = useGame();
  const inWorld = useMemo(() => levels.filter((l) => l.world === world).sort((a, b) => a.number - b.number), [levels, world]);
  const current = currentLevel(save, levels, world);

  const heights = inWorld.map((l) => (l.boss ? BOSS_REM : ROW_REM));
  const total = heights.reduce((a, b) => a + b, 0);
  const centers = heights.map((h, i) => heights.slice(0, i).reduce((a, b) => a + b, 0) + h / 2);

  return (
    <div className="path" style={{ height: `${total}rem` }}>
      <svg className="path-lines" viewBox={`0 0 100 ${total * 10}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {inWorld.slice(0, -1).map((level, i) => {
          const open = progressOf(save, level.id).stars > 0;
          return (
            <line
              key={level.id}
              x1={PATH_X[i] ?? 50}
              y1={(centers[i] ?? 0) * 10}
              x2={PATH_X[i + 1] ?? 50}
              y2={(centers[i + 1] ?? 0) * 10}
              className={open ? 'path-seg is-open' : 'path-seg'}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>
      <ol className="path-nodes">
        {inWorld.map((level, i) => {
          const progress = progressOf(save, level.id);
          const unlocked = isLevelUnlocked(save, levels, level);
          const isCurrent = current?.id === level.id;
          const x = PATH_X[i] ?? 50;
          const statusText = !unlocked
            ? S.map.statusLocked
            : progress.stars > 0
              ? t(S.map.statusStars, { n: progress.stars })
              : S.map.statusNew;
          return (
            <li
              key={level.id}
              className={['path-node', level.boss ? 'is-boss' : '', x > 55 ? 'label-left' : 'label-right'].filter(Boolean).join(' ')}
              style={{ top: `${centers[i]}rem`, left: `${x}%` }}
            >
              <button
                type="button"
                id={`node-${level.id}`}
                className={['node', unlocked ? '' : 'is-locked', isCurrent ? 'is-current' : '', progress.stars > 0 ? 'is-done' : '']
                  .filter(Boolean)
                  .join(' ')}
                aria-disabled={unlocked ? undefined : true}
                // The next vault to play takes focus when the map opens.
                data-autofocus={isCurrent ? true : undefined}
                onClick={() => {
                  if (!unlocked) {
                    audio.play('blocked');
                    announce(S.map.levelLocked);
                    return;
                  }
                  audio.play('select');
                  onOpen(level);
                }}
              >
                {/* The name comes from content, so it carries the title shown beside the node (WCAG 2.5.3). */}
                <VisuallyHidden>{t(S.map.levelButton, { n: level.number, title: level.title, status: statusText })}</VisuallyHidden>
                <span className="node-shape" aria-hidden="true">
                  {unlocked ? <span className="node-num">{String(level.number).padStart(2, '0')}</span> : <Icon name="lock" size={level.boss ? 28 : 20} />}
                </span>
                {unlocked ? (
                  <span aria-hidden="true">
                    <Stars count={progress.stars} size={level.boss ? 16 : 13} className="node-stars" />
                  </span>
                ) : null}
              </button>
              <span className="node-label" aria-hidden="true">
                {level.boss ? <span className="node-boss">{S.map.boss}: {level.guard.designation}</span> : null}
                <span className="node-title">{level.title}</span>
                {isCurrent ? <span className="node-next">{S.map.next}</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function SealedWorld({
  world,
  starsHave,
  starsNeeded,
  bossNeeded,
}: {
  world: WorldId;
  starsHave: number;
  starsNeeded: number;
  bossNeeded: string | null;
}) {
  const needStars = starsHave < starsNeeded;
  const text =
    needStars && bossNeeded
      ? t(S.map.lockedNeeds, { stars: starsNeeded, boss: bossNeeded })
      : needStars
        ? t(S.map.lockedNeedsStars, { stars: starsNeeded })
        : t(S.map.lockedNeedsBoss, { boss: bossNeeded ?? '' });
  return (
    <div className="sealed panel">
      <Icon name="lock" size={40} />
      <p className="sealed-title">[ {S.map.locked.toUpperCase()} ]</p>
      <p>{text}</p>
      <ul className="sealed-reqs">
        <li className={needStars ? '' : 'is-met'}>
          <Icon name={needStars ? 'star' : 'starFilled'} size={16} />
          {t(S.map.reqStars, { have: Math.min(starsHave, starsNeeded), need: starsNeeded })}
        </li>
        {unlockAfter(world) ? (
          <li className={bossNeeded ? '' : 'is-met'}>
            <Icon name="shield" size={16} />
            {bossNeeded ? t(S.map.reqBoss, { boss: bossNeeded }) : t(S.map.reqBossDone, { boss: brand.worlds[unlockAfter(world)!].boss })}
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/** Defend mode: a side door off the map, open once the first boss is beaten. */
function DefendEntry() {
  const { save, navigate } = useGame();
  const open = defendUnlocked(save);
  const stars = defendRounds.reduce((n, r) => n + (save.defend[r.id] ?? 0), 0);
  return (
    <aside className={open ? 'defend-entry' : 'defend-entry is-locked'} aria-labelledby="defend-entry-heading">
      <Icon name={open ? 'shield' : 'lock'} size={28} className="defend-entry-icon" />
      <div className="defend-entry-body">
        <h2 id="defend-entry-heading">{S.defend.entryHeading}</h2>
        <p>{open ? S.defend.entryBody : t(S.defend.entryLocked, { boss: brand.worlds[1].boss })}</p>
      </div>
      {open ? (
        <div className="defend-entry-action">
          <span className="num">{t(S.defend.stars, { n: stars, max: defendRounds.length * 3 })}</span>
          <CrypticButton
            copy={S.defend.open}
            variant="primary"
            onClick={() => {
              audio.play('select');
              navigate({ name: 'defend' });
            }}
          />
        </div>
      ) : null}
    </aside>
  );
}
