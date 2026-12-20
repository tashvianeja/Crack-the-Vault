'use client';

import { Fragment } from 'react';
import { brand } from '@/config/brand';
import { S, t } from '@/content/strings';
import type { WorldId } from '@/lib/shared/types';
import { CrypticButton, Dialog } from '../ui/bits';

/** Splits a line on ██ runs so redactions read as "redacted" to screen readers. */
export function Redacted({ text }: { text: string }) {
  const parts = text.split(/(█+)/);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('█') ? (
          <span key={i} className="redacted" role="img" aria-label="redacted">
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

const STAMPS: Record<WorldId, string> = { 1: '09:41:07', 2: '23:58:12', 3: '02:13:44', 4: '04:00:00', 5: '00:00:01', 6: '07:30:00' };

export function WorldIntro({ world, open, onClose }: { world: WorldId; open: boolean; onClose: () => void }) {
  const lines = S.worldIntros[world] ?? [];
  return (
    <Dialog open={open} onClose={onClose} labelledBy={`intro-title-${world}`} className="dialog-intro">
      <article className="intro" data-world={world}>
        <header className="intro-head">
          <p className="mono-label">
            {S.map.introHeading} / {STAMPS[world]} IST
          </p>
          <h2 id={`intro-title-${world}`}>{brand.worlds[world].client}</h2>
        </header>
        <div className="intro-body">
          {lines.map((line, i) => (
            <p key={i} className={i === 1 ? 'intro-quote' : undefined}>
              <Redacted text={t(line, { client: brand.worlds[world].client })} />
            </p>
          ))}
        </div>
        <CrypticButton copy={S.map.introClose} variant="primary" data-autofocus onClick={onClose} />
      </article>
    </Dialog>
  );
}
