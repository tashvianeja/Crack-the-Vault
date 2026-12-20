'use client';

import { families, journal } from '@/content/journal';
import { S, t } from '@/content/strings';
import type { PublicLevel } from '@/lib/shared/types';
import type { SaveData } from '../save/store';
import { useGame } from '../state';
import { CrypticButton } from '../ui/bits';
import { Icon } from '../ui/Icon';

/** Where a page was first found, in words: "Level 7: Rhyme Time" or "Practice 2: Word Games". */
function placeName(id: string, levels: PublicLevel[], trials: PublicLevel[]): string {
  const trial = trials.find((l) => l.id === id);
  if (trial) return `${t(S.trial.label, { n: trial.number })}: ${trial.title}`;
  const level = levels.find((l) => l.id === id);
  return level ? t(S.briefing.title, { n: level.number, title: level.title }) : S.journal.unknown;
}

/** A row of cells, one per page, filled for the pages found. */
export function JournalMeter({ save, className }: { save: SaveData; className?: string }) {
  const found = journal.filter((page) => save.journal[page.id]).length;
  return (
    <span className={className ? `jr-meter ${className}` : 'jr-meter'} role="img" aria-label={t(S.journal.pages, { n: found, max: journal.length })}>
      {journal.map((page) => (
        <span key={page.id} className={save.journal[page.id] ? 'jr-cell is-found' : 'jr-cell'} />
      ))}
    </span>
  );
}

export function JournalScreen() {
  const { save, levels, trials, back } = useGame();
  const found = journal.filter((page) => save.journal[page.id]).length;

  return (
    <section className="page journal" aria-labelledby="journal-heading">
      <div className="page-back">
        <CrypticButton copy={S.common.back} variant="quiet" onClick={() => back({ name: 'dossier' })} />
      </div>
      <h1 id="journal-heading" tabIndex={-1}>
        {S.journal.heading}
      </h1>
      <p className="lede">{S.journal.lede}</p>
      <div className="jr-progress">
        <JournalMeter save={save} />
        <span className="jr-progress-text num">{t(S.journal.pages, { n: found, max: journal.length })}</span>
      </div>

      {families.map((family) => {
        const pages = journal.filter((page) => page.family === family.id);
        const have = pages.filter((page) => save.journal[page.id]).length;
        const done = have === pages.length;
        return (
          <section key={family.id} className={done ? 'jr-family is-done' : 'jr-family'} aria-labelledby={`jr-${family.id}`}>
            <header className="jr-family-head">
              <h2 id={`jr-${family.id}`}>{family.name}</h2>
              <span className="jr-count num">{t(S.journal.familyCount, { n: have, max: pages.length })}</span>
              {done ? (
                <span className="jr-seal">
                  <Icon name="check" size={16} />
                  {S.journal.familyDone}
                </span>
              ) : null}
            </header>
            <p className="jr-blurb">{family.blurb}</p>
            <ol className="jr-pages">
              {pages.map((page) => {
                const entry = save.journal[page.id];
                if (!entry) {
                  return (
                    <li key={page.id} className="jr-page is-redacted">
                      <p className="jr-name">
                        {/* The bar is as long as the name: a small clue of its own. */}
                        <span className="jr-bar" style={{ width: `${page.name.length}ch` }} aria-hidden="true" />
                        <span className="sr-only">{S.journal.unknown}.</span>
                      </p>
                      <p className="jr-clue">
                        <span className="mono-label">{S.journal.redacted}</span> {page.clue}
                      </p>
                    </li>
                  );
                }
                const first = entry.first.startsWith('trial-') ? S.journal.firstPractice : t(S.journal.first, { level: placeName(entry.first, levels, trials) });
                return (
                  <li key={page.id} className="jr-page is-found">
                    <h3 className="jr-name">{page.name}</h3>
                    <p className="jr-how">{page.how}</p>
                    <p className="jr-wild">
                      <span className="mono-label">{S.journal.wild}</span> {page.wild}
                    </p>
                    <p className="jr-meta">
                      <span>{first}</span>
                      <span>{t(S.journal.uses, { n: entry.uses })}</span>
                      {entry.best !== null ? <span>{t(S.journal.best, { n: entry.best })}</span> : null}
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </section>
  );
}
