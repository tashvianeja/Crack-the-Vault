'use client';

import { useEffect, useState } from 'react';
import { S, t } from '@/content/strings';
import { audio } from '../audio';
import type { MotionSetting } from '../save/store';
import { useGame } from '../state';
import { CrypticButton } from '../ui/bits';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function SettingsScreen() {
  const { settings, updateSettings, resetProgress, announce } = useGame();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    setInstalled(window.matchMedia('(display-mode: standalone)').matches);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const motionOptions: Array<{ value: MotionSetting; label: string }> = [
    { value: 'system', label: S.settings.motionSystem },
    { value: 'reduce', label: S.settings.motionReduce },
    { value: 'full', label: S.settings.motionFull },
  ];

  return (
    <section className="page settings" aria-labelledby="settings-heading">
      <h1 id="settings-heading" tabIndex={-1}>
        {S.settings.heading}
      </h1>

      <fieldset className="panel setting-group">
        <legend>{S.settings.sound}</legend>
        <label className="switch">
          <input
            type="checkbox"
            role="switch"
            checked={settings.sound}
            onChange={(event) => {
              audio.unlock();
              updateSettings({ sound: event.target.checked });
            }}
          />
          <span className="switch-track" aria-hidden="true" />
          <span>{S.settings.soundToggle}</span>
        </label>
        <Slider
          id="music-volume"
          label={S.settings.music}
          value={settings.music}
          disabled={!settings.sound}
          onChange={(music) => updateSettings({ music })}
        />
        <Slider
          id="sfx-volume"
          label={S.settings.sfx}
          value={settings.sfx}
          disabled={!settings.sound}
          onChange={(sfx) => {
            updateSettings({ sfx });
            audio.play('key');
          }}
        />
        <p className="fine">{S.settings.musicNote}</p>
      </fieldset>

      <fieldset className="panel setting-group">
        <legend>{S.settings.motion}</legend>
        <div className="radio-row">
          {motionOptions.map((option) => (
            <label key={option.value} className="radio">
              <input
                type="radio"
                name="motion"
                value={option.value}
                checked={settings.motion === option.value}
                onChange={() => updateSettings({ motion: option.value })}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
        <p className="fine">{S.settings.motionNote}</p>
      </fieldset>

      <section className="panel setting-group" aria-labelledby="install-heading">
        <h2 id="install-heading" className="legend">
          {S.settings.install}
        </h2>
        <p>{installed ? S.settings.installed : t(S.settings.installBody)}</p>
        {installEvent && !installed ? (
          <CrypticButton
            copy={S.settings.installButton}
            variant="ghost"
            icon="install"
            onClick={async () => {
              await installEvent.prompt();
              const choice = await installEvent.userChoice;
              if (choice.outcome === 'accepted') setInstalled(true);
              setInstallEvent(null);
            }}
          />
        ) : null}
      </section>

      <section className="panel setting-group danger-zone" aria-labelledby="reset-heading">
        <h2 id="reset-heading" className="legend">
          {S.settings.reset}
        </h2>
        <p>{S.settings.resetBody}</p>
        {confirming ? (
          <form
            className="reset-confirm"
            onSubmit={(event) => {
              event.preventDefault();
              if (typed.trim().toUpperCase() !== 'RESET') return;
              resetProgress();
              setConfirming(false);
              setTyped('');
              announce(S.settings.resetDone);
            }}
          >
            <label htmlFor="reset-word">{S.settings.resetConfirm}</label>
            <input id="reset-word" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} autoFocus />
            <div className="row">
              <button type="submit" className="btn btn-danger" disabled={typed.trim().toUpperCase() !== 'RESET'}>
                {S.settings.resetConfirmButton.text}
              </button>
              <CrypticButton copy={S.settings.cancel} variant="quiet" onClick={() => setConfirming(false)} />
            </div>
          </form>
        ) : (
          <CrypticButton copy={S.settings.resetButton} variant="danger" onClick={() => setConfirming(true)} />
        )}
      </section>
    </section>
  );
}

function Slider({
  id,
  label,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  const percent = Math.round(value * 100);
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={percent}
        disabled={disabled}
        aria-valuetext={`${percent}%`}
        style={{ '--fill': `${percent}%` } as React.CSSProperties}
        onChange={(event) => onChange(Number(event.target.value) / 100)}
      />
      <output htmlFor={id} className="num">
        {percent}%
      </output>
    </div>
  );
}
