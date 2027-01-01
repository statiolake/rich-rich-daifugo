import { describe, expect, it } from 'vitest';
import { seatsToNextTurn } from './seats';

describe('seatsToNextTurn', () => {
  it('手番の回る向きに数える', () => {
    expect(seatsToNextTurn(3, 0, false, false)).toBe(1);
    expect(seatsToNextTurn(0, 3, true, false)).toBe(1);
  });

  it('飛ばされた人の席も通る', () => {
    expect(seatsToNextTurn(1, 3, false, true)).toBe(2);
    expect(seatsToNextTurn(1, 3, true, true)).toBe(2);
  });

  it('同じ席のままなら、誰かを飛ばして戻ってきたときだけ一周する', () => {
    expect(seatsToNextTurn(2, 2, false, false)).toBe(0);
    expect(seatsToNextTurn(2, 2, false, true)).toBe(4);
  });
});
