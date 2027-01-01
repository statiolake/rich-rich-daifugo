import { GamePhase } from './GamePhase';
import { GameState, GamePhaseType } from '../domain/game/GameState';
import { Player } from '../domain/player/Player';
import { PlayerRank } from '../domain/player/PlayerRank';
import { Card, RANKS, SUITS } from '../domain/card/Card';
import { PlayerController } from '../domain/player/PlayerController';
import { PresentationRequester } from '../domain/presentation/PresentationRequester';
import { handGetCards, handRemove, handAdd, handSize } from '../domain/card/Hand';
import { shuffled } from '../domain/game/Random';
import { EffectName, toCutIn } from '../rules/effects/EffectDefinitions';
import { sortByStrength, sortHand } from '../rules/strength/CardStrength';
import { FinishService } from './handlers/FinishService';

/**
 * カード交換フェーズ
 *
 * 2ラウンド目以降、ランクに基づいてカード交換を行う:
 * - 大富豪 ⇔ 大貧民: 2枚交換
 * - 富豪 ⇔ 貧民: 1枚交換
 *
 * 天変地異ルール:
 * - 貧民/大貧民が10以下のカードのみを持っている場合、交換が免除される
 */
export class ExchangePhase implements GamePhase {
  readonly type = GamePhaseType.EXCHANGE;
  private finishService: FinishService;

  constructor(
    private playerControllers: Map<string, PlayerController>,
    private presentationRequester: PresentationRequester
  ) {
    this.finishService = new FinishService(presentationRequester);
  }

  async enter(gameState: GameState): Promise<void> {
    // 階級が決まるまでは誰も見つからないので、1ラウンド目は何も起きない
    if (gameState.ruleSettings.absoluteMonarchy) {
      await this.performAbsoluteMonarchy(gameState);
    } else {
      await this.performExchange(
        gameState, PlayerRank.DAIFUGO, PlayerRank.DAIHINMIN, this.daifugoExchangeCount(gameState));
      await this.performExchange(gameState, PlayerRank.FUGO, PlayerRank.HINMIN, 1);
    }
    await this.performAntiMonopoly(gameState);
    this.performReparations(gameState);
    gameState.players.forEach(p => sortHand(p.hand, gameState));
    await this.presentationRequester.settle();

    if (gameState.ruleSettings.monopoly) {
      for (const player of gameState.players.filter(p => this.isMonopoly(p))) {
        await this.showCutIn('モノポリー');
        this.finishService.finish(gameState, player);
      }
    }
  }

  async update(_gameState: GameState): Promise<GamePhaseType | null> {
    return GamePhaseType.PLAY;
  }

  async exit(_gameState: GameState): Promise<void> {}

  /** 下の階級は最強のカードを差し出し、上の階級は好きなカードを同じ枚数だけ返す */
  private async performExchange(
    gameState: GameState, highRank: PlayerRank, lowRank: PlayerRank, count: number
  ): Promise<void> {
    const high = this.findByRank(gameState, highRank);
    const low = this.findByRank(gameState, lowRank);
    if (!high || !low) return;

    if (gameState.ruleSettings.catastrophe && this.isCatastrophe(low)) {
      await this.showCutIn('天変地異');
      return;
    }

    let fromLow: Card[];
    if (gameState.ruleSettings.blindExchange) {
      await this.showCutIn('伏せ交換');
      fromLow = shuffled(gameState, handGetCards(low.hand)).slice(0, count);
    } else {
      fromLow = this.strongest(gameState, low, count);
    }

    const returnCount = Math.min(fromLow.length, handSize(high.hand));
    const fromHigh = await this.playerControllers.get(high.id)?.chooseCardsInHand({
      validate: cards => cards.length === returnCount
        ? { valid: true }
        : { valid: false, reason: `${returnCount}枚選んでください` },
    }, `カード交換：${low.name}に渡すカードを${returnCount}枚選んでください`)
      ?? sortByStrength(handGetCards(high.hand), gameState).slice(0, returnCount);

    this.give(low, high, fromLow);
    this.give(high, low, fromHigh);
    await this.presentationRequester.settle();
  }

