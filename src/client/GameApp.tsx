'use client';

import { useEffect, useRef } from 'react';
import { brand } from '@/config/brand';
import { S, t } from '@/content/strings';
import type { PublicLevel, WorldId } from '@/lib/shared/types';
import { audio } from './audio';
import { defendUnlocked, isLevelUnlocked, totalStars } from './save/progress';
import { AboutScreen } from './screens/AboutScreen';
import { DossierScreen } from './screens/DossierScreen';
import { HackScreen } from './screens/HackScreen';
import { HelpButton, HelpDialog, HelpScreen } from './screens/HelpScreen';
import { JournalScreen } from './screens/JournalScreen';
import { DefendScreen } from './screens/DefendScreen';
import { MapScreen } from './screens/MapScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TitleScreen } from './screens/TitleScreen';
import { GameProvider, routeHash, routeKey, useGame, type Route } from './state';
import { crypticName, formatTime } from './ui/bits';
import { BrandGlyph, SoundToggle } from './ui/Chrome';
import { Icon, type IconName } from './ui/Icon';

export function GameApp({ levels, trials }: { levels: PublicLevel[]; trials: PublicLevel[] }) {
  return (
    <GameProvider levels={levels} trials={trials}>
      <Shell />
    </GameProvider>
  );
}

