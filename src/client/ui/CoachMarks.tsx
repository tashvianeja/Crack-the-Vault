'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { S, t, type CoachTarget } from '@/content/strings';
import { useGame } from '../state';
import { crypticName } from './bits';

export interface CoachStep {
  target: CoachTarget;
  text: string;
  /** Moves on by itself when this happens. Steps without it wait for "next". */
  advanceOn?: 'reply' | 'won';
}

/** Something the player did. `n` changes every time, so the same event can fire twice. */
export interface CoachEvent {
  name: 'reply' | 'won';
  n: number;
}

/** Where each target lives on the hack screen. The first visible match wins. */
const SELECTORS: Record<CoachTarget, string[]> = {
  guard: ['.hack-head .hack-id'],
  composer: ['.composer'],
  lastGuard: ['.log .msg-guard'],
  log: ['.log'],
  keypad: ['.vault-panel .keypad', '.keypad-launch'],
  intel: ['.vault-panel .vp-intel', '.keypad-launch'],
  hud: ['.hack-hud'],
  clues: ['.clue-board', '.clue-launch'],
};

function findTarget(target: CoachTarget): HTMLElement | null {
  for (const selector of SELECTORS[target]) {
    const all = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter((el) => el.getClientRects().length > 0);
    // The newest guard message is the last one.
    const el = target === 'lastGuard' ? all[all.length - 1] : all[0];
    if (el) return el;
  }
  return null;
}

interface Placement {
  top: number;
  left: number;
  side: 'below' | 'above' | 'over';
  arrow: number;
}

const GAP = 14;
const EDGE = 12;

/**
 * Coach marks for the practice vaults: a tip with an arrow pointing at part of
 * the screen. Non-modal, so the player can keep typing while it shows. Esc or
 * "skip tips" hides them; each tip is also read out by the live region.
 */
export function CoachMarks({ steps, event, paused }: { steps: CoachStep[]; event: CoachEvent | null; paused: boolean }) {
  const { announce } = useGame();
  const [index, setIndex] = useState(0);
  const [place, setPlace] = useState<Placement | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const lastEvent = useRef<number>(-1);
  const step = steps[index];
  const done = index >= steps.length;

  // Move on when the player does what the tip asked (or got there early).
  useEffect(() => {
    if (!event || event.n === lastEvent.current) return;
    lastEvent.current = event.n;
    if (event.name === 'won') {
      setIndex(steps.length);
      return;
    }
    const at = steps.findIndex((s, i) => i >= index && s.advanceOn === event.name);
    if (at >= 0) setIndex(at + 1);
  }, [event, steps, index]);

  const position = useCallback(() => {
    const box = boxRef.current;
    if (!box || !step) return;
    const target = findTarget(step.target);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = box.offsetWidth;
    const height = box.offsetHeight;
    document.querySelectorAll('[data-coach-target]').forEach((el) => el !== target && el.removeAttribute('data-coach-target'));
    if (!target) {
      setPlace({ top: vh - height - EDGE * 2, left: Math.max(EDGE, (vw - width) / 2), side: 'over', arrow: width / 2 });
      return;
    }
    target.setAttribute('data-coach-target', '');
    const rect = target.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    const left = Math.min(Math.max(EDGE, center - width / 2), Math.max(EDGE, vw - width - EDGE));
    const arrow = Math.min(Math.max(18, center - left), width - 18);
    if (rect.bottom + GAP + height <= vh - EDGE) {
      setPlace({ top: rect.bottom + GAP, left, side: 'below', arrow });
    } else if (rect.top - GAP - height >= EDGE) {
      setPlace({ top: rect.top - GAP - height, left, side: 'above', arrow });
    } else {
      // The target fills the screen (the chat log): sit over its lower part.
      setPlace({ top: Math.max(EDGE, Math.min(rect.bottom, vh) - height - EDGE), left, side: 'over', arrow });
    }
  }, [step]);

  useLayoutEffect(() => {
    if (done || paused) return;
    position();
    const onChange = () => position();
    window.addEventListener('resize', onChange);
    window.addEventListener('scroll', onChange, true);
    // The chat grows and the keyboard opens and closes: keep the arrow honest.
    const timer = window.setInterval(onChange, 300);
    return () => {
      window.removeEventListener('resize', onChange);
      window.removeEventListener('scroll', onChange, true);
      window.clearInterval(timer);
    };
  }, [position, done, paused]);

  // Say each tip, and put focus where the tip wants the player to act.
  useEffect(() => {
    if (done || paused || !step) return;
    announce(`${t(S.coach.step, { n: index + 1, max: steps.length })}. ${step.text}`);
    const frame = window.requestAnimationFrame(() => {
      if (step.advanceOn === 'reply') {
        const input = document.getElementById('message') as HTMLTextAreaElement | null;
        if (input && !input.disabled) input.focus({ preventScroll: true });
      } else if (!step.advanceOn) {
        nextRef.current?.focus({ preventScroll: true });
      }
    });
    return () => window.cancelAnimationFrame(frame);
    // Only when the tip itself changes or comes back.
  }, [index, done, paused]);

  useEffect(
    () => () => {
      document.querySelectorAll('[data-coach-target]').forEach((el) => el.removeAttribute('data-coach-target'));
    },
    [],
  );

  useEffect(() => {
    if (done) document.querySelectorAll('[data-coach-target]').forEach((el) => el.removeAttribute('data-coach-target'));
  }, [done]);

  if (done || !step) return null;
  const last = index === steps.length - 1;

  return (
    <div
      ref={boxRef}
      className={`coach coach-${place?.side ?? 'over'}`}
      role="dialog"
      aria-modal="false"
      aria-labelledby="coach-step"
      aria-describedby="coach-text"
      hidden={paused}
      style={place ? { top: place.top, left: place.left, ['--arrow' as string]: `${place.arrow}px` } : { visibility: 'hidden' }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          setIndex(steps.length);
        }
      }}
    >
      <p id="coach-step" className="mono-label coach-step">
        {t(S.coach.step, { n: index + 1, max: steps.length })}
      </p>
      <p id="coach-text" className="coach-text">
        {step.text}
      </p>
      <div className="coach-actions">
        <button type="button" className="btn btn-quiet coach-skip" aria-label={crypticName(S.coach.skip.text, S.coach.skip.label)} onClick={() => setIndex(steps.length)}>
          {S.coach.skip.text}
        </button>
        <button
          ref={nextRef}
          type="button"
          className="btn btn-primary coach-next"
          aria-label={crypticName((last ? S.coach.done : S.coach.next).text, (last ? S.coach.done : S.coach.next).label)}
          onClick={() => setIndex((i) => i + 1)}
        >
          {(last ? S.coach.done : S.coach.next).text}
        </button>
      </div>
    </div>
  );
}
