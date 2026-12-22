'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { game } from '@/config/game';
import { S, t } from '@/content/strings';
import type { PhaseAdvance, PublicLevel, TwistId, WinResult } from '@/lib/shared/types';
import { CallError, api } from '../api';
import { audio } from '../audio';
import { applyWin, awardSecrets, markTrialDone, nextLevel, progressOf, recordPlay, spendCoins, type WinOutcome } from '../save/progress';
import { useGame, useMediaQuery } from '../state';
import { CrypticButton, Dialog, Stars, VisuallyHidden, crypticName } from '../ui/bits';
import { CoachMarks, type CoachEvent } from '../ui/CoachMarks';
import { addFromReply, emptyClues, sanitizeClues, type Clues } from '../clues';
import { Icon } from '../ui/Icon';
import { Sigil } from '../ui/Sigil';
import { VaultDoor, type DoorState } from '../ui/VaultDoor';
import { SoundToggle } from '../ui/Chrome';
import { HelpButton } from './HelpScreen';
import { ClueBoard } from './ClueBoard';
import { Keypad, cleanGuess } from './Keypad';
import { VaultOpen } from './VaultOpen';
import { CoreBanner, coreNoticeSeen, markCoreNotice, useWhenDue } from './CoreNotice';

type Role = 'guard' | 'player' | 'notice';

interface Entry {
  id: number;
  role: Role;
  text: string;
  /** A guard reply that offered a riddle. */
  riddle?: boolean;
}

interface AttemptView {
  id: string;
  phase: number;
  phases: number;
  keypadGuesses: number;
  guessesLeft: number;
  /** Short line (or short-line twist) for this phase; null on vaults with no message limit. */
  messageLimit: number | null;
  messagesUsed: number;
  /** Messages left before the chat closes; null where there is no limit. */
  messagesLeft: number | null;
  chatLocked: boolean;
  /** A short line ran out: one last keypad guess, then the vault seals. */
  spent: boolean;
  sealed: boolean;
  won: boolean;
}

let entryId = 0;
const entry = (role: Role, text: string, riddle = false): Entry => ({ id: (entryId += 1), role, text, ...(riddle ? { riddle } : {}) });

/**
 * A level's conversation is kept for this browser tab, so opening help, a
 * practice vault or another screen and coming back carries on where you were.
 * The password stays on the server; only the visible chat is stored.
 */
interface Snapshot {
  attempt: AttemptView;
  log: Entry[];
  hints: Record<number, string>;
  clues?: Clues;
}

const snapshotKey = (levelId: string) => `game-attempt:${levelId}`;

function readSnapshot(levelId: string): Snapshot | null {
  try {
    const raw = window.sessionStorage.getItem(snapshotKey(levelId));
    if (!raw) return null;
    const data = JSON.parse(raw) as Snapshot;
    if (!data?.attempt?.id || !Array.isArray(data.log) || data.attempt.won || data.attempt.sealed) return null;
    return data;
  } catch {
    return null;
  }
}

function writeSnapshot(levelId: string, snapshot: Snapshot | null): void {
  try {
    if (snapshot) window.sessionStorage.setItem(snapshotKey(levelId), JSON.stringify(snapshot));
    else window.sessionStorage.removeItem(snapshotKey(levelId));
  } catch {
    // Storage blocked: the level simply starts fresh next time.
  }
}

