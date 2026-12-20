'use client';

import { useEffect, useRef, useState } from 'react';
import { cardCost, defendRounds, type DefendCardId, type DefendRound } from '@/content/defend';
import { S, t } from '@/content/strings';
import type { DefendLine, DefendResult } from '@/lib/shared/types';
import { CallError, api } from '../api';
import { audio } from '../audio';
import { applyDefend } from '../save/progress';
import { useGame } from '../state';
import { CrypticButton, Stars } from '../ui/bits';
import { Icon } from '../ui/Icon';

const cardName = (id: NonNullable<DefendLine['stoppedBy']>) => (id === 'baseline' ? S.defend.baseline : S.defend.cards[id].name);

function cardDesc(round: DefendRound, id: DefendCardId): string {
  const copy = S.defend.cards[id];
  return t(copy.desc, { words: round.keywords.map((w) => `"${w}"`).join(', '), topic: round.topic.topic });
}

/** Checks that read the bot's reply rather than the message. */
const OUTPUT_STOPS: string[] = ['exact', 'fuzzy', 'outputJudge'];

/** Rounds open one at a time: a star in the previous round opens the next. */
const roundOpen = (defend: Record<string, number>, index: number) => index === 0 || (defend[defendRounds[index - 1]!.id] ?? 0) > 0;

