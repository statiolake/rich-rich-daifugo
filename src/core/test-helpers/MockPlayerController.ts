import { PlayerController, Validator } from '../domain/player/PlayerController';
import { Card, Rank } from '../domain/card/Card';
import { Player } from '../domain/player/Player';

/**
 * テスト用のモック PlayerController
 * カード選択とランク選択の動作をプログラム可能に制御
 */
export class MockPlayerController implements PlayerController {
  private cardChoices: Card[][] = [];
  private rankChoices: Rank[] = [];
  private discardChoices: Card[][] = [];
  private playerChoices: string[] = [];
  private confirmChoices: boolean[] = [];

  /**
   * 次のカード選択時に返すカードを設定
   */
  setNextCardChoice(cards: Card[]): void {
    this.cardChoices.push(cards);
  }

  /**
   * 次のランク選択時に返すランクを設定
   */
  setNextRankChoice(rank: Rank): void {
    this.rankChoices.push(rank);
  }

  /**
   * 次の捨て札選択時に返すカードを設定
   */
  setNextDiscardChoice(cards: Card[]): void {
    this.discardChoices.push(cards);
  }

  /**
   * 次のプレイヤー選択時に返すプレイヤーIDを設定
   */
  setNextPlayerChoice(playerId: string): void {
    this.playerChoices.push(playerId);
  }

  /**
   * 次に任意のルールを使うか聞かれたときの答えを設定
   */
  setNextConfirmChoice(accepted: boolean): void {
    this.confirmChoices.push(accepted);
  }

  async chooseCardsInHand(_validator: Validator, prompt?: string): Promise<Card[]> {
    const choice = this.cardChoices.shift();
    if (!choice) throw new Error(`No more card choices available in mock (${prompt ?? '通常の手番'})`);
    return choice;
  }

  async chooseCardsFromDiscard(_discardPile: Card[], _maxCount: number, _prompt: string): Promise<Card[]> {
    return this.discardChoices.shift() ?? [];
  }

  async chooseCardsFromOpponentHand(cards: Card[], _maxCount: number, _prompt: string): Promise<Card[]> {
    return cards.slice(0, 1);
  }

  async choosePlayer(players: Player[], _prompt: string): Promise<Player> {
    const playerId = this.playerChoices.shift();
    return players.find(p => p.id === playerId) ?? players[0];
  }

  async chooseCardRank(_prompt: string): Promise<Rank> {
    return this.rankChoices.shift() ?? '3';
  }

  async choosePlayerOrder(players: Player[], _prompt: string): Promise<Player[]> {
    return players;
  }

  async chooseCountdownValue(min: number, _max: number, _prompt: string): Promise<number> {
    return min;
  }

  async confirm(_prompt: string): Promise<boolean> {
    return this.confirmChoices.shift() ?? false;
  }
}
