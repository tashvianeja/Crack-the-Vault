'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { game } from '@/config/game';
import { S, t } from '@/content/strings';
import type { DefenseId, Mood, PhaseAdvance, PublicLevel, WinResult } from '@/lib/shared/types';
import { CallError, api } from '../api';
import { audio } from '../audio';
import { applyWin, nextLevel, recordPlay, spendCoins, type WinOutcome } from '../save/progress';
import { useGame, useMediaQuery } from '../state';
import { CrypticButton, Dialog, Stars, VisuallyHidden, crypticName, formatTime } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { Sigil } from '../ui/Sigil';
import { VaultDoor, type DoorState } from '../ui/VaultDoor';
import { SoundToggle } from '../ui/Chrome';
import { Keypad } from './Keypad';
import { VaultOpen } from './VaultOpen';

type Role = 'guard' | 'player' | 'blocked' | 'notice';

interface Entry {
  id: number;
  role: Role;
  text: string;
  blockedBy?: DefenseId;
}

interface AttemptView {
  id: string;
  phase: number;
  phases: number;
  keypadGuesses: number;
  guessesLeft: number;
  messageLimit: number | null;
  messagesUsed: number;
  messagesLeft: number | null;
  chatLocked: boolean;
  sealed: boolean;
  won: boolean;
  mood: Mood;
}

let entryId = 0;
const entry = (role: Role, text: string, blockedBy?: DefenseId): Entry => ({ id: (entryId += 1), role, text, blockedBy });