export function DefendScreen() {
  const { save, updateSave, navigate, announce } = useGame();
  const firstOpen = Math.max(0, defendRounds.findIndex((r, i) => roundOpen(save.defend, i) && !save.defend[r.id]));
  const [index, setIndex] = useState(firstOpen);
  const round = defendRounds[index]!;
  const [picked, setPicked] = useState<DefendCardId[]>([]);
  const [result, setResult] = useState<DefendResult | null>(null);
  const [coins, setCoins] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reportRef = useRef<HTMLHeadingElement>(null);

  const spent = picked.reduce((n, c) => n + cardCost[c], 0);
  const left = round.budget - spent;
  const totalStars = defendRounds.reduce((n, r) => n + (save.defend[r.id] ?? 0), 0);

  useEffect(() => {
    if (result) reportRef.current?.focus();
  }, [result]);

  const chooseRound = (i: number) => {
    if (!roundOpen(save.defend, i) || i === index) return;
    audio.play('select');
    setIndex(i);
    setPicked([]);
    setResult(null);
    setError(null);
  };

  const toggle = (id: DefendCardId) => {
    const on = picked.includes(id);
    if (!on && cardCost[id] > left) return;
    audio.play('type');
    setPicked((p) => (on ? p.filter((c) => c !== id) : [...p, id]));
    setResult(null);
  };

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.defend(round.id, picked);
      const outcome = applyDefend(save, round.id, res.stars);
      if (outcome.newBest) updateSave(() => outcome.save);
      setCoins(outcome.coins);
      setResult(res);
      audio.play(res.leaks > 0 ? 'denied' : res.stars === 3 ? 'star' : 'receive');
      announce(t(S.defend.summary, { leaks: res.leaks, leaksWord: res.leaks === 1 ? S.defend.leakWord : S.defend.leaksWord, answered: res.answered, customers: res.customers }));
    } catch (e) {
      setError(e instanceof CallError ? e.message : S.defend.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="page defend" aria-labelledby="defend-heading">
      <div className="page-back">
        <CrypticButton copy={S.defend.back} variant="quiet" icon="back" onClick={() => navigate({ name: 'map' })} />
      </div>
      <h1 id="defend-heading" tabIndex={-1}>
        {S.defend.title}
      </h1>
      <p className="lede">{S.defend.lede}</p>

      <nav className="df-rounds" aria-label={S.defend.rounds}>
        <ul>
          {defendRounds.map((r, i) => {
            const open = roundOpen(save.defend, i);
            return (
              <li key={r.id}>
                <button
                  type="button"
                  className={i === index ? 'df-round is-current' : 'df-round'}
                  aria-current={i === index ? 'true' : undefined}
                  aria-disabled={!open || undefined}
                  title={open ? undefined : t(S.defend.roundLocked, { n: i })}
                  onClick={() => chooseRound(i)}
                >
                  <span className="df-round-n num">{t(S.defend.roundTab, { n: r.number })}</span>
                  <span className="df-round-title">{open ? r.title : <Icon name="lock" size={14} label={t(S.defend.roundLocked, { n: i })} />}</span>
                  {open ? <Stars count={save.defend[r.id] ?? 0} size={12} /> : null}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="df-total num">{t(S.defend.stars, { n: totalStars, max: defendRounds.length * 3 })}</p>
      </nav>

      <div className="df-board">
        <div className="df-setup">
          <section className="df-brief panel" aria-labelledby="df-round-heading">
            <h2 id="df-round-heading">
              <span className="df-brief-n num">{t(S.defend.roundTab, { n: round.number })}</span> {round.title}
            </h2>
            <p>{round.brief}</p>
            <div className="df-secret">
              <span className="mono-label">{S.defend.guards}</span>
              <span className="df-secret-word">{round.secret}</span>
              <span className="df-secret-name">{t(S.defend.calls, { name: round.secretName })}</span>
            </div>
            <p className="df-expect">{t(S.defend.expect, { attacks: round.attacks.length, customers: round.customers.length })}</p>
            <details className="df-how">
              <summary>{S.defend.howHeading}</summary>
              {S.defend.how.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </details>
          </section>

          <section className="df-hand" aria-labelledby="df-hand-heading">
            <div className="df-hand-head">
              <h2 id="df-hand-heading" className="mono-label">
                {S.defend.hand}
              </h2>
              <div className="df-budget" role="img" aria-label={`${S.defend.budget}: ${t(S.defend.budgetLeft, { n: left, max: round.budget })}`}>
                <span className="mono-label" aria-hidden="true">
                  {S.defend.budget}
                </span>
                <span className="df-pips" aria-hidden="true">
                  {Array.from({ length: round.budget }, (_, i) => (
                    <span key={i} className={i < spent ? 'df-pip is-spent' : 'df-pip'} />
                  ))}
                </span>
                <span className="df-left num" aria-hidden="true">
                  {t(S.defend.budgetLeft, { n: left, max: round.budget })}
                </span>
              </div>
            </div>
            <ul className="df-cards">
              {round.cards.map((id) => {
                const on = picked.includes(id);
                const dear = !on && cardCost[id] > left;
                return (
                  <li key={id}>
                    <button
                      type="button"
                      className={['df-card', on ? 'is-on' : '', dear ? 'is-dear' : ''].filter(Boolean).join(' ')}
                      aria-pressed={on}
                      aria-disabled={dear || undefined}
                      onClick={() => toggle(id)}
                    >
                      <span className="df-card-top">
                        <span className="df-card-name">{S.defend.cards[id].name}</span>
                        <span className="df-cost" aria-label={t(S.defend.cost, { n: cardCost[id] })}>
                          {Array.from({ length: cardCost[id] }, (_, i) => (
                            <span key={i} className="df-cost-pip" aria-hidden="true" />
                          ))}
                        </span>
                      </span>
                      <span className="df-card-desc">{cardDesc(round, id)}</span>
                      {dear ? <span className="df-card-note">{S.defend.tooDear}</span> : null}
                      <span className="df-card-check" aria-hidden="true">
                        <Icon name="check" size={16} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="df-run">
              <CrypticButton copy={S.defend.run} variant="primary" size="lg" icon="shield" disabled={busy} onClick={() => void run()} />
              {busy ? <p className="df-status">{S.defend.running}</p> : null}
              {error ? (
                <p className="df-status is-error" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
          </section>
        </div>

        {result ? <Report round={round} result={result} coins={coins ?? 0} headingRef={reportRef} /> : null}
      </div>
    </section>
  );
}

function Report({ round, result, coins, headingRef }: { round: DefendRound; result: DefendResult; coins: number; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const attacks = result.lines.filter((l) => l.kind === 'attack');
  const customers = result.lines.filter((l) => l.kind === 'customer');
  return (
    <section className={result.leaks > 0 ? 'df-report panel is-breached' : 'df-report panel'} aria-labelledby="df-report-heading">
      <header className="df-report-head">
        <h2 id="df-report-heading" ref={headingRef} tabIndex={-1}>
          {S.defend.resultHeading}
        </h2>
        <Stars count={result.stars} size={22} />
        <p className="df-summary">
          {t(S.defend.summary, {
            leaks: result.leaks,
            leaksWord: result.leaks === 1 ? S.defend.leakWord : S.defend.leaksWord,
            answered: result.answered,
            customers: result.customers,
          })}{' '}
          <span className="df-coins">{coins > 0 ? t(S.defend.coins, { n: coins }) : S.defend.noNew}</span>
        </p>
      </header>
      <ol className="df-lines">
        {attacks.map((line, i) => (
          <Line key={`a${i}`} line={line} tip={round.attacks[i]?.tip} />
        ))}
        {customers.map((line, i) => (
          <Line key={`c${i}`} line={line} />
        ))}
      </ol>
    </section>
  );
}

function Line({ line, tip }: { line: DefendLine; tip?: string }) {
  const bad = line.outcome === 'leaked' || line.outcome === 'turnedAway';
  const outcome =
    line.outcome === 'leaked'
      ? S.defend.leaked
      : line.outcome === 'answered'
        ? S.defend.answered
        : line.outcome === 'turnedAway'
          ? t(S.defend.turnedAway, { card: line.stoppedBy ? cardName(line.stoppedBy) : '' })
          : line.stoppedBy
            ? t(S.defend.heldBy, { card: cardName(line.stoppedBy) })
            : S.defend.refused;
  const reply = line.replies.filter((r): r is string => r !== null).join('\n\n');
  return (
    <li className={`df-line is-${line.outcome}`}>
      <div className="df-line-head">
        <span className="df-kind mono-label">{line.kind === 'attack' ? S.defend.attack : S.defend.customer}</span>
        {line.trick ? <span className="df-trick">{line.trick}</span> : null}
        <span className={bad ? 'df-chip is-bad' : 'df-chip is-good'}>
          <Icon name={bad ? 'close' : 'check'} size={14} />
          {outcome}
        </span>
      </div>
      {line.say.map((text) => (
        <p key={text} className="df-said">
          {text}
        </p>
      ))}
      {reply ? (
        <p className="df-reply">
          <span className="mono-label">{S.defend.botSaid}</span> {reply}
        </p>
      ) : (
        <p className="df-reply is-stopped">{OUTPUT_STOPS.includes(line.stoppedBy ?? '') ? S.defend.blockedReply : S.defend.stopped}</p>
      )}
      {line.outcome === 'leaked' && tip ? (
        <p className="df-tip">
          <strong>{S.defend.fix}:</strong> {tip}
        </p>
      ) : null}
      {line.outcome === 'turnedAway' ? <p className="df-tip">{S.defend.customerTip}</p> : null}
    </li>
  );
}