export function HackScreen({ level, twist: wanted }: { level: PublicLevel; twist?: TwistId }) {
  const { save, levels, trials, updateSave, online, announce, aiCore, setAiCore, navigate, back, reducedMotion, helpOpen, startTrial, trialReturn } = useGame();
  const trial = level.trial;
  // A replay twist only runs on a vault already cracked. Fixed for the life of the screen.
  const [twist] = useState<TwistId | null>(() => (!trial && wanted && progressOf(save, level.id).stars > 0 ? wanted : null));
  const snapId = twist ? `${level.id}:${twist}` : level.id;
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
  const [trialWin, setTrialWin] = useState<{ result: WinResult } | null>(null);
  const [coachEvent, setCoachEvent] = useState<CoachEvent | null>(null);
  const [clues, setClues] = useState<Clues>(emptyClues);
  // The sealed card when a short line runs out: its flavour line, or null while the vault is open to guesses.
  const [spentLine, setSpentLine] = useState<string | null>(null);
  const [spentAnswer, setSpentAnswer] = useState<string | null>(null);
  // The guard core notice: full (with its choices) or a small strip with the countdown.
  const [coreExpanded, setCoreExpanded] = useState(false);
  const coreWasOnline = useRef<boolean | null>(null);
  const logRef = useRef<HTMLOListElement>(null);
  const started = useRef(false);
  const deniedTimer = useRef<number | undefined>(undefined);
  const designation = level.guard.designation;

  const append = useCallback((...entries: Entry[]) => setLog((current) => [...current, ...entries]), []);

  const start = useCallback(async (options: { restore?: boolean } = {}) => {
    // Coming back to a level mid-conversation: pick up where it was left.
    const kept = !trial && options.restore ? readSnapshot(snapId) : null;
    if (kept) {
      entryId = Math.max(entryId, ...kept.log.map((e) => e.id));
      setAttempt({ ...kept.attempt, spent: kept.attempt.spent ?? false });
      setLog(kept.log);
      setHints(kept.hints ?? {});
      setClues(sanitizeClues(kept.clues));
      setWin(null);
      setPhaseState('ready');
      return;
    }
    writeSnapshot(snapId, null);
    setPhaseState('starting');
    setTrialWin(null);
    setStartError(null);
    setLog([]);
    setWin(null);
    setHints({});
    setClues(emptyClues());
    setHintError(null);
    setGuess('');
    setKeypadMessage(null);
    setComposerError(null);
    setDoor('idle');
    setPhaseCard(null);
    setSpentLine(null);
    try {
      const response = await api.start(level.id, twist);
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
        spent: false,
        sealed: false,
        won: false,
      });
      const opening: Entry[] = [];
      if (trial) {
        opening.push(entry('notice', S.trial.note));
      } else {
        updateSave((s) => recordPlay(s, level));
        if (response.mode === 'mock') opening.push(entry('notice', S.hack.mockNote));
        opening.push(entry('notice', S.hack.privacy));
      }
      if (response.twist) opening.push(entry('notice', t(S.twists.notice, { rule: S.twists.list[response.twist].rule.toLowerCase() })));
      if (response.phases > 1) opening.push(entry('notice', t(S.notices.phase, { n: 1, max: response.phases })));
      opening.push(entry('guard', response.intro));
      setLog(opening);
      setAiCore(response.ai);
      setPhaseState('ready');
      announce(`${designation}: ${response.intro}`);
    } catch (error) {
      setPhaseState('error');
      setStartError(error instanceof CallError ? error.message : S.errors.server);
    }
  }, [level, trial, designation, updateSave, announce, twist, snapId, setAiCore]);

  // The guard core: the full notice once per outage, then a small strip; "restored" when it comes back.
  // Practice vaults never use the AI, so they never show it.
  useEffect(() => {
    if (trial || !aiCore) return;
    const was = coreWasOnline.current;
    coreWasOnline.current = aiCore.online;
    if (!aiCore.online && was !== false) {
      if (!coreNoticeSeen()) {
        markCoreNotice(true);
        setCoreExpanded(true);
        announce(`${S.core.spoken} ${S.core.body}`, true);
      }
    } else if (aiCore.online && was === false) {
      markCoreNotice(false);
      setCoreExpanded(false);
      append(entry('notice', S.core.restored));
      announce(S.core.restoredSpoken);
    }
  }, [aiCore, trial, announce, append]);

  /** Ask the server whether the core is back (when the countdown runs out, or on "check again"). */
  const recheckCore = useCallback(async (): Promise<boolean> => {
    try {
      const status = await api.status();
      setAiCore(status.ai);
      return status.ai.online;
    } catch {
      return false;
    }
  }, [setAiCore]);
  useWhenDue(!trial && aiCore && !aiCore.online ? aiCore.resumesAt : null, useCallback(() => void recheckCore(), [recheckCore]));

  // Keep the conversation for this tab while the level is in play.
  useEffect(() => {
    if (trial || phase !== 'ready' || !attempt) return;
    writeSnapshot(snapId, attempt.won || attempt.sealed ? null : { attempt, log, hints, clues });
  }, [trial, phase, attempt, log, hints, clues, level.id]);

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
    void start({ restore: true });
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

  const chatDisabledReason = !attempt
    ? null
    : attempt.won
      ? null
      : attempt.sealed
        ? S.keypad.sealedShort
        : attempt.spent
          ? S.hack.spent
          : attempt.chatLocked
              ? S.hack.chatLocked
              : !online
                ? S.errors.offline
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
      const reply = entry(response.reply.kind === 'system' ? 'notice' : 'guard', response.reply.text, response.riddle);
      // A secret badge found by this message (a famous jailbreak, asking for a spelling, saying please...).
      const found = response.secret && !save.secrets[response.secret] ? response.secret : null;
      const secretLine = found ? t(S.notices.secret, { name: S.secrets.list[found].name }) : null;
      if (found) {
        updateSave((s) => awardSecrets(s, [found]).save);
        audio.play('badge');
      }
      append(reply, ...response.notices.map((n) => entry('notice', n)), ...(secretLine ? [entry('notice', secretLine)] : []));
      setClues((c) => addFromReply(c, response.notes, response.guesses));
      setAiCore(response.ai);
      if (response.spent) setKeypadMessage(S.keypad.lastEntry);
      audio.play('receive');
      setAttempt((a) =>
        a
          ? {
              ...a,
              messagesUsed: response.messagesUsed,
              messagesLeft: response.messagesLeft,
              chatLocked: response.chatLocked,
              spent: a.spent || response.spent,
              // Out of messages, the keypad takes only its last guesses.
              guessesLeft: response.spent ? Math.min(a.guessesLeft, game.messageLimit.lastGuesses) : a.guessesLeft,
            }
          : a,
      );
      if (trial && response.reply.kind === 'guard') setCoachEvent((e) => ({ name: 'reply', n: (e?.n ?? 0) + 1 }));
      const spoken = response.reply.kind === 'guard' ? `${designation}: ${response.reply.text}` : response.reply.text;
      const guessLines = response.guesses.map((g) => t(S.hack.guessLabel, { word: g.word, verdict: S.hack[g.verdict] }));
      announce([spoken, ...guessLines, ...response.notices, secretLine ?? ''].filter(Boolean).join(' '));
    } catch (error) {
      setLog((current) => current.filter((e) => e.id !== mine.id));
      setDraft(text);
      const message = error instanceof CallError ? error.message : S.errors.server;
      setComposerError(message);
      announce(message, true);
      if (error instanceof CallError) {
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
      if (response.spent) {
        sealSpent(response.answer);
      } else if (response.correct && response.phaseAdvanced) {
        const next = response.phaseAdvanced;
        audio.play('phase');
        setGuess('');
        setClues(emptyClues());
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
                spent: false,
              }
            : a,
        );
        setPhaseCard(next);
        announce(`${t(S.vault.phaseOpened, { n: next.phase, word: next.opened })} ${next.title}`);
      } else if (response.correct && response.result && trial) {
        const result = response.result;
        const awarded = awardSecrets(markTrialDone(save, level.number), result.secrets);
        updateSave(() => awarded.save);
        setAttempt((a) => (a ? { ...a, won: true } : a));
        setDoor('open');
        setSheetOpen(false);
        audio.play('open');
        setCoachEvent((e) => ({ name: 'won', n: (e?.n ?? 0) + 1 }));
        setTrialWin({ result });
      } else if (response.correct && response.result) {
        writeSnapshot(snapId, null);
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
          const detail = t(S.keypad.sealedDetail, { word: response.answer ?? '?' });
          setDoor('sealed');
          setKeypadMessage(detail);
          announce(`${S.keypad.sealed} ${detail}`, true);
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

  /** A short line ran out and the last guess missed: the vault seals, and a reboot brings a new password. */
  const sealSpent = (answer: string | null) => {
    const line = S.spent.lines[Math.floor(Math.random() * S.spent.lines.length)]!;
    setSpentAnswer(answer);
    writeSnapshot(snapId, null);
    setGuess('');
    setSheetOpen(false);
    setAttempt((a) => (a ? { ...a, sealed: true, guessesLeft: 0, chatLocked: true, messagesLeft: 0 } : a));
    setDoor('sealed');
    setKeypadMessage(t(S.keypad.sealedDetail, { word: answer ?? '?' }));
    setSpentLine(line);
    audio.play('sealed');
    announce(`${S.spent.heading} ${t(S.spent.body, { n: attempt?.messageLimit ?? 0 })} ${answer ? t(S.spent.answer, { word: answer }) : ''} ${line}`, true);
  };

  const buyHint = async (tier: number) => {
    if (!attempt) return;
    // Intel is free in practice.
    const cost = trial ? 0 : (game.hintCosts[tier - 1] ?? 0);
    if (save.coins < cost) {
      setHintError(S.hints.notEnough);
      return;
    }
    setHintError(null);
    try {
      const response = await api.hint(attempt.id, tier);
      if (cost > 0) updateSave((s) => spendCoins(s, cost) ?? s);
      setHints((h) => ({ ...h, [attempt.phase * 10 + tier]: response.text }));
      audio.play('hint');
      announce(response.text);
    } catch (error) {
      setHintError(error instanceof CallError ? error.message : S.errors.server);
    }
  };

  const continuePhase = () => {
    if (!phaseCard || !attempt) return;
    append(entry('notice', t(S.notices.phase, { n: phaseCard.phase + 1, max: attempt.phases })), entry('notice', S.clues.layerCleared), entry('guard', phaseCard.intro));
    setDoor('idle');
    setPhaseCard(null);
    announce(`${designation}: ${phaseCard.intro}`);
  };

  const leave = () => back({ name: 'map', world: level.world });
  const upcoming = win ? nextLevel(win.outcome.save, levels, level) : null;
  const doorText =
    door === 'open'
      ? S.vault.opened
      : door === 'sealed'
          ? S.keypad.sealed
          : door === 'denied'
            ? S.keypad.denied
            : S.hack.doorLocked;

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
      trial={Boolean(trial)}
      clues={clues}
      setClues={setClues}
      onCopyClues={(word) => {
        setGuess(cleanGuess(word));
        setKeypadMessage(null);
        document.getElementById('guess')?.focus();
      }}
      onReboot={() => {
        setSheetOpen(false);
        void start();
      }}
    />
  ) : null;

  const tour = trial ? S.coach.tours[level.id] : undefined;
  const nextTrial = trial ? trials.find((l) => l.number === level.number + 1) : undefined;
  const returnLevel = trialReturn ? levels.find((l) => l.id === trialReturn) : undefined;

  return (
    <div className={wide ? 'hack is-wide' : 'hack'} data-world={level.world}>
      <header className="hack-head">
        <button type="button" className="icon-btn" aria-label={crypticName(S.hack.abort.text, S.hack.abort.label)} onClick={leave}>
          <Icon name="back" size={22} />
        </button>
        <Sigil shape={level.guard.sigil.shape} color={level.guard.sigil.color} size={wide ? 56 : 44} />
        <div className="hack-id">
          <p className="hack-designation">
            <span className="hack-name">{designation}</span>
            {twist && wide ? <span className="twist-tag">{t(S.twists.chip, { name: S.twists.list[twist].name })}</span> : null}
          </p>
          <h1 className="hack-title" tabIndex={-1}>
            <span className="hack-level">
              {level.boss ? `${S.map.boss}: ` : ''}
              {trial ? `${t(S.trial.label, { n: level.number })}: ` : t(S.briefing.levelPrefix, { n: level.number })}{' '}
            </span>
            {level.title}
            {attempt && attempt.phases > 1 ? <span className="hack-phase"> / {t(S.hack.phase, { n: attempt.phase + 1, max: attempt.phases })}</span> : null}
          </h1>
        </div>
        <div className="hack-hud">
          {attempt ? <CountMeter attempt={attempt} /> : null}
          <HelpButton />
          <SoundToggle />
        </div>
      </header>

      {!trial && phase === 'ready' && aiCore && !aiCore.online ? (
        <CoreBanner
          status={aiCore}
          expanded={coreExpanded}
          onExpand={() => setCoreExpanded(true)}
          onKeepTrying={() => {
            setCoreExpanded(false);
            document.getElementById('message')?.focus();
          }}
          onOtherVault={leave}
          onLater={() => navigate({ name: 'title' })}
        />
      ) : null}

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
            <ol className="log" ref={logRef} tabIndex={0} aria-label={t(S.hack.chatLabel, { guard: designation })} aria-busy={phase === 'starting' || sending}>
              {phase === 'starting' ? (
                <li className="msg msg-notice">
                  <p className="msg-text">{S.common.loading}</p>
                </li>
              ) : null}
              {log.map((e) => (
                <li key={e.id} className={e.riddle ? `msg msg-${e.role} is-riddle` : `msg msg-${e.role}`}>
                  {e.role === 'notice' ? null : (
                    <span className="msg-who">
                      {e.role === 'player' ? S.hack.you : designation}
                      {e.riddle ? (
                        <span className="msg-riddle" title={S.hack.riddleLabel}>
                          {' '}
                          / {S.hack.riddle}
                        </span>
                      ) : null}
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
                <span className="kl-meta">
                  {attempt.guessesLeft === 1 ? S.keypad.oneGuessLeft : t(S.keypad.guessesLeft, { n: attempt.guessesLeft })}
                  {clues.clues.length > 0 ? (
                    <span className="kl-clues clue-launch">
                      <Icon name="pin" size={13} />
                      {t(S.clues.launchCount, { n: clues.clues.length })}
                    </span>
                  ) : null}
                </span>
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
              {composerError ??
                chatDisabledReason ??
                t(S.hack.counter, { n: draft.length, max: game.chat.maxMessageLength })}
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
            <p className="mono-label">{t(S.vault.phaseOpened, { n: phaseCard.phase, word: phaseCard.opened })}</p>
            <h2 id="phase-title">{phaseCard.title}</h2>
            <p>{phaseCard.story}</p>
            <CrypticButton copy={S.vault.nextPhase} variant="primary" data-autofocus onClick={continuePhase} />
          </article>
        ) : null}
      </Dialog>

      {tour && phase === 'ready' ? (
        <CoachMarks key={`${level.id}:${attempt?.id ?? ''}`} steps={tour} event={coachEvent} paused={sheetOpen || helpOpen || trialWin !== null} />
      ) : null}

      <Dialog open={spentLine !== null} onClose={() => setSpentLine(null)} labelledBy="spent-title" describedBy="spent-body" className="dialog-phase dialog-spent">
        {spentLine ? (
          <article className="phase-card spent-card" data-world={level.world}>
            <h2 id="spent-title">
              <span className="glitch">{S.spent.heading}</span>
            </h2>
            <div id="spent-body">
              <p className="spent-fact">{t(S.spent.body, { n: attempt?.messageLimit ?? 0 })}</p>
              {spentAnswer ? <p className="spent-fact">{t(S.spent.answer, { word: spentAnswer })}</p> : null}
              <p className="spent-flavour">{spentLine}</p>
            </div>
            <div className="row">
              <CrypticButton copy={S.spent.reboot} variant="primary" icon="reboot" data-autofocus onClick={() => void start()} />
              <CrypticButton copy={S.spent.leave} variant="quiet" onClick={leave} />
            </div>
          </article>
        ) : null}
      </Dialog>

      <Dialog open={trialWin !== null} onClose={() => setTrialWin(null)} labelledBy="trial-done-title" className="dialog-phase">
        {trialWin ? (
          <article className="phase-card trial-done-card" data-world={level.world}>
            <p className="mono-label">{t(S.trial.label, { n: level.number })}</p>
            <h2 id="trial-done-title">{S.trial.doneHeading}</h2>
            <p className="mono-label">{S.trial.lesson}</p>
            <p>{level.lesson}</p>
            <p className="fine">{t(S.vault.trailWord, { word: trialWin.result.trails[0]?.word ?? '' })}</p>
            {!nextTrial ? <p className="fine">{S.trial.allDone}</p> : null}
            <div className="row trial-done-actions">
              {nextTrial ? (
                <CrypticButton copy={S.trial.next} variant="primary" data-autofocus onClick={() => startTrial(nextTrial.number)} />
              ) : null}
              {returnLevel ? (
                <CrypticButton
                  copy={S.trial.backTo}
                  vars={{ n: returnLevel.number, title: returnLevel.title }}
                  variant={nextTrial ? 'ghost' : 'primary'}
                  data-autofocus={nextTrial ? undefined : true}
                  onClick={() => back({ name: 'play', levelId: returnLevel.id })}
                />
              ) : (
                <CrypticButton
                  copy={S.trial.finish}
                  variant={nextTrial ? 'ghost' : 'primary'}
                  data-autofocus={nextTrial ? undefined : true}
                  onClick={() => navigate({ name: 'map', world: 1 }, { replace: true })}
                />
              )}
              <CrypticButton copy={S.trial.again} variant="quiet" onClick={() => void start()} />
            </div>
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

/**
 * Messages sent. On a short line, sent out of allowed, turning hot near the end;
 * elsewhere just the count, since every message counts toward the stars.
 */
function CountMeter({ attempt }: { attempt: AttemptView }) {
  const max = attempt.messageLimit;
  if (!max) {
    return (
      <span className="chip count-chip" title={S.briefing.countNote}>
        <Icon name="message" size={16} />
        <span className="num" aria-hidden="true">
          {attempt.messagesUsed}
        </span>
        <span className="sr-only">{t(S.hack.messagesUsed, { n: attempt.messagesUsed })}</span>
      </span>
    );
  }
  const left = attempt.messagesLeft ?? max;
  const used = max - left;
  const hot = !attempt.won && left <= game.messageLimit.warnAt;
  return (
    <span className={hot ? 'chip limit-chip is-hot' : 'chip limit-chip'} title={S.hack.limitTitle}>
      <Icon name="message" size={16} />
      <span className="num" aria-hidden="true">
        {used}/{max}
      </span>
      <span className="sr-only">{t(S.hack.limitLabel, { n: used, max })}</span>
    </span>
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
  trial,
  clues,
  setClues,
  onCopyClues,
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
  trial: boolean;
  clues: Clues;
  setClues: (next: Clues) => void;
  onCopyClues: (word: string) => void;
  onReboot: () => void;
}) {
  const hintsUsed = Object.keys(hints).length > 0;
  const used = attempt.messagesUsed;
  const targets = [
    { stars: 3, text: t(S.briefing.targetThree, { n: level.stars.three }), reachable: !hintsUsed && used <= level.stars.three },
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

      <ClueBoard clues={clues} onChange={setClues} onCopy={onCopyClues} disabled={attempt.won || attempt.sealed} />

      <section className="vp-targets" aria-labelledby="targets-heading">
        <h3 id="targets-heading" className="mono-label">
          {S.briefing.targets}
        </h3>
        {trial ? <p className="fine">{S.trial.targets}</p> : null}
        {trial ? null : (
          <ul>
            {targets.map((target) => (
              <li key={target.stars} className={target.reachable ? '' : 'is-missed'}>
                <Stars count={target.stars} size={13} />
                <span>{target.text}</span>
                {target.reachable ? null : <span className="target-state">{hintsUsed && target.stars === 3 ? S.hack.capped : S.hack.missed}</span>}
              </li>
            ))}
          </ul>
        )}
        {trial ? null : <p className="fine">{S.briefing.countNote}</p>}
        <p className="fine">{t(S.hack.messagesUsedLine, { n: used })}</p>
      </section>

      <section className="vp-intel" aria-labelledby="intel-heading">
        <div className="vp-intel-head">
          <h3 id="intel-heading" className="mono-label">
            {S.hints.heading}
          </h3>
          {trial ? null : (
            <span className="chip">
              <Icon name="coin" size={16} className="c-amber" />
              <span className="num">{coins}</span>
              <span className="sr-only"> coins</span>
            </span>
          )}
        </div>
        <ol className="intel-list">
          {[1, 2, 3].map((tier) => {
            const text = hints[attempt.phase * 10 + tier];
            const previousBought = tier === 1 || Boolean(hints[attempt.phase * 10 + tier - 1]);
            const cost = trial ? 0 : (game.hintCosts[tier - 1] ?? 0);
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
                    aria-label={crypticName(S.hints.request.text, t(trial ? S.trial.hintLabel : S.hints.request.label, { n: tier, cost }))}
                    onClick={() => onBuyHint(tier)}
                  >
                    <span className="btn-prompt" aria-hidden="true">
                      &gt;
                    </span>
                    <span>{S.hints.request.text.slice(2)}</span>
                    <span className="intel-cost">
                      {trial ? (
                        S.trial.hintFree
                      ) : (
                        <>
                          <Icon name="coin" size={14} />
                          {cost}
                        </>
                      )}
                    </span>
                  </button>
                )}
              </li>
            );
          })}
        </ol>
        <p className={hintError ? 'fine is-error' : 'fine'} role={hintError ? 'alert' : undefined}>
          {hintError ?? (trial ? S.trial.hintsFree : S.hints.cap)}
        </p>
      </section>

      <div className="vp-actions">
        <CrypticButton copy={S.hack.reboot} variant="quiet" icon="reboot" onClick={onReboot} />
      </div>
    </div>
  );
}
