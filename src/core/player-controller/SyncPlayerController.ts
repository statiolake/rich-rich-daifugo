import { Card, Rank } from '../domain/card/Card';
import { Player } from '../domain/player/Player';
import { PlayerController, Validator } from '../domain/player/PlayerController';
import { CoreAction } from '../domain/player/CoreAction';

/**
 * 選択の結果を、そのつど onAction に知らせる PlayerController のラッパー
 *
 * 知らせた結果を相手側の NetworkInputController に渡せば、同じ選択が再現される。
 */
export class SyncPlayerController implements PlayerController {
  constructor(
    private delegate: PlayerController,
    private onAction: (action: CoreAction) => void
  ) {}

  async chooseCardsInHand(validator: Validator, prompt?: string): Promise<Card[]> {
    return this.notifyCards(await this.delegate.chooseCardsInHand(validator, prompt));
  }

  async chooseCardsFromDiscard(discardPile: Card[], maxCount: number, prompt: string): Promise<Card[]> {
    return this.notifyCards(await this.delegate.chooseCardsFromDiscard(discardPile, maxCount, prompt));
  }

  async chooseCardsFromOpponentHand(cards: Card[], maxCount: number, prompt: string): Promise<Card[]> {
    return this.notifyCards(await this.delegate.chooseCardsFromOpponentHand(cards, maxCount, prompt));
  }

  async choosePlayer(players: Player[], prompt: string): Promise<Player> {
    const player = await this.delegate.choosePlayer(players, prompt);
    this.onAction({ type: 'PLAYER_SELECTION', playerId: player.id });
    return player;
  }

  async chooseCardRank(prompt: string): Promise<Rank> {
    const rank = await this.delegate.chooseCardRank(prompt);
    this.onAction({ type: 'RANK_SELECTION', rank });
    return rank;
  }

  async choosePlayerOrder(players: Player[], prompt: string): Promise<Player[]> {
    const order = await this.delegate.choosePlayerOrder(players, prompt);
    this.onAction({ type: 'PLAYER_ORDER', playerIds: order.map(p => p.id) });
    return order;
  }

  async chooseCountdownValue(min: number, max: number, prompt: string): Promise<number> {
    const value = await this.delegate.chooseCountdownValue(min, max, prompt);
    this.onAction({ type: 'COUNTDOWN_VALUE', value });
    return value;
  }

  async confirm(prompt: string): Promise<boolean> {
    const accepted = await this.delegate.confirm(prompt);
    this.onAction({ type: 'CONFIRM', accepted });
    return accepted;
  }

  private notifyCards(cards: Card[]): Card[] {
    this.onAction({ type: 'CARD_SELECTION', cardIds: cards.map(c => c.id) });
    return cards;
  }
}