  /** 大富豪と大貧民の交換枚数。王政防衛と相続税が両方あれば、多いほうになる */
  private daifugoExchangeCount(gameState: GameState): number {
    const { ruleSettings, consecutiveDaifugoWins: wins } = gameState;
    if (wins < 2) return 2;
    return Math.max(
      2,
      ruleSettings.monarchyDefense ? wins + 1 : 0,
      ruleSettings.inheritanceTax ? Math.min(wins + 1, 5) : 0
    );
  }

  /** 絶対王政: 富豪1枚、貧民2枚、大貧民3枚を大富豪に献上する */
  private async performAbsoluteMonarchy(gameState: GameState): Promise<void> {
    const daifugo = this.findByRank(gameState, PlayerRank.DAIFUGO);
    if (!daifugo) return;
    await this.showCutIn('絶対王政');
    for (const [rank, count] of [[PlayerRank.FUGO, 1], [PlayerRank.HINMIN, 2], [PlayerRank.DAIHINMIN, 3]] as const) {
      const player = this.findByRank(gameState, rank);
      // 村八分で手札が少ない人も、1枚は残す
      if (player) this.give(player, daifugo, this.strongest(gameState, player, Math.min(count, handSize(player.hand) - 1)));
    }
  }

  /** 独占禁止法: 大富豪が2とジョーカーを合わせて5枚以上持つと、2を1枚ずつ他の人に配る */
  private async performAntiMonopoly(gameState: GameState): Promise<void> {
    const daifugo = this.findByRank(gameState, PlayerRank.DAIFUGO);
    if (!gameState.ruleSettings.antiMonopoly || !daifugo) return;

    const twos = handGetCards(daifugo.hand).filter(c => c.rank === '2');
    const jokers = handGetCards(daifugo.hand).filter(c => c.rank === 'JOKER');
    if (twos.length + jokers.length < 5) return;

    await this.showCutIn('独占禁止法');
    const others = gameState.players.filter(p => p !== daifugo && !p.isFinished);
    twos.slice(0, others.length).forEach((card, i) => this.give(daifugo, others[i], [card]));
  }

  /** 賠償金: 都落ちした人は、先に上がった全員と1枚ずつ（最強と最弱を）交換する */
  private performReparations(gameState: GameState): void {
    const { cityFall, players } = gameState;
    const victim = players.find(p => p.id === cityFall?.victimId && !p.isFinished);
    if (!gameState.ruleSettings.reparations || !cityFall || !victim) return;

    for (const winner of players.filter(p => cityFall.aheadIds.includes(p.id) && !p.isFinished)) {
      const paid = this.strongest(gameState, victim, 1);
      const returned = sortByStrength(handGetCards(winner.hand), gameState).slice(0, 1);
      this.give(victim, winner, paid);
      this.give(winner, victim, returned);
    }
  }

  private isCatastrophe(player: Player): boolean {
    const ten = RANKS.indexOf('10');
    return handGetCards(player.hand).every(c => c.rank !== 'JOKER' && RANKS.indexOf(c.rank) <= ten);
  }

  /** モノポリー: 同じスートの13枚をすべて持っているか */
  private isMonopoly(player: Player): boolean {
    return SUITS.some(suit => handGetCards(player.hand).filter(c => c.suit === suit).length === RANKS.length);
  }

  private findByRank(gameState: GameState, rank: PlayerRank): Player | undefined {
    return gameState.players.find(p => p.rank === rank && !p.isFinished);
  }

  private strongest(gameState: GameState, player: Player, count: number): Card[] {
    return count > 0 ? sortByStrength(handGetCards(player.hand), gameState).slice(-count) : [];
  }

  private give(from: Player, to: Player, cards: Card[]): void {
    handRemove(from.hand, cards);
    handAdd(to.hand, cards);
  }

  private async showCutIn(effect: EffectName): Promise<void> {
    await this.presentationRequester.requestCutIns([toCutIn(effect)]);
  }
}
