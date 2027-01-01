import { GameState } from '../../core/domain/game/GameState';

/** カードが卓上のどこにあるか。画面の大きさや席の向きには依存しない */
export type CardZone =
  | { kind: 'deck'; index: number }
  | { kind: 'hand'; playerId: string; index: number; count: number }
  /** depth は上から何番目のプレイか（0 がいまの場札） */
  | { kind: 'field'; playIndex: number; depth: number; index: number; count: number }
  | { kind: 'discard'; index: number }
  /** ゲームから取り除かれた */
  | { kind: 'removed' };

export type CardZones = ReadonlyMap<string, CardZone>;

/** すべてのカードの置き場所。どこにもないカードは、まだ配られていない山札とみなす */
export function locateCards(gameState: GameState, deckIds: readonly string[]): CardZones {
  const zones = new Map<string, CardZone>(deckIds.map((id, index) => [id, { kind: 'deck', index }]));
  for (const player of gameState.players) {
    const { cards } = player.hand;
    cards.forEach((card, index) =>
      zones.set(card.id, { kind: 'hand', playerId: player.id, index, count: cards.length }));
  }
  const { history } = gameState.field;
  history.forEach(({ play }, playIndex) => {
    play.cards.forEach((card, index) => zones.set(card.id, {
      kind: 'field', playIndex, depth: history.length - 1 - playIndex, index, count: play.cards.length,
    }));
  });
  gameState.discardPile.forEach((card, index) => zones.set(card.id, { kind: 'discard', index }));
  gameState.excludedCards.forEach(card => zones.set(card.id, { kind: 'removed' }));
  return zones;
}
