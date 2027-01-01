import { describe, expect, it } from 'vitest';
import { createGameState } from '../domain/game/GameState';
import { CoreAction } from '../domain/player/CoreAction';
import { SimulationPool } from './SimulationPool';
import { Situation } from './Situation';
import { RatedAnswer, searchAnswer } from './searchAnswer';

const SITUATION: Situation = { roundStart: createGameState([]), actions: [], playerId: 'me' };

const rate = (count: number, prior: (value: number) => number): RatedAnswer[] =>
  Array.from({ length: count }, (_, value) => ({ action: { type: 'COUNTDOWN_VALUE', value }, prior: prior(value) }));

/** 答えごとに決まった成績に、配り方ごとのばらつきを足して返す */
function createPool(scoreOf: (action: CoreAction) => number): SimulationPool {
  return {
    simulate: async (_situation, answers) => Array.from({ length: 50 }, (_, deal) =>
      answers.map((answer, i) => scoreOf(answer) + Math.sin(deal * 7 + i * 3) * .3)),
  };
}

describe('searchAnswer', () => {
  it('見込みが低くても、試した成績がいちばんよい答えを選ぶ', async () => {
    const pool = createPool(action => action.type === 'COUNTDOWN_VALUE' && action.value === 9 ? .8 : 0);
    const chosen = await searchAnswer(SITUATION, rate(10, value => -value / 10), pool, 100);
    expect(chosen).toEqual({ type: 'COUNTDOWN_VALUE', value: 9 });
  });

  it('差がはっきりしたら、残りの時間を使わずに決める', async () => {
    let calls = 0;
    const pool = createPool(action => action.type === 'COUNTDOWN_VALUE' && action.value === 3 ? 5 : 0);
    await searchAnswer(SITUATION, rate(16, () => 0), {
      simulate: (...args) => {
        calls++;
        return pool.simulate(...args);
      },
    }, 100);
    expect(calls).toBe(1);
  });
});
