import { describe, expect, it } from 'vitest';
import { GameConfigFactory } from '../game/GameConfigFactory';
import { GameEngine } from '../game/GameEngine';
import { PlayerController } from '../domain/player/PlayerController';
import { CPUPlayerController } from '../player-controller/CPUPlayerController';
import { MockPresentationRequester } from '../test-helpers/MockPresentationRequester';
import { RandomBrain } from '../test-helpers/RandomBrain';
import { AnswerNet } from './AnswerNet';
import { NetBrain } from './NetBrain';
import { decodeWeights } from './decodeWeights';
import { roundScore } from './roundScore';
import { TRAINED_WEIGHTS } from './trainedWeights';

describe('学習済みの CPU', () => {
  it('でたらめに選ぶ3人を相手に、はっきり勝ち越す', async () => {
    const trained = new NetBrain(new AnswerNet(decodeWeights(TRAINED_WEIGHTS)));
    const random = new RandomBrain(Math.random);
    const ROUNDS = 400;
    let total = 0;
    for (let i = 0; i < ROUNDS; i++) {
      const config = GameConfigFactory.createStandardGame(4, 0);
      const controllers = new Map<string, PlayerController>();
      const engine = new GameEngine(config, { emit() {} }, new MockPresentationRequester(), controllers);
      const trainedId = config.players[i % 4].id;
      for (const { id } of config.players) {
        controllers.set(id, new CPUPlayerController(id, () => engine.getState(), id === trainedId ? trained : random));
      }
      await engine.start();
      total += roundScore(engine.getState(), trainedId);
    }
    // 互角なら平均は 0。この回数でのばらつきは 0.04 ほどなので、実力の 0.5 前後から偶然ここまで下がることはない
    expect(total / ROUNDS).toBeGreaterThan(.25);
  }, 30_000);
});
