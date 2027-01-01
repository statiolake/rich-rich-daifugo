import { Card, RANKS } from '../domain/card/Card';
import { fieldGetAllCards } from '../domain/game/Field';
import { GameState } from '../domain/game/GameState';
import { shuffled } from '../domain/game/Random';
import { sortHand } from '../rules/strength/CardStrength';

const NINE = RANKS.indexOf('9');

/**
 * playerId の人に見えていないカードを混ぜて配り直し、このあとの乱数も入れ替える
 *
 * 見えていることとは矛盾しない、ありえた別の状態になる。
 *
 * @param seenIds playerId の人が、どこにあるか知っているカード
 */
export function reshuffleHiddenCards(
  gameState: GameState, playerId: string, seenIds: ReadonlySet<string>, seed: number
): void {
  gameState.rngState = seed;
  const { players, blindCards, trumpRank, excludedCards, discardPile, field } = gameState;
  const visible = new Set([...seenIds, ...discardPile.map(c => c.id), ...fieldGetAllCards(field).map(c => c.id)]);
  // 伏せた札の先頭は、数字を公開した切り札
  if (trumpRank && blindCards.length > 0) visible.add(blindCards[0].id);
  for (const card of players.find(p => p.id === playerId)!.hand.cards) visible.add(card.id);

  const others = players.filter(p => p.id !== playerId);
  const isHidden = (card: Card): boolean => !visible.has(card.id);
  // 混ぜる前の並びを揃えて、本当の持ち主が結果に影響しないようにする
  const hidden = [...others.flatMap(p => p.hand.cards), ...blindCards, ...excludedCards]
    .filter(isHidden).sort((a, b) => a.id < b.id ? -1 : 1);
  const pool = shuffled(gameState, hidden);
  const deal = (cards: readonly Card[], accepts: (card: Card) => boolean = () => true): Card[] =>
    cards.map(card => {
      if (!isHidden(card)) return card;
      const index = Math.max(0, pool.findIndex(accepts));
      return pool.splice(index, 1)[0];
    });

  // 村八分で没収されたカードは、9以上だと分かっている
  gameState.excludedCards = deal(excludedCards, c => c.rank === 'JOKER' || RANKS.indexOf(c.rank) >= NINE);
  gameState.blindCards = deal(blindCards);
  for (const player of others) {
    player.hand.cards = deal(player.hand.cards);
    sortHand(player.hand, gameState);
  }
}