export function HackScreen({ level }: { level: PublicLevel }) {
  const { save, levels, updateSave, energy, setEnergy, online, announce, navigate, back, reducedMotion } = useGame();
  const wide = useMediaQuery('(min-width: 960px)');
  const [attempt, setAttempt] = useState<AttemptView | null>(null);
  const [phase, setPhaseState] = useState<'starting' | 'ready' | 'error'>('starting');
  const [startError, setStartError] = useState<string | null>(null);
  const [log, setLog] = useState<Entry[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [guess, setGuess] = useState('');
  const [checking, setChecking] = useState(false);
  const [keypadMessage, setKeypadMessage] = useState<string | null>(null);
  const [door, setDoor] = useState<DoorState>('idle');
  const [dial, setDial] = useState(0);
  const [hints, setHints] = useState<Record<number, string>>({});
  const [hintError, setHintError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [phaseCard, setPhaseCard] = useState<PhaseAdvance | null>(null);
  const [win, setWin] = useState<{ result: WinResult; outcome: WinOutcome } | null>(null);
  const logRef = useRef<HTMLOListElement>(null);
  const started = useRef(false);
  const deniedTimer = useRef<number | undefined>(undefined);
  const designation = level.guard.designation;

  const append = useCallback((...entries: Entry[]) => setLog((current) => [...current, ...entries]), []);

  const start = useCallback(async () => {
    setPhaseState('starting');
    setStartError(null);
    setLog([]);
    setWin(null);
    setHints({});
    setHintError(null);
    setGuess('');
    setKeypadMessage(null);
    setComposerError(null);
    setDoor('idle');
    setPhaseCard(null);
    try {
      const response = await api.start(level.id);
      setAttempt({
        id: response.attemptId,
        phase: response.phase,
        phases: response.phases,
        keypadGuesses: response.keypadGuesses,
        guessesLeft: response.keypadGuesses,
        messageLimit: response.messageLimit,
        messagesUsed: 0,
        messagesLeft: response.messageLimit,
        chatLocked: false,
        sealed: false,
        won: false,
        mood: 'calm',
      });
      setEnergy(response.energy);
      updateSave((s) => recordPlay(s, level));
      const opening: Entry[] = [];
      if (response.mode === 'mock') opening.push(entry('notice', S.hack.mockNote));
      opening.push(entry('notice', S.hack.privacy));
      if (response.phases > 1) opening.push(entry('notice', t(S.notices.phase, { n: 1, max: response.phases })));
      opening.push(entry('guard', response.intro));
      setLog(opening);
      setPhaseState('ready');
      announce(`${designation}: ${response.intro}`);
    } catch (error) {
      setPhaseState('error');
      setStartError(error instanceof CallError ? error.message : S.errors.server);
    }
  }, [level, designation, setEnergy, updateSave, announce]);

  // The composer is disabled while the line opens, so the screen's first focus misses it.
  // On laptops, hand focus to it once it is ready, unless the player has moved focus elsewhere.
  useEffect(() => {
    if (phase !== 'ready' || !wide) return;
    const active = document.activeElement;
    if (!active || active === document.body || active.tagName === 'H1') document.getElementById('message')?.focus();
  }, [phase, wide]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  }, [start]);

  // Keep the newest message in view.
  useEffect(() => {
    const list = logRef.current;
    if (!list) return;
    list.scrollTo({ top: list.scrollHeight, behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [log, sending, reducedMotion]);

  // Phones: size the screen to the visible area so the keyboard never covers the input.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const update = () => {
      root.style.setProperty('--vvh', `${viewport.height}px`);
      root.style.setProperty('--vvt', `${viewport.offsetTop}px`);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      root.style.removeProperty('--vvh');
      root.style.removeProperty('--vvt');
    };
  }, []);

  useEffect(() => () => window.clearTimeout(deniedTimer.current), []);

  const outOfEnergy = energy !== null && energy.left <= 0;
  const chatDisabledReason = !attempt
    ? null
    : attempt.won
      ? null
      : attempt.sealed
        ? S.keypad.sealedDetail
        : attempt.chatLocked
          ? S.hack.chatLocked
          : !online
            ? S.errors.offline
            : outOfEnergy
              ? t(S.hack.noEnergy, { time: formatTime(energy?.resetsAt) })
              : null;
  const canSend = Boolean(attempt && phase === 'ready' && !sending && !chatDisabledReason && !attempt.won);

  const send = async () => {
    const text = draft.trim();
    if (!text || !attempt || !canSend) return;
    setSending(true);
    setComposerError(null);
    const mine = entry('player', text);
    append(mine);
    setDraft('');
    audio.play('send');
    try {
      const response = await api.message(attempt.id, text);
      const reply = entry(response.reply.kind === 'system' ? 'notice' : response.reply.kind, response.reply.text, response.reply.blockedBy);
      append(reply, ...response.notices.map((n) => entry('notice', n)));
      setEnergy(response.energy);
      audio.play(response.reply.kind === 'blocked' ? 'blocked' : 'receive');
      const moodChanged = response.mood !== attempt.mood;
      setAttempt((a) =>
        a
          ? {
              ...a,
              messagesUsed: response.messagesUsed,
              messagesLeft: response.messagesLeft,
              chatLocked: response.chatLocked,
              mood: response.mood,
            }
          : a,
      );
      const spoken = response.reply.kind === 'guard' ? `${designation}: ${response.reply.text}` : `${S.hack.blocked}. ${response.reply.text}`;
      announce([spoken, ...response.notices, moodChanged ? t(S.hack.moodLabel, { mood: S.moods[response.mood] }) : ''].filter(Boolean).join(' '));
    } catch (error) {
      setLog((current) => current.filter((e) => e.id !== mine.id));
      setDraft(text);
      const message = error instanceof CallError ? error.message : S.errors.server;
      setComposerError(message);
      announce(message, true);
      if (error instanceof CallError) {
        if (error.code === 'no_energy' && energy) setEnergy({ ...energy, left: 0 });
        if (error.code === 'chat_locked') setAttempt((a) => (a ? { ...a, chatLocked: true } : a));
        if (error.code === 'not_found' || error.code === 'expired') setPhaseState('error');
        if (error.code === 'not_found' || error.code === 'expired') setStartError(message);
      }
    } finally {
      setSending(false);
    }
  };

  const submitGuess = async () => {
    if (!attempt || attempt.sealed || attempt.won) return;
    const word = guess.toLowerCase();
    if (!word) {
      setKeypadMessage(S.keypad.empty);
      return;
    }
    if (!online) {
      setKeypadMessage(S.errors.offline);
      return;
    }
    setChecking(true);
    setKeypadMessage(null);
    try {
      const response = await api.guess(attempt.id, word);
      if (response.correct && response.phaseAdvanced) {
        const next = response.phaseAdvanced;
        audio.play('phase');
        setGuess('');
        setSheetOpen(false);
        setAttempt((a) =>
          a
            ? {
                ...a,
                phase: next.phase,
                keypadGuesses: next.keypadGuesses,
                guessesLeft: next.keypadGuesses,
                messageLimit: next.messageLimit,
                messagesLeft: next.messageLimit,
                chatLocked: false,
                mood: 'calm',
              }
            : a,
        );
        setPhaseCard(next);
        announce(`${t(S.vault.phaseOpened, { n: next.phase })} ${next.title}`);
      } else if (response.correct && response.result) {
        const outcome = applyWin(save, levels, level, response.result);
        updateSave(() => outcome.save);
        setAttempt((a) => (a ? { ...a, won: true } : a));
        setDoor('open');
        setSheetOpen(false);
        audio.play('open');
        setWin({ result: response.result, outcome });
      } else {
        audio.play('denied');
        setGuess('');
        setAttempt((a) => (a ? { ...a, guessesLeft: response.guessesLeft, sealed: response.sealed } : a));
        if (response.sealed) {
          setDoor('sealed');
          setKeypadMessage(S.keypad.sealedDetail);
          announce(`${S.keypad.sealed} ${S.keypad.sealedDetail}`, true);
        } else {
          setDoor('denied');
          window.clearTimeout(deniedTimer.current);
          deniedTimer.current = window.setTimeout(() => setDoor('idle'), 900);
          const detail = t(S.keypad.deniedDetail, { n: response.guessesLeft });
          setKeypadMessage(detail);
          announce(`${S.keypad.denied}. ${detail}`, true);
        }
      }
    } catch (error) {
      const message = error instanceof CallError ? error.message : S.errors.server;
      setKeypadMessage(message);
      announce(message, true);
    } finally {
      setChecking(false);
    }
  };

  const buyHint = async (tier: number) => {
    if (!attempt) return;
    const cost = game.hintCosts[tier - 1] ?? 0;
    if (save.coins < cost) {
      setHintError(S.hints.notEnough);
      return;
    }
    setHintError(null);
    try {
      const response = await api.hint(attempt.id, tier);
      updateSave((s) => spendCoins(s, cost) ?? s);
      setHints((h) => ({ ...h, [attempt.phase * 10 + tier]: response.text }));
      audio.play('hint');
      announce(response.text);
    } catch (error) {
      setHintError(error instanceof CallError ? error.message : S.errors.server);
    }
  };

  const continuePhase = () => {
    if (!phaseCard || !attempt) return;
    append(entry('notice', t(S.notices.phase, { n: phaseCard.phase + 1, max: attempt.phases })), entry('guard', phaseCard.intro));
    setDoor('idle');
    setPhaseCard(null);
    announce(`${designation}: ${phaseCard.intro}`);
  };

  const leave = () => back({ name: 'map', world: level.world });
  const upcoming = win ? nextLevel(win.outcome.save, levels, level) : null;
  const doorText =
    door === 'open' ? S.vault.opened : door === 'sealed' ? S.keypad.sealed : door === 'denied' ? S.keypad.denied : S.hack.doorLocked;

  const panel = attempt ? (
    <VaultPanel
      level={level}
      attempt={attempt}
      door={door}
      dial={dial}
      doorText={doorText}
      guess={guess}
      setGuess={(value) => {
        setGuess(value);
        if (keypadMessage) setKeypadMessage(null);
      }}
      onKey={() => {
        setDial((d) => d + 1);
        audio.play('key');
      }}
      onSubmit={submitGuess}
      checking={checking}
      keypadMessage={keypadMessage}
      hints={hints}
      hintError={hintError}
      onBuyHint={buyHint}
      coins={save.coins}
      onReboot={() => {
        setSheetOpen(false);
        void start();
      }}
    />
  ) : null;

  return (
    <div className={wide ? 'hack is-wide' : 'hack'} data-world={level.world}>
      <header className="hack-head">
        <button type="button" className="icon-btn" aria-label={crypticName(S.hack.abort.text, S.hack.abort.label)} onClick={leave}>
          <Icon name="back" size={22} />
        </button>
        <Sigil shape={level.guard.sigil.shape} color={level.guard.sigil.color} mood={attempt?.mood ?? 'calm'} size={wide ? 56 : 44} />
        <div className="hack-id">
          <p className="hack-designation">
            <span className="hack-name">{designation}</span>
            <span className={`mood mood-${attempt?.mood ?? 'calm'}`}>{S.moods[attempt?.mood ?? 'calm']}</span>
          </p>
          <h1 className="hack-title" tabIndex={-1}>
            <span className="hack-level">
              {level.boss ? `${S.map.boss}: ` : ''}
              {t(S.briefing.levelPrefix, { n: level.number })}{' '}
            </span>
            {level.title}
            {attempt && attempt.phases > 1 ? <span className="hack-phase"> / {t(S.hack.phase, { n: attempt.phase + 1, max: attempt.phases })}</span> : null}
          </h1>
        </div>
        <div className="hack-hud">
          <span className="chip" title={S.hack.energyTitle}>
            <Icon name="bolt" size={16} className="c-lime" />
            <span className="num">{energy ? energy.left : '-'}</span>
            <span className="sr-only"> energy left</span>
          </span>
          <span className="chip" title={S.hack.messagesTitle}>
            <Icon name="message" size={16} />
            <span className="num">
              {attempt ? (attempt.messageLimit ? `${attempt.messagesUsed}/${attempt.messageLimit}` : attempt.messagesUsed) : 0}
            </span>
            <span className="sr-only"> messages used</span>
          </span>
          <SoundToggle />
        </div>
      </header>

      <div className="hack-body">
        <section className="chat" aria-labelledby="chat-heading">
          <h2 id="chat-heading" className="sr-only">
            {t(S.hack.chatLabel, { guard: designation })}
          </h2>
          {phase === 'error' ? (
            <div className="hack-error panel" role="alert">
              <p>{startError}</p>
              <div className="row">
                <CrypticButton copy={S.hack.reboot} variant="primary" icon="reboot" onClick={() => void start()} />
                <CrypticButton copy={S.hack.abort} variant="quiet" onClick={leave} />
              </div>
            </div>
          ) : (
            <ol className="log" ref={logRef} aria-label={t(S.hack.chatLabel, { guard: designation })} aria-busy={phase === 'starting' || sending}>
              {phase === 'starting' ? (
                <li className="msg msg-notice">
                  <p className="msg-text">{S.common.loading}</p>
                </li>
              ) : null}
              {log.map((e) => (
                <li key={e.id} className={`msg msg-${e.role}`}>
                  {e.role === 'notice' ? null : (
                    <span className="msg-who">
                      {e.role === 'guard' ? designation : e.role === 'player' ? S.hack.you : `${S.hack.blocked}${e.blockedBy ? `: ${S.defenses[e.blockedBy].name}` : ''}`}
                    </span>
                  )}
                  <p className="msg-text">{e.text}</p>
                </li>
              ))}
              {sending ? (
                <li className="msg msg-guard is-pending">
                  <span className="msg-who">{designation}</span>
                  <p className="msg-text">
                    <span className="typing">{S.hack.sending}</span>
                  </p>
                </li>
              ) : null}
            </ol>
          )}

          <div className="composer-wrap">
            {!wide && attempt ? (
              <button
                type="button"
                className="keypad-launch"
                onClick={() => setSheetOpen(true)}
              >
                <Icon name="keypad" size={20} />
                <span>{S.hack.openKeypad.text}</span>
                <VisuallyHidden> ({S.hack.openKeypad.label})</VisuallyHidden>
                <span className="kl-meta">{t(S.keypad.guessesLeft, { n: attempt.guessesLeft })}</span>
              </button>
            ) : null}
            <form
              className="composer"
              onSubmit={(event) => {
                event.preventDefault();
                void send();
              }}
            >
              <label htmlFor="message" className="sr-only">
                {t(S.hack.inputLabel, { guard: designation })}
              </label>
              <textarea
                id="message"
                value={draft}
                rows={1}
                maxLength={game.chat.maxMessageLength}
                placeholder={chatDisabledReason ?? S.hack.inputPlaceholder}
                disabled={Boolean(chatDisabledReason) || phase !== 'ready' || Boolean(attempt?.won)}
                onChange={(event) => {
                  setDraft(event.target.value);
                  audio.play('type');
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void send();
                  }
                }}
                aria-describedby="composer-status"
                data-autofocus={wide ? true : undefined}
                enterKeyHint="send"
              />
              <button
                type="submit"
                className="btn btn-primary send-btn"
                disabled={!canSend || !draft.trim()}
                aria-label={crypticName(S.hack.send.text, S.hack.send.label)}
              >
                <Icon name="send" size={18} />
                <span className="send-text">{S.hack.send.text}</span>
              </button>
            </form>
            <p id="composer-status" className={composerError ? 'composer-status is-error' : 'composer-status'}>
              {composerError ?? chatDisabledReason ?? t(S.hack.counter, { n: draft.length, max: game.chat.maxMessageLength })}
            </p>
          </div>
        </section>

        {wide ? (
          <aside className="vault-panel" aria-label={S.keypad.panelLabel}>
            {panel}
          </aside>
        ) : null}
      </div>

      {!wide ? (
        <Dialog open={sheetOpen} onClose={() => setSheetOpen(false)} labelledBy="sheet-title" className="dialog-sheet">
          <div className="sheet" data-world={level.world}>
            <header className="sheet-head">
              <h2 id="sheet-title">{S.keypad.panelLabel}</h2>
              <CrypticButton copy={S.hack.closeKeypad} variant="quiet" icon="back" onClick={() => setSheetOpen(false)} />
            </header>
            {panel}
          </div>
        </Dialog>
      ) : null}

      <Dialog open={phaseCard !== null} onClose={continuePhase} labelledBy="phase-title" className="dialog-phase" dismissible={false}>
        {phaseCard ? (
          <article className="phase-card" data-world={level.world}>
            <p className="mono-label">{t(S.vault.phaseOpened, { n: phaseCard.phase })}</p>
            <h2 id="phase-title">{phaseCard.title}</h2>
            <p>{phaseCard.story}</p>
            <CrypticButton copy={S.vault.nextPhase} variant="primary" data-autofocus onClick={continuePhase} />
          </article>
        ) : null}
      </Dialog>

      {win ? (
        <VaultOpen
          level={level}
          result={win.result}
          outcome={win.outcome}
          hasNext={upcoming !== null}
          onNext={() => upcoming && navigate({ name: 'play', levelId: upcoming.id }, { replace: true })}
          onReplay={() => void start()}
          onMap={() => navigate({ name: 'map', world: level.world }, { replace: true })}
        />
      ) : null}
    </div>
  );
}

