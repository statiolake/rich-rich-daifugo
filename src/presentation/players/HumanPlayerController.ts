import { PlayerController, Validator } from '../../core/domain/player/PlayerController';
import { Card, Rank } from '../../core/domain/card/Card';
import { Player } from '../../core/domain/player/Player';
import { SelectionRequest } from '../store/selectionStore';

/**
 * 人間プレイヤー用のコントローラー。画面に選択を求め、答えを待つ
 */
export class HumanPlayerController implements PlayerController {
  constructor(private openSelection: (request: SelectionRequest) => void) {}

  chooseCardsInHand(validator: Validator, prompt?: string): Promise<Card[]> {
    return new Promise(resolve => this.openSelection({ type: 'hand', validator, prompt, resolve }));
  }

  chooseCardsFromDiscard(discardPile: Card[], maxCount: number, prompt: string): Promise<Card[]> {
    return new Promise(resolve => this.openSelection({ type: 'cards', cards: discardPile, maxCount, prompt, resolve }));
  }

  chooseCardsFromOpponentHand(cards: Card[], maxCount: number, prompt: string): Promise<Card[]> {
    return new Promise(resolve => this.openSelection({ type: 'cards', cards, maxCount, prompt, resolve }));
  }

  choosePlayer(players: Player[], prompt: string): Promise<Player> {
    return new Promise(resolve => this.openSelection({ type: 'player', players, prompt, resolve }));
  }

  chooseCardRank(prompt: string): Promise<Rank> {
    return new Promise(resolve => this.openSelection({ type: 'rank', prompt, resolve }));
  }

  async choosePlayerOrder(players: Player[], prompt: string): Promise<Player[]> {
    const order: Player[] = [];
    let rest = players;
    while (rest.length > 1) {
      const next = await this.choosePlayer(rest, `${prompt}（${order.length + 1}番目）`);
      order.push(next);
      rest = rest.filter(p => p !== next);
    }
    return [...order, ...rest];
  }

  chooseCountdownValue(min: number, max: number, prompt: string): Promise<number> {
    return new Promise(resolve => this.openSelection({ type: 'number', min, max, prompt, resolve }));
  }

  confirm(prompt: string): Promise<boolean> {
    return new Promise(resolve => this.openSelection({ type: 'confirm', prompt, resolve }));
  }
}
