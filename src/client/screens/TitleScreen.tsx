'use client';

import { useEffect, useState } from 'react';
import { brand } from '@/config/brand';
import { S } from '@/content/strings';
import { audio } from '../audio';
import { useGame } from '../state';
import { CrypticButton } from '../ui/bits';
import { VaultDoor } from '../ui/VaultDoor';

export function TitleScreen() {
  const { save, navigate, reducedMotion, openHelp } = useGame();
  const [line, setLine] = useState(0);
  const returning = save.wins > 0 || Object.keys(save.levels).length > 0;

  useEffect(() => {
    if (reducedMotion) return;
    const id = window.setInterval(() => setLine((n) => (n + 1) % S.title.loadingLines.length), 2600);
    return () => window.clearInterval(id);
  }, [reducedMotion]);

  const go = (route: Parameters<typeof navigate>[0]) => {
    audio.unlock();
    audio.play('select');
    navigate(route);
  };

  return (
    <section className="title-screen" aria-labelledby="title-heading">
      <div className="title-stage">
        <VaultDoor ambient className="title-door" />
        <h1 id="title-heading" className="title-name">
          {brand.gameName}
        </h1>
      </div>
      <p className="title-lede">{S.title.lede}</p>
      <CrypticButton
        copy={returning ? S.title.resume : S.title.start}
        variant="primary"
        size="lg"
        data-autofocus
        onClick={() => go({ name: 'map' })}
      />
      <p className="title-line" aria-hidden="true">
        <span key={line} className="title-line-text">
          {S.title.loadingLines[line]}
        </span>
      </p>
      <nav className="title-links" aria-label={S.nav.label}>
        <a
          href="#/help"
          aria-label={S.title.howToPlay.label}
          onClick={(event) => {
            event.preventDefault();
            audio.unlock();
            audio.play('select');
            openHelp();
          }}
        >
          {S.title.howToPlay.text}
        </a>
        <a
          href="#/about"
          onClick={(event) => {
            event.preventDefault();
            go({ name: 'about' });
          }}
        >
          {S.nav.about.label}
        </a>
        <a
          href="#/settings"
          onClick={(event) => {
            event.preventDefault();
            go({ name: 'settings' });
          }}
        >
          {S.nav.settings.label}
        </a>
      </nav>
      <p className="title-note">{S.title.tapForSound}</p>
    </section>
  );
}