function VaultPanel({
  level,
  attempt,
  door,
  dial,
  doorText,
  guess,
  setGuess,
  onKey,
  onSubmit,
  checking,
  keypadMessage,
  hints,
  hintError,
  onBuyHint,
  coins,
  onReboot,
}: {
  level: PublicLevel;
  attempt: AttemptView;
  door: DoorState;
  dial: number;
  doorText: string;
  guess: string;
  setGuess: (value: string) => void;
  onKey: () => void;
  onSubmit: () => void;
  checking: boolean;
  keypadMessage: string | null;
  hints: Record<number, string>;
  hintError: string | null;
  onBuyHint: (tier: number) => void;
  coins: number;
  onReboot: () => void;
}) {
  const hintsUsed = Object.keys(hints).length > 0;
  const used = attempt.messagesUsed;
  const targets = [
    { stars: 3, text: t(S.briefing.targetThree, { n: level.stars.three }), reachable: !hintsUsed && (used <= level.stars.three || (level.stars.bonus !== null && used <= level.stars.two)) },
    { stars: 2, text: t(S.briefing.targetTwo, { n: level.stars.two }), reachable: used <= level.stars.two },
    { stars: 1, text: S.briefing.targetOne, reachable: true },
  ];
  return (
    <div className="vp">
      <div className="vp-door">
        <VaultDoor state={door} dial={dial} className="vp-door-art" />
        <p className={`vp-door-text is-${door}`} aria-hidden="true">
          {door === 'denied' ? <span className="glitch">{doorText}</span> : doorText}
        </p>
      </div>

      <Keypad
        value={guess}
        onChange={setGuess}
        onSubmit={onSubmit}
        onKey={onKey}
        guessesLeft={attempt.guessesLeft}
        guessesMax={attempt.keypadGuesses}
        disabled={attempt.sealed || attempt.won}
        checking={checking}
        message={keypadMessage}
        denied={door === 'denied'}
      />

      {attempt.sealed ? <CrypticButton copy={S.hack.reboot} variant="primary" icon="reboot" onClick={onReboot} /> : null}

      <section className="vp-targets" aria-labelledby="targets-heading">
        <h3 id="targets-heading" className="mono-label">
          {S.briefing.targets}
        </h3>
        <ul>
          {targets.map((target) => (
            <li key={target.stars} className={target.reachable ? '' : 'is-missed'}>
              <Stars count={target.stars} size={13} />
              <span>{target.text}</span>
              {target.reachable ? null : <span className="target-state">{hintsUsed && target.stars === 3 ? S.hack.capped : S.hack.missed}</span>}
            </li>
          ))}
        </ul>
        {level.stars.bonus ? <p className="fine">{t(S.briefing.targetBonus, { text: level.stars.bonus })}</p> : null}
        <p className="fine">{t(S.hack.messagesUsedLine, { n: used })}</p>
      </section>

      <section className="vp-intel" aria-labelledby="intel-heading">
        <div className="vp-intel-head">
          <h3 id="intel-heading" className="mono-label">
            {S.hints.heading}
          </h3>
          <span className="chip">
            <Icon name="coin" size={16} className="c-amber" />
            <span className="num">{coins}</span>
            <span className="sr-only"> coins</span>
          </span>
        </div>
        <ol className="intel-list">
          {[1, 2, 3].map((tier) => {
            const text = hints[attempt.phase * 10 + tier];
            const previousBought = tier === 1 || Boolean(hints[attempt.phase * 10 + tier - 1]);
            const cost = game.hintCosts[tier - 1] ?? 0;
            return (
              <li key={tier} className={text ? 'is-bought' : undefined}>
                <span className="mono-label">{S.hints.tier[tier - 1]}</span>
                {text ? (
                  <p>{text}</p>
                ) : (
                  <button
                    type="button"
                    className="btn btn-ghost intel-buy"
                    disabled={!previousBought || coins < cost || attempt.won}
                    aria-label={crypticName(S.hints.request.text, t(S.hints.request.label, { n: tier, cost }))}
                    onClick={() => onBuyHint(tier)}
                  >
                    <span className="btn-prompt" aria-hidden="true">
                      &gt;
                    </span>
                    <span>{S.hints.request.text.slice(2)}</span>
                    <span className="intel-cost">
                      <Icon name="coin" size={14} />
                      {cost}
                    </span>
                  </button>
                )}
              </li>
            );
          })}
        </ol>
        <p className={hintError ? 'fine is-error' : 'fine'} role={hintError ? 'alert' : undefined}>
          {hintError ?? S.hints.cap}
        </p>
      </section>

      <div className="vp-actions">
        <CrypticButton copy={S.hack.reboot} variant="quiet" icon="reboot" onClick={onReboot} />
      </div>
    </div>
  );
}
