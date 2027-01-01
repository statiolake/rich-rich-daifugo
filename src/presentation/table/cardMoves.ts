import { CardZone, CardZones } from './cardZones';

/** 動きの種類。見せ方（軌道・音・着地の演出）を決める */
export type CardMoveKind = 'deal' | 'play' | 'sweep' | 'pass' | 'draw' | 'gather' | 'burn';

export interface CardMove {
  cardId: string;
  kind: CardMoveKind;
  delayMs: number;
  durationMs: number;
}

export interface CardMovePlan {
  moves: CardMove[];
  /** 動き終わって、結果を目で追えるまでの時間 */
  totalMs: number;
}

interface Timing {
  durationMs: number;
  /** 同じ種類の動きを1枚ごとにずらす時間 */
  staggerMs: number;
  /** 動き終わってから次に進むまでの間 */
  holdMs: number;
}

const TIMINGS: Record<CardMoveKind, Timing> = {
  deal: { durationMs: 420, staggerMs: 26, holdMs: 250 },
  play: { durationMs: 380, staggerMs: 45, holdMs: 320 },
  sweep: { durationMs: 420, staggerMs: 14, holdMs: 80 },
  pass: { durationMs: 560, staggerMs: 70, holdMs: 200 },
  draw: { durationMs: 560, staggerMs: 70, holdMs: 200 },
  gather: { durationMs: 480, staggerMs: 7, holdMs: 120 },
  burn: { durationMs: 700, staggerMs: 40, holdMs: 80 },
};

/**
 * 前の置き場所から今の置き場所までの動きを決める。
 * 同じ手札や場の中で並びが変わっただけのカードは含まない。
 * @param previous まだ卓に出ていなければ null。すべてのカードが宙から集まる
 */
export function planCardMoves(previous: CardZones | null, next: CardZones): CardMovePlan {
  const moved = [...next].flatMap(([cardId, zone]) => {
    const from = previous?.get(cardId);
    return !from || placeOf(from) !== placeOf(zone) ? [{ cardId, zone, kind: kindOf(from, zone) }] : [];
  });
  // 手札の並びで配ると、1人ずつ1枚という配る順になる
  moved.sort((a, b) => orderOf(a.zone) - orderOf(b.zone));

  const counts = new Map<CardMoveKind, number>();
  let totalMs = 0;
  const moves = moved.map(({ cardId, kind }) => {
    const { durationMs, staggerMs, holdMs } = TIMINGS[kind];
    const nth = counts.get(kind) ?? 0;
    counts.set(kind, nth + 1);
    const delayMs = nth * staggerMs;
    totalMs = Math.max(totalMs, delayMs + durationMs + holdMs);
    return { cardId, kind, delayMs, durationMs };
  });
  return { moves, totalMs };
}

function placeOf(zone: CardZone): string {
  return zone.kind === 'hand' ? `hand:${zone.playerId}` : zone.kind;
}

function orderOf(zone: CardZone): number {
  return zone.kind === 'removed' ? 0 : zone.index;
}

function kindOf(from: CardZone | undefined, to: CardZone): CardMoveKind {
  switch (to.kind) {
    case 'hand': return from?.kind === 'deck' ? 'deal' : from?.kind === 'hand' ? 'pass' : 'draw';
    case 'field': return 'play';
    case 'discard': return 'sweep';
    case 'deck': return 'gather';
    case 'removed': return 'burn';
  }
}
