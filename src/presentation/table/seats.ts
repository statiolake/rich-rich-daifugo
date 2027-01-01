import { GameState } from '../../core/domain/game/GameState';

/** 自分が必ず手前の席（0番）になるように数えた席の番号。席は手前から時計回りで、観戦のときは最初の人が手前に座る */
export function seatIndexOf(gameState: GameState, playerIndex: number, localPlayerId: string | null): number {
  const { players } = gameState;
  const localIndex = Math.max(0, players.findIndex(p => p.id === localPlayerId));
  return (playerIndex - localIndex + players.length) % players.length;
}

/** プレイヤーの ID から席の番号を引く表 */
export function seatsByPlayer(gameState: GameState, localPlayerId: string | null): Map<string, number> {
  return new Map(gameState.players.map((p, i) => [p.id, seatIndexOf(gameState, i, localPlayerId)]));
}
