import { describe, it, expect } from 'vitest';
import { ResultPhase } from './ResultPhase';
import { createGameState, GameState } from '../domain/game/GameState';
import { DEFAULT_RULE_SETTINGS, RuleSettings } from '../domain/game/RuleSettings';
import { createPlayer, PlayerType } from '../domain/player/Player';
import { PlayerRank } from '../domain/player/PlayerRank';

const { DAIFUGO, FUGO, HINMIN, DAIHINMIN } = PlayerRank;

/** 前回 a, b, c, d の順に上がった4人が、今回 finishOrder の順に上がった状態 */
function createFinishedState(finishOrder: string, rules: Partial<RuleSettings>): GameState {
  const players = ['a', 'b', 'c', 'd'].map(id => createPlayer(id, id, PlayerType.CPU));
  const gameState = createGameState(players, {
    ...DEFAULT_RULE_SETTINGS, cityFall: false, gekokujou: false, kyoOchi: false, fuOchi: false, ...rules,
  });
  players.forEach((player, i) => {
    player.rank = [DAIFUGO, FUGO, HINMIN, DAIHINMIN][i];
    player.finishPosition = finishOrder.indexOf(player.id) + 1;
  });
  return Object.assign(gameState, { previousDaifugoId: 'a', previousFugoId: 'b', previousDaihinminId: 'd' });
}

describe('ResultPhase', () => {
  it.each<[string, Partial<RuleSettings>, string, PlayerRank[]]>([
    ['上がった順に階級が決まる', {}, 'bacd', [FUGO, DAIFUGO, HINMIN, DAIHINMIN]],
    ['都落ち: 1位を逃した大富豪は大貧民になる', { cityFall: true }, 'bacd', [DAIHINMIN, DAIFUGO, FUGO, HINMIN]],
    ['府落ち: 都落ちのとき、2位でない富豪は貧民になる', { cityFall: true, fuOchi: true }, 'cdba', [DAIHINMIN, HINMIN, DAIFUGO, FUGO]],
    ['京落ち: 大富豪が続けて1位になると、富豪は大貧民になる', { kyoOchi: true }, 'abcd', [DAIFUGO, DAIHINMIN, FUGO, HINMIN]],
    ['下剋上: 大貧民が1位になると、全員の階級が前回の逆になる', { gekokujou: true }, 'dabc', [DAIHINMIN, HINMIN, FUGO, DAIFUGO]],
  ])('%s', async (_name, rules, finishOrder, expected) => {
    const gameState = createFinishedState(finishOrder, rules);
    await new ResultPhase().enter(gameState);
    expect(gameState.players.map(p => p.rank)).toEqual(expected);
  });
});
