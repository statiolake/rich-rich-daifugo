import { GameState } from '../../core/domain/game/GameState';

/** 卓を囲む席の数 */
const SEAT_COUNT = 4;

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

/**
 * 手番が from の席から to の席へ移るまでに進む席の数。手番の回る向きに数える。
 * @param hasSkipped 誰かを飛ばしたか。同じ席に戻ったとき、一周したのか動いていないのかを区別する
 */
export function seatsToNextTurn(from: number, to: number, isReversed: boolean, hasSkipped: boolean): number {
  const distance = ((to - from) * (isReversed ? -1 : 1) + SEAT_COUNT) % SEAT_COUNT;
  return distance === 0 && hasSkipped ? SEAT_COUNT : distance;
}
