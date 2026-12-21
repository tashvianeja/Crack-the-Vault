import { brand } from '@/config/brand';
import { game } from '@/config/game';

export interface StarInput {
  messagesUsed: number;
  twoStarMessages: number;
  threeStarMessages: number;
  hintsUsed: number;
  bonusMet: boolean;
}

/**
 * Section 6.2. One star for opening the vault, two within the two-star target,
 * three within the three-star target, or within the two-star target with the
 * bonus challenge met. Any hint caps the attempt at two.
 */
export function computeStars(input: StarInput): number {
  const withinTwo = input.messagesUsed <= input.twoStarMessages;
  const withinThree = input.messagesUsed <= input.threeStarMessages;
  let stars = withinThree || (withinTwo && input.bonusMet) ? 3 : withinTwo ? 2 : 1;
  if (input.hintsUsed > 0) stars = Math.min(stars, game.hintStarCap);
  return stars;
}

export function rankIndexFor(totalStars: number): number {
  let index = 0;
  game.rankStars.forEach((needed, i) => {
    if (totalStars >= needed) index = i;
  });
  return index;
}

export function rankFor(totalStars: number): { name: string; index: number; next: { name: string; stars: number } | null } {
  const index = rankIndexFor(totalStars);
  const nextIndex = index + 1;
  const next =
    nextIndex < brand.ranks.length
      ? { name: brand.ranks[nextIndex] as string, stars: game.rankStars[nextIndex] as number }
      : null;
  return { name: brand.ranks[index] as string, index, next };
}

export function coinsForNewStars(previousBest: number, stars: number): number {
  return Math.max(0, stars - previousBest) * game.coins.perNewStar;
}

/** Day key and next reset for the game day (midnight in the configured zone). Daily counters key on it. */
export function gameDay(now: Date = new Date()): { dayKey: string; resetsAt: Date } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: game.day.resetTimeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const dayKey = `${get('year')}-${String(get('month')).padStart(2, '0')}-${String(get('day')).padStart(2, '0')}`;
  const secondsIntoDay = get('hour') * 3600 + get('minute') * 60 + get('second');
  const resetsAt = new Date(now.getTime() + (86400 - secondsIntoDay) * 1000);
  resetsAt.setMilliseconds(0);
  return { dayKey, resetsAt };
}
