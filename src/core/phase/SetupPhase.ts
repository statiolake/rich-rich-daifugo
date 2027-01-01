import { GamePhase } from './GamePhase';
import { GameState, GamePhaseType } from '../domain/game/GameState';
import { CardFactory, Card, RANKS, Suit } from '../domain/card/Card';
import { createHandData, handGetCards, handRemove, handSize } from '../domain/card/Hand';
import { Player } from '../domain/player/Player';
import { PlayerRank } from '../domain/player/PlayerRank';
import { PresentationRequester } from '../domain/presentation/PresentationRequester';
import { shuffled } from '../domain/game/Random';
import { toCutIn } from '../rules/effects/EffectDefinitions';
import { sortByStrength, sortHand } from '../rules/strength/CardStrength';
import { FinishService } from './handlers/FinishService';

/** 差別配りで、階級ごとに増減させる枚数 */
const DEAL_ADJUSTMENTS: Record<PlayerRank, number> = {
  [PlayerRank.DAIFUGO]: -2,
  [PlayerRank.FUGO]: -1,
  [PlayerRank.HEIMIN]: 0,
  [PlayerRank.HINMIN]: 1,
  [PlayerRank.DAIHINMIN]: 2,
};

export class SetupPhase implements GamePhase {
  readonly type = GamePhaseType.SETUP;
  private finishService: FinishService;

  constructor(private presentationRequester: PresentationRequester) {
    this.finishService = new FinishService(presentationRequester);
  }

  async enter(gameState: GameState): Promise<void> {
    // 前のラウンドのカードが山札に戻るのを見せてから配る
    await this.presentationRequester.settle();
    let deck = shuffled(gameState, CardFactory.createDeck(true));

    if (gameState.ruleSettings.trump) {
      // ジョーカーはもともと最強で、ダイヤ3は親を決めるのに要るので、切り札には選ばない
      const trumpCard = deck.find(c => c.rank !== 'JOKER' && !this.isDiamond3(c))!;
      gameState.trumpRank = trumpCard.rank;
      gameState.blindCards.push(trumpCard);
      deck = deck.filter(c => c !== trumpCard);
    }

    const counts = this.calculateCardCounts(gameState, deck.length);
    if (gameState.ruleSettings.blindCard) {
      const surplus = deck.length - counts.reduce((sum, count) => sum + count, 0);
      const blind = new Set(deck.filter(c => !this.isDiamond3(c)).slice(0, surplus));
      gameState.blindCards.push(...blind);
      deck = deck.filter(c => !blind.has(c));
    } else {
      // 余りは先頭の人から1枚ずつ配る
      const surplus = deck.length - counts.reduce((sum, count) => sum + count, 0);
      for (let i = 0; i < surplus; i++) counts[i % counts.length]++;
    }

    gameState.players.forEach((player, i) => {
      player.hand = createHandData(deck.splice(0, counts[i]));
    });

    this.applyMurahachibu(gameState);
    gameState.players.forEach(p => sortHand(p.hand, gameState));
    await this.presentationRequester.settle();

    if (gameState.ruleSettings.tenho) {
      for (const player of gameState.players.filter(p => this.isTenho(p))) {
        await this.presentationRequester.requestCutIns([toCutIn('天和')]);
        this.finishService.finish(gameState, player);
      }
    }
  }

  async update(_gameState: GameState): Promise<GamePhaseType | null> {
    return GamePhaseType.EXCHANGE;
  }

  async exit(_gameState: GameState): Promise<void> {}

  private isDiamond3(card: Card): boolean {
    return card.suit === Suit.DIAMOND && card.rank === '3';
  }

  /** 各プレイヤーの配布枚数。合計は deckSize を超えない */
  private calculateCardCounts(gameState: GameState, deckSize: number): number[] {
    const { players, ruleSettings } = gameState;
    const adjustments = players.map(p =>
      ruleSettings.discriminatoryDeal && p.rank ? DEAL_ADJUSTMENTS[p.rank] : 0);
    // 富豪や貧民がいない人数では増減の合計が0にならないので、その分だけ全体を減らす
    const totalAdjustment = adjustments.reduce((sum, a) => sum + a, 0);
    const base = Math.floor((deckSize - totalAdjustment) / players.length);
    return adjustments.map(adjustment => base + adjustment);
  }

  /** 村八分: 都落ちした人から9以上のカードを没収する */
  private applyMurahachibu(gameState: GameState): void {
    const target = gameState.players.find(p => p.id === gameState.cityFall?.victimId);
    if (!gameState.ruleSettings.murahachibu || !target) return;

    const nine = RANKS.indexOf('9');
    const confiscated = handGetCards(target.hand)
      .filter(c => c.rank === 'JOKER' || RANKS.indexOf(c.rank) >= nine);
    // 全部没収すると参加できなくなるので、いちばん弱い1枚は残す
    const taken = confiscated.length === handSize(target.hand)
      ? sortByStrength(confiscated, gameState).slice(1)
      : confiscated;
    handRemove(target.hand, taken);
    gameState.excludedCards.push(...taken);
    this.presentationRequester.addLog({
      type: 'system',
      playerName: target.name,
      message: `村八分：9以上の${taken.length}枚を没収`,
    });
  }

  /** 天和: 配られた手札がすべてペアになっているか（ジョーカーは何とでもペアになる） */
  private isTenho(player: Player): boolean {
    const cards = handGetCards(player.hand);
    if (cards.length === 0 || cards.length % 2 !== 0) return false;
    const unpaired = RANKS.filter(rank => cards.filter(c => c.rank === rank).length % 2 !== 0).length;
    return unpaired <= cards.filter(c => c.rank === 'JOKER').length;
  }
}
