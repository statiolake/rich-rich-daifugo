import { PlayerController, Validator } from '../domain/player/PlayerController';
import { Card, Rank } from '../domain/card/Card';
import { Player } from '../domain/player/Player';
import { CoreAction } from '../domain/player/CoreAction';
import { GameState } from '../domain/game/GameState';
import { Brain } from '../cpu/Brain';
import { Question } from '../cpu/Question';

/** 選択を Brain に任せるコントローラー */
export class CPUPlayerController implements PlayerController {
  constructor(
    private playerId: string,
    private getState: () => GameState,
    private brain: Brain
  ) {}

  async chooseCardsInHand(validator: Validator, prompt?: string): Promise<Card[]> {
    const { cardIds } = await this.ask(
      prompt === undefined ? { type: 'PLAY', validator } : { type: 'HAND', validator, prompt }, 'CARD_SELECTION');
    return pick(cardIds, this.getState().players.find(p => p.id === this.playerId)!.hand.cards);
  }

  async chooseCardsFromDiscard(discardPile: Card[], maxCount: number, prompt: string): Promise<Card[]> {
    const { cardIds } = await this.ask(
      { type: 'DISCARD_PILE', cards: discardPile, maxCount, prompt }, 'CARD_SELECTION');
    return pick(cardIds, discardPile);
  }

  async chooseCardsFromOpponentHand(cards: Card[], maxCount: number, prompt: string): Promise<Card[]> {
    const { cardIds } = await this.ask({ type: 'OPPONENT_HAND', cards, maxCount, prompt }, 'CARD_SELECTION');
    return pick(cardIds, cards);
  }

  async choosePlayer(players: Player[], prompt: string): Promise<Player> {
    const { playerId } = await this.ask({ type: 'PLAYER', players, prompt }, 'PLAYER_SELECTION');
    return pick([playerId], players)[0];
  }

  async chooseCardRank(prompt: string): Promise<Rank> {
    return (await this.ask({ type: 'RANK', prompt }, 'RANK_SELECTION')).rank;
  }

  async choosePlayerOrder(players: Player[], prompt: string): Promise<Player[]> {
    const { playerIds } = await this.ask({ type: 'ORDER', players, prompt }, 'PLAYER_ORDER');
    return pick(playerIds, players);
  }

  async chooseCountdownValue(min: number, max: number, prompt: string): Promise<number> {
    return (await this.ask({ type: 'COUNT', min, max, prompt }, 'COUNTDOWN_VALUE')).value;
  }

  async confirm(prompt: string): Promise<boolean> {
    return (await this.ask({ type: 'CONFIRM', prompt }, 'CONFIRM')).accepted;
  }

  private async ask<T extends CoreAction['type']>(
    question: Question, type: T
  ): Promise<Extract<CoreAction, { type: T }>> {
    const action = await this.brain.answer(question, this.playerId, this.getState());
    if (action.type !== type) throw new Error(`${question.type} の問いに ${action.type} で答えた`);
    return action as Extract<CoreAction, { type: T }>;
  }
}

function pick<T extends { id: string }>(ids: readonly string[], items: readonly T[]): T[] {
  return ids.map(id => {
    const item = items.find(i => i.id === id);
    if (!item) throw new Error(`選べないものを選んだ: ${id}`);
    return item;
  });
}
