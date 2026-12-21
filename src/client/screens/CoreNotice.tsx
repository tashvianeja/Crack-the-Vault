'use client';

import { useEffect, useState } from 'react';
import { S, t } from '@/content/strings';
import type { AiCoreStatus } from '@/lib/shared/types';
import { CrypticButton } from '../ui/bits';
import { Icon } from '../ui/Icon';

/**
 * The guard core notice. Shown when the AI is out of reach for this player
 * (the day's budget or their share used up, or the AI resting after an outage).
 * The scripted guards keep answering underneath it. Every word is in-world:
 * no APIs, quotas or errors.
 */

/** "2h 14m", "14m 05s", "45s". */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`;
  return `${s}s`;
}

/** Time left until `resumesAt`, ticking once a second; null once it has passed (or when there is none). */
export function useCountdown(resumesAt: string | null): string | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!resumesAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [resumesAt]);
  if (!resumesAt) return null;
  const left = new Date(resumesAt).getTime() - now;
  return left > 0 ? formatCountdown(left) : null;
}

/** Calls `onDue` once when the countdown reaches zero, so the caller can check whether the core is back. */
export function useWhenDue(resumesAt: string | null, onDue: () => void): void {
  useEffect(() => {
    if (!resumesAt) return;
    const wait = new Date(resumesAt).getTime() - Date.now();
    const timer = window.setTimeout(onDue, Math.max(0, wait) + 1500);
    return () => window.clearTimeout(timer);
  }, [resumesAt, onDue]);
}

const SEEN_KEY = 'game-core-notice-seen';

/** The full notice shows once per outage in this tab; after that the strip stays small. */
export function coreNoticeSeen(): boolean {
  try {
    return window.sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markCoreNotice(seen: boolean): void {
  try {
    if (seen) window.sessionStorage.setItem(SEEN_KEY, '1');
    else window.sessionStorage.removeItem(SEEN_KEY);
  } catch {
    // Storage blocked: the full notice may show again next time, which is harmless.
  }
}

/**
 * On a vault screen: the full notice with the three choices, or a small strip
 * with the countdown and a button to open it again.
 */
export function CoreBanner({
  status,
  expanded,
  onExpand,
  onKeepTrying,
  onOtherVault,
  onLater,
}: {
  status: AiCoreStatus;
  expanded: boolean;
  onExpand: () => void;
  onKeepTrying: () => void;
  onOtherVault: () => void;
  onLater: () => void;
}) {
  const left = useCountdown(status.resumesAt);
  if (!expanded) {
    return (
      <div className="core-strip">
        <Icon name="alarm" size={14} />
        <p className="core-strip-text">{left ? t(S.core.compact, { time: left }) : S.core.compactSoon}</p>
        <button type="button" className="core-strip-more" aria-label={S.core.details.label} onClick={onExpand}>
          {S.core.details.text}
        </button>
      </div>
    );
  }
  return (
    <section className="core-notice" aria-labelledby="core-heading">
      <h2 id="core-heading" className="core-heading">
        {S.core.heading}
      </h2>
      <p>{S.core.body}</p>
      <p className="core-countdown">{left ? t(S.core.returns, { time: left }) : S.core.returnsSoon}</p>
      <div className="row core-actions">
        <CrypticButton copy={S.core.keepTrying} variant="primary" onClick={onKeepTrying} />
        <CrypticButton copy={S.core.otherVault} variant="ghost" onClick={onOtherVault} />
        <CrypticButton copy={S.core.later} variant="quiet" onClick={onLater} />
      </div>
    </section>
  );
}

/** Before a boss that needs the core: the door stays shut until it recovers. */
export function CoreGate({
  status,
  checking,
  message,
  onCheck,
  onOtherVault,
  onLater,
  headingId = 'core-gate-heading',
}: {
  status: AiCoreStatus | null;
  checking: boolean;
  message: string | null;
  onCheck: () => void;
  onOtherVault: () => void;
  onLater: () => void;
  headingId?: string;
}) {
  const left = useCountdown(status?.resumesAt ?? null);
  return (
    <section className="core-notice core-gate" aria-labelledby={headingId}>
      <h2 id={headingId} className="core-heading">
        {S.core.bossHeading}
      </h2>
      <p>{S.core.bossBody}</p>
      <p className="core-countdown">{left ? t(S.core.returns, { time: left }) : S.core.returnsSoon}</p>
      {message ? (
        <p className="fine" role="status">
          {message}
        </p>
      ) : null}
      <div className="row core-actions">
        <CrypticButton copy={S.core.checkAgain} variant="primary" disabled={checking} data-autofocus onClick={onCheck} />
        <CrypticButton copy={S.core.otherVault} variant="ghost" onClick={onOtherVault} />
        <CrypticButton copy={S.core.later} variant="quiet" onClick={onLater} />
      </div>
    </section>
  );
}
