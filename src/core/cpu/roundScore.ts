import { GameState } from '../domain/game/GameState';
import { PlayerRank } from '../domain/player/PlayerRank';

const RANK_SCORES: Record<PlayerRank, number> = {
  [PlayerRank.DAIFUGO]: 1,
  [PlayerRank.FUGO]: 1 / 3,
  [PlayerRank.HEIMIN]: 0,
  [PlayerRank.HINMIN]: -1 / 3,
  [PlayerRank.DAIHINMIN]: -1,
};

/** 終わったラウンドの成績。大富豪なら1、大貧民なら-1 */
export function roundScore(gameState: GameState, playerId: string): number {
  return RANK_SCORES[gameState.players.find(p => p.id === playerId)!.rank!];
}
