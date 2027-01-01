import { PlayerController, Validator } from '../domain/player/PlayerController';
import { Card, RANKS, Rank } from '../domain/card/Card';
import { Player } from '../domain/player/Player';
import { GameState } from '../domain/game/GameState';
import { fieldIsEmpty } from '../domain/game/Field';
import { handGetCards } from '../domain/card/Hand';
import { enumeratePlayCandidates, enumerateSelections } from '../rules/candidates/PlayCandidates';
import { sortByStrength } from '../rules/strength/CardStrength';

/**
 * CPU プレイヤー用のコントローラー。できることの中からランダムに選ぶ
 */
export class CPUPlayerController implements PlayerController {
  constructor(
    private playerId: string,
    private getState: () => GameState,
    private thinkingTimeMs: number = 200,
    private random: () => number = Math.random
  ) {}

  async chooseCardsInHand(validator: Validator, prompt?: string): Promise<Card[]> {
    await this.think();
    const gameState = this.getState();
    const hand = handGetCards(gameState.players.find(p => p.id === this.playerId)!.hand);
    const isAllowed = (cards: Card[]): boolean => validator.validate(cards).valid;

    // 特殊ルールで手放すカードは、弱いほうから選ぶ
    const candidates = prompt === undefined
      ? enumeratePlayCandidates(hand)
      : enumerateSelections(sortByStrength(hand, gameState));
    const choices = [...candidates].filter(isAllowed);
    const canDecline = isAllowed([]);
    if (choices.length === 0) {
      if (!canDecline) throw new Error(`CPU が選べるカードがありません: ${prompt ?? '通常の手番'}`);
      return [];
    }
    const wantsToDecline = prompt !== undefined || !fieldIsEmpty(gameState.field);
    if (canDecline && wantsToDecline && this.random() < 0.5) return [];
    return this.pick(choices);
  }

  async chooseCardsFromDiscard(discardPile: Card[], maxCount: number, _prompt: string): Promise<Card[]> {
    await this.think();
    return this.strongest(discardPile, maxCount);
  }

  async chooseCardsFromOpponentHand(cards: Card[], maxCount: number, _prompt: string): Promise<Card[]> {
    await this.think();
    return this.strongest(cards, maxCount);
  }

  async choosePlayer(players: Player[], _prompt: string): Promise<Player> {
    await this.think();
    return this.pick(players);
  }

  async chooseCardRank(_prompt: string): Promise<Rank> {
    await this.think();
    return this.pick([...RANKS, 'JOKER']);
  }

  async choosePlayerOrder(players: Player[], _prompt: string): Promise<Player[]> {
    await this.think();
    const rest = [...players];
    return players.map(() => rest.splice(Math.floor(this.random() * rest.length), 1)[0]);
  }

  async chooseCountdownValue(min: number, max: number, _prompt: string): Promise<number> {
    await this.think();
    return min + Math.floor(this.random() * (max - min + 1));
  }

  async confirm(_prompt: string): Promise<boolean> {
    await this.think();
    return this.random() < 0.5;
  }

  private strongest(cards: readonly Card[], count: number): Card[] {
    return sortByStrength(cards, this.getState()).slice(-count);
  }

  private pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.random() * items.length)];
  }

  /** 人間の目で追えるように間を置く */
  private async think(): Promise<void> {
    if (this.thinkingTimeMs > 0) await new Promise(resolve => setTimeout(resolve, this.thinkingTimeMs));
  }
}
