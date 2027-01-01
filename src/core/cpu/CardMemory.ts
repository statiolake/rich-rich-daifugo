import { GameState } from '../domain/game/GameState';
import { Card } from '../domain/card/Card';
import { GameLog, PresentationRequester } from '../domain/presentation/PresentationRequester';
import { EffectName } from '../rules/effects/EffectDefinitions';

/** 手札を混ぜて配り直すので、誰がどのカードを持っているか分からなくなる効果 */
const SHUFFLING_EFFECTS: readonly EffectName[] = ['赤い5', 'サイクロン'];

/**
 * 1人のプレイヤーから見えたカードを、ログと自分の手札から覚える
 *
 * 覚えたカードは、配り直されるまで、動いても行き先が見えている。
 */
export class CardMemory implements PresentationRequester {
  private seenIds = new Set<string>();

  constructor(private playerId: string, private getState: () => GameState) {}

  get seenCardIds(): ReadonlySet<string> {
    return this.seenIds;
  }

  see(cards: readonly Card[]): void {
    for (const card of cards) this.seenIds.add(card.id);
  }

  seeOwnHand(): void {
    this.see(this.getState().players.find(p => p.id === this.playerId)!.hand.cards);
  }

  addLog({ cards, effectNames, visibleTo }: GameLog): void {
    if (!cards && effectNames?.some(name => (SHUFFLING_EFFECTS as string[]).includes(name))) this.seenIds.clear();
    this.seeOwnHand();
    if (cards && (!visibleTo || visibleTo.includes(this.playerId))) this.see(cards);
  }

  async requestCutIns(): Promise<void> {}
  async settle(): Promise<void> {}
  showSkip(): void {}
}
