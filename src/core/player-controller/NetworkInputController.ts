import { Card, RANKS, Rank } from '../domain/card/Card';
import { Player } from '../domain/player/Player';
import { PlayerController, Validator } from '../domain/player/PlayerController';
import { CoreAction } from '../domain/player/CoreAction';

/**
 * ネットワーク越しに届いた選択を、届いた順に返すコントローラー
 *
 * 届いた選択は、画面での操作と同じように検証する。今の場面でできない選択が届いたら、
 * 溜まっている選択をすべて捨てて onRejected を呼び、次に届くものを待つ。
 */
export class NetworkInputController implements PlayerController {
  private actions: CoreAction[] = [];
  private substitute: PlayerController | null = null;
  private wake: (() => void) | null = null;

  /**
   * @param getHand このコントローラーが担当するプレイヤーの、今の手札
   */
  constructor(
    private getHand: () => readonly Card[],
    private onRejected: () => void
  ) {}

  /** 届いた選択を渡す */
  receive(...actions: CoreAction[]): void {
    this.actions.push(...actions);
    this.resume();
  }

  /** まだ使われていない選択を捨てる */
  discardPending(): void {
    this.actions = [];
  }

  /** 届いている選択を使い切ったあとは、substitute に選ばせる。いま待っている選択にも効く */
  handOverTo(substitute: PlayerController): void {
    this.substitute = substitute;
    this.resume();
  }

  chooseCardsInHand(validator: Validator, prompt?: string): Promise<Card[]> {
    return this.next(
      action => {
        const cards = this.findCards(action, this.getHand());
        return cards && validator.validate(cards).valid ? cards : undefined;
      },
      controller => controller.chooseCardsInHand(validator, prompt)
    );
  }

  chooseCardsFromDiscard(discardPile: Card[], maxCount: number, prompt: string): Promise<Card[]> {
    return this.next(
      action => this.findCards(action, discardPile, maxCount),
      controller => controller.chooseCardsFromDiscard(discardPile, maxCount, prompt)
    );
  }

  chooseCardsFromOpponentHand(cards: Card[], maxCount: number, prompt: string): Promise<Card[]> {
    return this.next(
      action => this.findCards(action, cards, maxCount),
      controller => controller.chooseCardsFromOpponentHand(cards, maxCount, prompt)
    );
  }

  choosePlayer(players: Player[], prompt: string): Promise<Player> {
    return this.next(
      action => action.type === 'PLAYER_SELECTION' ? players.find(p => p.id === action.playerId) : undefined,
      controller => controller.choosePlayer(players, prompt)
    );
  }

  chooseCardRank(prompt: string): Promise<Rank> {
    return this.next(
      action => action.type === 'RANK_SELECTION' && (action.rank === 'JOKER' || RANKS.includes(action.rank))
        ? action.rank : undefined,
      controller => controller.chooseCardRank(prompt)
    );
  }

  choosePlayerOrder(players: Player[], prompt: string): Promise<Player[]> {
    return this.next(
      action => action.type === 'PLAYER_ORDER' ? pickByIds(action.playerIds, players, players.length) : undefined,
      controller => controller.choosePlayerOrder(players, prompt)
    );
  }

  chooseCountdownValue(min: number, max: number, prompt: string): Promise<number> {
    return this.next(
      action => action.type === 'COUNTDOWN_VALUE' && Number.isInteger(action.value) &&
        action.value >= min && action.value <= max ? action.value : undefined,
      controller => controller.chooseCountdownValue(min, max, prompt)
    );
  }

  confirm(prompt: string): Promise<boolean> {
    return this.next(
      action => action.type === 'CONFIRM' ? action.accepted === true : undefined,
      controller => controller.confirm(prompt)
    );
  }

  /** @param interpret 今の場面でできない選択なら undefined を返す */
  private async next<T>(
    interpret: (action: CoreAction) => T | undefined,
    askSubstitute: (controller: PlayerController) => Promise<T>
  ): Promise<T> {
    for (;;) {
      const action = this.actions.shift();
      if (action) {
        const result = interpret(action);
        if (result !== undefined) return result;
        this.discardPending();
        this.onRejected();
      } else if (this.substitute) {
        return askSubstitute(this.substitute);
      } else {
        await new Promise<void>(resolve => { this.wake = resolve; });
      }
    }
  }

  private resume(): void {
    this.wake?.();
    this.wake = null;
  }

  private findCards(action: CoreAction, from: readonly Card[], maxCount = from.length): Card[] | undefined {
    if (action.type !== 'CARD_SELECTION' || action.cardIds.length > maxCount) return undefined;
    return pickByIds(action.cardIds, from, action.cardIds.length);
  }
}

/** ids の順に取り出す。重複や見つからないものがあって count 個にならなければ undefined */
function pickByIds<T extends { id: string }>(ids: string[], items: readonly T[], count: number): T[] | undefined {
  const picked = [...new Set(ids)].flatMap(id => items.find(item => item.id === id) ?? []);
  return picked.length === count && ids.length === count ? picked : undefined;
}
