import { expect } from 'vitest';
import { GameEngine } from '../../core/game/GameEngine';
import { GameConfigFactory } from '../../core/game/GameConfigFactory';
import { CardFactory } from '../../core/domain/card/Card';
import { fieldGetAllCards } from '../../core/domain/game/Field';
import { GameState } from '../../core/domain/game/GameState';
import { nextRandom } from '../../core/domain/game/Random';
import { RuleSettings } from '../../core/domain/game/RuleSettings';
import { PlayerController } from '../../core/domain/player/PlayerController';
import { SyncPlayerController } from '../../core/player-controller/SyncPlayerController';
import { MockPresentationRequester } from '../../core/test-helpers/MockPresentationRequester';
import { CPUPlayerController } from '../../core/player-controller/CPUPlayerController';
import { RandomBrain } from '../../core/test-helpers/RandomBrain';
import { EventBus } from '../services/EventBus';

const DECK_IDS = CardFactory.createDeck().map(c => c.id).sort();
const MAX_TURNS_PER_ROUND = 2000;
/** CPU だけが参加する、seed から再現できるゲームを作る */
export function createSimulation(playerCount: number, rules: RuleSettings, seed: number) {
  const eventBus = new EventBus();
  const controllers = new Map<string, PlayerController>();
  const config = { ...GameConfigFactory.createStandardGame(playerCount, 0, '', rules), seed };
  const engine = new GameEngine(config, eventBus, new MockPresentationRequester(), controllers);
  // ゲーム側の乱数と混ざらないように、CPU の選択には別の乱数列を使う
  const cpuRandom = { rngState: seed ^ 0x5bd1e995 } as GameState;
  for (const { id } of config.players) {
    const cpu = new CPUPlayerController(id, () => engine.getState(), new RandomBrain(() => nextRandom(cpuRandom)));
    controllers.set(id, new SyncPlayerController(cpu, action => eventBus.emit('player:action', { playerId: id, action })));
  }
  return { engine, eventBus };
}

function expectConsistent(state: GameState): void {
  const ids = [
    ...state.players.flatMap(p => p.hand.cards),
    ...fieldGetAllCards(state.field),
    ...state.discardPile,
    ...state.excludedCards,
    ...state.blindCards,
  ].map(c => c.id).sort();
  expect(ids).toEqual(DECK_IDS);
  expect(state.players.filter(p => !p.isFinished && p.hand.cards.length === 0)).toEqual([]);
  const positions = state.players.flatMap(p => p.finishPosition ?? []);
  expect(new Set(positions).size).toBe(positions.length);
}

/** CPU だけで通しプレイし、毎ターン、カードの増減や順位の重複がないことを確かめる */
export async function playRounds(playerCount: number, rules: RuleSettings, seed: number, rounds: number): Promise<void> {
  const { engine, eventBus } = createSimulation(playerCount, rules, seed);
  let turns = 0;
  let failure: unknown = null;
  eventBus.on('turn:completed', () => {
    turns++;
    try {
      expectConsistent(engine.getState());
      if (turns > MAX_TURNS_PER_ROUND) throw new Error('ラウンドが終わらない');
    } catch (error) {
      failure ??= error;
      engine.stop();
    }
  });
  for (let round = 1; round <= rounds; round++) {
    turns = 0;
    await (round === 1 ? engine.start() : engine.startNextRound());
    if (failure) throw failure;
    const state = engine.getState();
    expect(state.round).toBe(round);
    expect(state.players.map(p => p.finishPosition).sort()).toEqual(state.players.map((_, i) => i + 1));
    expect(state.players.every(p => p.rank !== null)).toBe(true);
  }
}

