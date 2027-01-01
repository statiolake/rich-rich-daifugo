import { describe, expect, it } from 'vitest';
import { planCardMoves } from './cardMoves';
import { CardZone, CardZones } from './cardZones';

const zones = (entries: Record<string, CardZone>): CardZones => new Map(Object.entries(entries));
const hand = (playerId: string, index: number, count: number): CardZone => ({ kind: 'hand', playerId, index, count });

describe('planCardMoves', () => {
  it('手札の中で詰めただけのカードは動きに含めない', () => {
    const { moves } = planCardMoves(
      zones({ a: hand('p1', 0, 2), b: hand('p1', 1, 2) }),
      zones({ a: { kind: 'field', playIndex: 0, depth: 0, index: 0, count: 1 }, b: hand('p1', 0, 1) })
    );
    expect(moves.map(m => [m.cardId, m.kind])).toEqual([['a', 'play']]);
  });

  it('山札からは、1人に1枚ずつ順に配る', () => {
    const { moves } = planCardMoves(
      zones({ a: { kind: 'deck', index: 0 }, b: { kind: 'deck', index: 1 }, c: { kind: 'deck', index: 2 }, d: { kind: 'deck', index: 3 } }),
      zones({ a: hand('p1', 0, 2), b: hand('p1', 1, 2), c: hand('p2', 0, 2), d: hand('p2', 1, 2) })
    );
    expect(moves.map(m => m.cardId)).toEqual(['a', 'c', 'b', 'd']);
    expect(moves.every((m, i) => i === 0 || m.delayMs > moves[i - 1].delayMs)).toBe(true);
  });

  it('他の人の手札に移ったカードは、渡す動きになる', () => {
    const { moves } = planCardMoves(zones({ a: hand('p1', 0, 1) }), zones({ a: hand('p2', 0, 1) }));
    expect(moves[0].kind).toBe('pass');
  });

  it('最後のカードが動き終わるまで待つ', () => {
    const { moves, totalMs } = planCardMoves(
      zones({ a: hand('p1', 0, 2), b: hand('p1', 1, 2) }),
      zones({ a: { kind: 'discard', index: 0 }, b: { kind: 'discard', index: 1 } })
    );
    expect(totalMs).toBeGreaterThanOrEqual(Math.max(...moves.map(m => m.delayMs + m.durationMs)));
  });

  it('ゲームの始まりでは、宙のカードが山札に集まるまで待つ', () => {
    const { moves, totalMs } = planCardMoves(null, zones({ a: { kind: 'deck', index: 0 }, b: { kind: 'deck', index: 1 } }));
    expect(moves.map(m => m.kind)).toEqual(['gather', 'gather']);
    expect(totalMs).toBeGreaterThanOrEqual(Math.max(...moves.map(m => m.delayMs + m.durationMs)));
  });

  it('何も動かなければ待たない', () => {
    const same = zones({ a: hand('p1', 0, 1) });
    expect(planCardMoves(same, same)).toEqual({ moves: [], totalMs: 0 });
  });
});