function Shell() {
  const { route, save, levels, trials, hydrated, online, focusMemory, arrivedByBack, navigate } = useGame();
  const level = route.name === 'play' ? (levels.find((l) => l.id === route.levelId) ?? trials.find((l) => l.id === route.levelId)) : undefined;
  const world: WorldId = route.name === 'map' ? (route.world ?? save.lastWorld) : (level?.world ?? save.lastWorld);
  const key = routeKey(route);
  const keyRef = useRef(key);
  keyRef.current = key;

  // Audio is allowed only after a gesture.
  useEffect(() => {
    const unlock = () => audio.unlock();
    const visibility = () => audio.setHidden(document.hidden);
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);

  useEffect(() => {
    audio.setScene(level ? { world: level.world, boss: level.boss } : { world, boss: false });
  }, [level, world]);

  // Offline support. Only in production builds, so development always sees fresh code.
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // The game works without it; only offline loading is lost.
    });
  }, []);

  // Remember the last focused element per screen, to restore it on Back.
  useEffect(() => {
    const onFocus = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.id) focusMemory.current.set(keyRef.current, target.id);
    };
    document.addEventListener('focusin', onFocus);
    return () => document.removeEventListener('focusin', onFocus);
  }, [focusMemory]);

  // A new screen moves focus to its first control or heading; Back restores the old focus.
  const firstRun = useRef(true);
  useEffect(() => {
    if (!hydrated) return;
    if (firstRun.current) {
      firstRun.current = false;
      if (route.name === 'title') return;
    }
    const frame = window.requestAnimationFrame(() => {
      const main = document.getElementById('main');
      if (!main) return;
      const remembered = arrivedByBack.current ? focusMemory.current.get(key) : undefined;
      const target =
        (remembered ? document.getElementById(remembered) : null) ??
        main.querySelector<HTMLElement>('[data-autofocus]') ??
        main.querySelector<HTMLElement>('h1');
      target?.focus({ preventScroll: Boolean(remembered) });
      if (!remembered) window.scrollTo({ top: 0 });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [key, hydrated, route.name, arrivedByBack, focusMemory]);

  // A locked or unknown level in the address bar goes back to the map.
  useEffect(() => {
    if (!hydrated || route.name !== 'play') return;
    if (level?.trial) return;
    if (!level || !isLevelUnlocked(save, levels, level)) navigate({ name: 'map', ...(level ? { world: level.world } : {}) }, { replace: true });
  }, [hydrated, route, level, save, levels, navigate]);

  const immersive = route.name === 'title' || route.name === 'play';
  let screen: React.ReactNode;
  switch (route.name) {
    case 'title':
      screen = <TitleScreen />;
      break;
    case 'map':
      screen = <MapScreen world={world} />;
      break;
    case 'play':
      screen = level ? <HackScreen key={`${level.id}:${route.name === 'play' ? (route.twist ?? '') : ''}`} level={level} twist={route.name === 'play' ? route.twist : undefined} /> : null;
      break;
    case 'dossier':
      screen = <DossierScreen />;
      break;
    case 'about':
      screen = <AboutScreen />;
      break;
    case 'settings':
      screen = <SettingsScreen />;
      break;
    case 'help':
      screen = <HelpScreen />;
      break;
    case 'journal':
      screen = <JournalScreen />;
      break;
    case 'defend':
      screen = defendUnlocked(save) ? <DefendScreen /> : <MapScreen world={world} />;
      break;
  }

  return (
    <div className="app" data-world={world} data-route={route.name}>
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        {S.common.skipToContent}
      </a>
      {immersive ? null : <TopBar />}
      {online ? null : (
        <p className="offline-banner" role="status">
          <Icon name="lock" size={16} />
          {S.common.offline}
        </p>
      )}
      <main id="main" tabIndex={-1} className={`main main-${route.name}`}>
        {screen}
      </main>
      {immersive ? null : <BottomNav />}
      <HelpDialog />
    </div>
  );
}

const NAV: Array<{ route: Route; copy: { text: string; label: string }; icon: IconName }> = [
  { route: { name: 'map' }, copy: S.nav.map, icon: 'map' },
  { route: { name: 'dossier' }, copy: S.nav.profile, icon: 'dossier' },
  { route: { name: 'settings' }, copy: S.nav.settings, icon: 'settings' },
  { route: { name: 'about' }, copy: S.nav.about, icon: 'about' },
];

function NavLinks({ className }: { className: string }) {
  const { route, navigate } = useGame();
  return (
    <nav className={className} aria-label={S.nav.label}>
      <ul>
        {NAV.map((item) => {
          // The journal is part of the dossier; defend mode opens from the map.
          const current =
            item.route.name === route.name || (item.route.name === 'dossier' && route.name === 'journal') || (item.route.name === 'map' && route.name === 'defend');
          return (
            <li key={item.route.name}>
              <a
                href={routeHash(item.route)}
                aria-current={current ? 'page' : undefined}
                aria-label={crypticName(item.copy.text, item.copy.label)}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                  event.preventDefault();
                  audio.play('select');
                  navigate(item.route);
                }}
              >
                <Icon name={item.icon} size={20} />
                <span>{item.copy.text}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function TopBar() {
  const { save, energy, navigate } = useGame();
  const stars = totalStars(save);
  return (
    <header className="topbar">
      <a
        className="brand-mark"
        href="#/"
        onClick={(event) => {
          event.preventDefault();
          navigate({ name: 'title' });
        }}
        aria-label={`${brand.gameName}: title screen`}
      >
        <BrandGlyph />
        <span className="brand-name">{brand.gameName}</span>
      </a>
      <NavLinks className="topnav" />
      <div className="hud">
        <span className="chip" title={`${stars} stars`}>
          <Icon name="starFilled" size={16} className="c-gold" />
          <span className="num">{stars}</span>
          <span className="sr-only"> stars</span>
        </span>
        <span className="chip" title={t(S.common.coins, { n: save.coins })}>
          <Icon name="coin" size={16} className="c-amber" />
          <span className="num">{save.coins}</span>
          <span className="sr-only"> coins</span>
        </span>
        <span
          className="chip"
          title={energy ? `${t(S.common.energy, { n: energy.left })}. Refills at ${formatTime(energy.resetsAt)}.` : 'Energy'}
        >
          <Icon name="bolt" size={16} className="c-lime" />
          <span className="num">{energy ? energy.left : '-'}</span>
          <span className="sr-only"> energy left</span>
        </span>
        <HelpButton />
        <SoundToggle />
      </div>
    </header>
  );
}

function BottomNav() {
  return <NavLinks className="bottomnav" />;
}
