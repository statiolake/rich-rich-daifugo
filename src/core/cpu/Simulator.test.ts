import { describe, expect, it } from 'vitest';
import { createSimulation } from '../../application/test-helpers/simulation';
import { DEFAULT_RULE_SETTINGS } from '../domain/game/RuleSettings';
import { GameState, cloneGameState } from '../domain/game/GameState';
import { PlayerActionEvent } from '../domain/player/CoreAction';
import { RandomBrain } from '../test-helpers/RandomBrain';
import { Simulator } from './Simulator';

describe('Simulator', () => {
  it('ラウンドのどの選択の場面からも、続きを最後まで試せる', async () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { engine, eventBus } = createSimulation(4, DEFAULT_RULE_SETTINGS, seed);
      let roundStart: GameState | null = null;
      let actions: PlayerActionEvent[] = [];
      eventBus.on('round:started', ({ gameState }: { gameState: GameState }) => {
        roundStart = cloneGameState(gameState);
        actions = [];
      });
      eventBus.on('player:action', (event: PlayerActionEvent) => actions.push(event));
      // 交換や階級に関わる問いも通るように、2ラウンド目を調べる
      await engine.start();
      await engine.startNextRound();

      for (let i = 0; i < actions.length; i++) {
        const { playerId, action } = actions[i];
        const situation = { roundStart: roundStart!, actions: actions.slice(0, i), playerId };
        const simulator = await Simulator.create(situation, new RandomBrain(Math.random));
        const score = await simulator.simulate(action, i);
        expect(Math.abs(score)).toBeLessThanOrEqual(1);
      }
    }
  }, 60_000);
});
