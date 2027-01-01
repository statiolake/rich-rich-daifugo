import { Card, Rank, Suit, getSuitColor } from '../../domain/card/Card';
import { PlayAnalyzer, Play, playGroupSize, representativeCard } from '../../domain/card/Play';
import { handAdd, handGetCards, handIsEmpty, handRemove, handSize } from '../../domain/card/Hand';
import { Player } from '../../domain/player/Player';
import { PlayerController, Validator } from '../../domain/player/PlayerController';
import { PlayerRank } from '../../domain/player/PlayerRank';
import { GameState, resetFieldEffects } from '../../domain/game/GameState';
import { createField, fieldGetAllCards, fieldGetLastPlay, fieldRemoveLastPlay, fieldTakePreviousCards } from '../../domain/game/Field';
import { nextRandomInt, shuffled } from '../../domain/game/Random';
import { PresentationRequester } from '../../domain/presentation/PresentationRequester';
import { enumerateBananaIces } from '../../rules/candidates/PlayCandidates';
import { EFFECT_DEFINITIONS, EffectName, isRevolutionFixed, toCutIn } from '../../rules/effects/EffectDefinitions';
import { TriggerEffect, TriggerEffectAnalyzer } from '../../rules/effects/TriggerEffectAnalyzer';
import { sortByStrength, sortHand } from '../../rules/strength/CardStrength';
import { isForbiddenFinish } from '../../rules/validators/PlayValidator';
import { FinishService, playersInTurnOrder } from './FinishService';

/** 効果を処理するときの文脈 */
interface RuleContext {
  gs: GameState;
  player: Player;
  play: Play;
}

interface SpecialRule {
  effect: TriggerEffect;
  /** 出した人の手札を使う・増やす効果か。そうなら、出した人が上がったあとは起こらない */
  usesOwnHand: boolean;
  run: (context: RuleContext) => Promise<void> | void;
}

const EIGHT_CUT_COUNTERS = ['4止め', '7カウンター', '10返し', '8切り返し'] as const;
type EightCutCounter = typeof EIGHT_CUT_COUNTERS[number];

/** 場での強さ比べを表すだけで、スペード返しで打ち消す中身がないもの */
const PASSIVE_EFFECTS: readonly TriggerEffect[] = ['砂嵐', 'ダウンナンバー', 'スペ3返し'];

/** どかんで数えるカードの数。ジョーカーは数えない */
const DOKAN_VALUES: Record<Rank, number> = {
  '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
  'J': 11, 'Q': 12, 'K': 13, 'A': 14, '2': 15, 'JOKER': 0,
};

/**
 * カードの移動や選択を伴う特殊ルールの実行
 *
 * 発動するかどうかは TriggerEffectAnalyzer が、手番の移り変わりは PlayPhase が決める。
 */
export class SpecialRuleExecutor {
  constructor(
    private playerControllers: Map<string, PlayerController>,
    private presentationRequester: PresentationRequester,
    private finishService: FinishService,
    private effectAnalyzer: TriggerEffectAnalyzer
  ) {}

  /** 適用する順に並べた、プレイで発動する特殊ルール */
  private readonly rules: SpecialRule[] = [
    { effect: 'Aじゃないか', usesOwnHand: false, run: c => this.aceJanaiKa(c) },
    { effect: '粉々革命', usesOwnHand: false, run: c => this.konagona(c) },
    { effect: 'クイーンボンバー', usesOwnHand: false, run: c => this.queenBomber(c) },
    { effect: 'ジャンヌダルク', usesOwnHand: false, run: c => this.jeanneDArc(c) },
    { effect: 'ブラッディメアリ', usesOwnHand: false, run: c => this.discardStrongestOfAll(c, 'ブラッディメアリ', 2) },
    { effect: 'DEATH', usesOwnHand: false, run: c => this.discardStrongestOfAll(c, 'DEATH', 1) },
    { effect: 'シーフ', usesOwnHand: true, run: c => this.thief(c) },
    { effect: 'ジョーカー請求', usesOwnHand: true, run: c => this.jokerSeize(c) },
    { effect: 'ネロ', usesOwnHand: true, run: c => this.nero(c) },
    { effect: '王の特権', usesOwnHand: true, run: c => this.kingsPrivilege(c) },
    { effect: '赤い5', usesOwnHand: true, run: c => this.redFive(c) },
    { effect: '名誉革命', usesOwnHand: false, run: c => this.gloriousRevolution(c) },
    { effect: '産業革命', usesOwnHand: true, run: c => this.industrialRevolution(c) },
    { effect: '死の宣告', usesOwnHand: false, run: c => this.deathSentence(c) },
    { effect: '死になさい革命', usesOwnHand: false, run: c => this.shininasai(c) },
    { effect: '死になさい革命終了', usesOwnHand: false, run: c => this.shininasai(c) },
    { effect: '闇市', usesOwnHand: true, run: c => this.blackMarket(c) },
    { effect: '9賭け', usesOwnHand: false, run: c => this.nineGamble(c) },
    { effect: '9シャッフル', usesOwnHand: false, run: c => this.nineShuffle(c) },
    { effect: '6もらい', usesOwnHand: true, run: c => this.claim(c, '6もらい') },
    { effect: '9もらい', usesOwnHand: true, run: c => this.claim(c, '9もらい') },
    { effect: '終焉のカウントダウン', usesOwnHand: false, run: c => this.endCountdown(c) },
    { effect: '十字軍', usesOwnHand: true, run: c => this.takeJokers(c, '十字軍', 2) },
    { effect: 'オークション', usesOwnHand: true, run: c => this.takeJokers(c, 'オークション', 1) },
    { effect: 'サイクロン', usesOwnHand: false, run: c => this.cyclone(c) },
    { effect: 'ババ落ち', usesOwnHand: false, run: c => this.babaOchi(c) },
    { effect: '矢切の渡し', usesOwnHand: true, run: c => this.yagiriNoWatashi(c) },
    { effect: 'キングの行進', usesOwnHand: true, run: c => this.recover(c, 'キングの行進', this.countOf(c, 'K')) },
    { effect: 'サタン', usesOwnHand: true, run: c => this.recover(c, 'サタン', 1) },
    { effect: '栗拾い', usesOwnHand: true, run: c => this.recover(c, '栗拾い', this.countOf(c, '9')) },
    { effect: 'Qラブ', usesOwnHand: true, run: c => this.recover(c, 'Qラブ', this.countOf(c, 'Q')) },
    { effect: '死者蘇生', usesOwnHand: true, run: c => this.takePreviousCards(c, '死者蘇生', this.countOf(c, '4')) },
    { effect: 'A税収', usesOwnHand: true, run: c => this.takePreviousCards(c, 'A税収', Infinity) },
    { effect: '銀河鉄道999', usesOwnHand: true, run: c => this.galaxyExpress999(c) },
    { effect: '黒7', usesOwnHand: true, run: c => this.blackSeven(c) },
    { effect: 'ゾンビ', usesOwnHand: false, run: c => this.zombie(c) },
    { effect: '7渡し', usesOwnHand: true, run: c => this.sevenPass(c) },
    { effect: '9戻し', usesOwnHand: true, run: c => this.nineReturn(c) },
    { effect: '10捨て', usesOwnHand: true, run: c => this.discardChosen(c, '10捨て', 1) },
    { effect: '7付け', usesOwnHand: true, run: c => this.discardChosen(c, '7付け', this.countOf(c, '7')) },
    { effect: '暴君', usesOwnHand: false, run: c => this.tyrant(c) },
    { effect: 'キング牧師', usesOwnHand: false, run: c => this.kingPastor(c) },
    { effect: 'Re:KING', usesOwnHand: false, run: c => this.reKing(c) },
    { effect: '5ピック', usesOwnHand: false, run: c => this.fivePick(c) },
    { effect: '弱見せ', usesOwnHand: false, run: c => this.showNextPlayersCard(c, '弱見せ', 0) },
    { effect: '強見せ', usesOwnHand: false, run: c => this.showNextPlayersCard(c, '強見せ', -1) },
    { effect: 'カルテル', usesOwnHand: false, run: c => this.cartel(c) },
  ];

  /** プレイで発動した特殊ルールを順に処理する。途中で手札がなくなった人は、その時点で上がる */
  async execute(gs: GameState, player: Player, play: Play, effects: readonly TriggerEffect[]): Promise<void> {
    for (const rule of this.rules) {
      if (!effects.includes(rule.effect)) continue;
      if (rule.usesOwnHand && player.isFinished) continue;
      if (gs.players.every(p => p.isFinished)) return;
      await rule.run({ gs, player, play });
      this.finishService.settle(gs);
    }
    this.sortHands(gs);
  }

  sortHands(gs: GameState): void {
    gs.players.forEach(p => sortHand(p.hand, gs));
  }

  // ========== 手番の開始時に使える任意のルール ==========

  /** 物資救援: 場のカードをすべて手札に加え、親になる */
  async offerSupplyAid(gs: GameState, player: Player): Promise<void> {
    if (!gs.ruleSettings.supplyAid || gs.supplyAidUsed || player.rank !== PlayerRank.DAIHINMIN) return;
    const cards = fieldGetAllCards(gs.field);
    if (cards.length === 0) return;
    if (!await this.confirm(player, `物資救援：場の${cards.length}枚をすべて手札に加えて、親になりますか？（1回だけ）`)) return;

    gs.supplyAidUsed = true;
    gs.field = createField();
    resetFieldEffects(gs);
    handAdd(player.hand, cards);
    sortHand(player.hand, gs);
    await this.showCutIn('物資救援');
    this.log(player, '物資救援', '場のカードを回収', cards);
  }

  /** カタパルト: 場と同じ数字を足して4枚以上にし、革命を起こす */
  async offerCatapult(gs: GameState, player: Player): Promise<void> {
    const fieldPlay = gs.field.currentPlay;
    if (!gs.ruleSettings.catapult || !fieldPlay || playGroupSize(fieldPlay) === null || isRevolutionFixed(gs)) return;
    if (gs.ruleSettings.securityLaw && gs.cityFall?.victimId === player.id) return;

    const rank = representativeCard(fieldPlay).rank;
    const needed = 4 - fieldPlay.cards.length;
    const matching = handGetCards(player.hand).filter(c => c.rank === rank);
    if (needed <= 0 || rank === 'JOKER' || matching.length < needed || !this.canSpend(gs, player, matching)) return;

    const cards = await this.chooseOptionalCards(
      player,
      cards => cards.length >= needed && cards.every(c => c.rank === rank),
      `カタパルト：${rank}を${needed}枚以上足すと革命が起こります`
    );
    if (cards.length === 0) return;
    this.discard(gs, player, cards, 'カタパルト革命', '追加で出した');
    EFFECT_DEFINITIONS['カタパルト革命'].apply!(gs, { player, play: fieldPlay });
    await this.showCutIn('カタパルト革命');
  }

  /** ゲリラ兵: 場と同じ数字を場より多く持っていれば、捨て札に送れる */
  async offerGuerrilla(gs: GameState, player: Player): Promise<void> {
    const fieldPlay = gs.field.currentPlay;
    if (!gs.ruleSettings.guerrilla || !fieldPlay || playGroupSize(fieldPlay) === null) return;
    const rank = representativeCard(fieldPlay).rank;
    const matching = handGetCards(player.hand).filter(c => c.rank === rank);
    if (matching.length <= fieldPlay.cards.length) return;

    const cards = await this.chooseOptionalCards(
      player,
      cards => cards.every(c => c.rank === rank) && this.canSpend(gs, player, cards),
      `ゲリラ兵：${rank}を好きな枚数だけ捨てられます`
    );
    if (cards.length === 0) return;
    this.discard(gs, player, cards, 'ゲリラ兵', '捨てた');
    await this.showCutIn('ゲリラ兵');
  }

  /** バナナアイス: 同じ色の6枚の連番を、捨て札に送れる */
  async offerBananaIce(gs: GameState, player: Player): Promise<void> {
    if (!gs.ruleSettings.bananaIce) return;
    const keys = new Set<string>();
    for (const cards of enumerateBananaIces(handGetCards(player.hand))) {
      if (this.canSpend(gs, player, cards)) keys.add(cardSetKey(cards));
    }
    if (keys.size === 0) return;

    const cards = await this.chooseOptionalCards(
      player,
      cards => keys.has(cardSetKey(cards)),
      'バナナアイス：同じ色の6枚の連番を捨てられます'
    );
    if (cards.length === 0) return;
    this.discard(gs, player, cards, 'バナナアイス', '捨てた');
    await this.showCutIn('バナナアイス');
  }

  // ========== 他の人のプレイへの割り込み ==========

  /**
   * 拾い食い: 大貧民が、大富豪の出したばかりのカードを拾う
   * @returns 拾われて、プレイが取り消されたか
   */
  async offerScavenging(gs: GameState, player: Player): Promise<boolean> {
    if (!gs.ruleSettings.scavenging || gs.scavengingUsed || player.rank !== PlayerRank.DAIFUGO) return false;
    const daihinmin = gs.players.find(p => p.rank === PlayerRank.DAIHINMIN && !p.isFinished);
    const played = fieldGetLastPlay(gs.field);
    if (!daihinmin || !played) return false;
    if (!await this.confirm(daihinmin, `拾い食い：${player.name}が出したカードを拾いますか？（1回だけ）`)) return false;

    gs.scavengingUsed = true;
    fieldRemoveLastPlay(gs.field);
    handAdd(daihinmin.hand, played.play.cards);
    sortHand(daihinmin.hand, gs);
    await this.showCutIn('拾い食い');
    this.log(daihinmin, '拾い食い', '場のカードを拾った', played.play.cards);
    return true;
  }

  /**
   * スペード返し: 出されたカードと同じ数字のスペードで、そのプレイの効果を打ち消す
   * @returns 打ち消されたか
   */
  async offerSpadeCounter(
    gs: GameState, player: Player, play: Play, effects: readonly TriggerEffect[]
  ): Promise<boolean> {
    if (!gs.ruleSettings.spadeCounter || effects.every(e => PASSIVE_EFFECTS.includes(e))) return false;
    const ranks = new Set(play.cards.map(c => c.rank));

    for (const other of this.othersFrom(gs, player)) {
      const spades = handGetCards(other.hand)
        .filter(c => c.suit === Suit.SPADE && ranks.has(c.rank) && this.canSpend(gs, other, [c]));
      if (spades.length === 0) continue;
      const cards = await this.chooseOptionalCards(
        other,
        cards => cards.length === 1 && spades.some(c => c.id === cards[0].id),
        `スペード返し：スペードを捨てて、${player.name}のカードの効果を打ち消せます`
      );
      if (cards.length === 0) continue;
      this.discard(gs, other, cards, 'スペード返し', '効果を打ち消した');
      await this.showCutIn('スペード返し');
      return true;
    }
    return false;
  }

  /** 8切りへの割り込み（4止め・7カウンター・10返し・8切り返し）を、手番の順に1人だけ受け付ける */
  async offerEightCutCounter(
    gs: GameState, player: Player
  ): Promise<{ counter: EightCutCounter; by: Player } | null> {
    gs.isEightCutPending = true;
    try {
      for (const other of this.othersFrom(gs, player)) {
        const find = (cards: Card[]): EightCutCounter | undefined => this.findEightCutCounter(gs, other, cards);
        const hand = handGetCards(other.hand);
        const fours = hand.filter(c => c.rank === '4');
        const hasCounter = hand.some(c => find([c])) ||
          fours.some((a, i) => fours.slice(i + 1).some(b => find([a, b])));
        if (!hasCounter) continue;

        const cards = await this.chooseOptionalCards(
          other, cards => find(cards) !== undefined, `${player.name}の8切りに割り込めます`
        );
        const counter = find(cards);
        if (!counter) continue;
        this.discard(gs, other, cards, counter, '8切りに割り込んだ');
        await this.showCutIn(counter);
        return { counter, by: other };
      }
      return null;
    } finally {
      gs.isEightCutPending = false;
    }
  }

  private findEightCutCounter(gs: GameState, player: Player, cards: Card[]): EightCutCounter | undefined {
    // 4止めだけが2枚で、ほかは1枚で割り込む
    if (cards.length === 0 || cards.length > 2 || (cards.length === 2 && cards.some(c => c.rank !== '4'))) return undefined;
    const play = PlayAnalyzer.analyze(cards, gs.ruleSettings);
    if (!play || !this.canSpend(gs, player, cards)) return undefined;
    const effects = this.effectAnalyzer.analyze(play, gs);
    return EIGHT_CUT_COUNTERS.find(c => effects.includes(c));
  }

  // ========== 場が流れたとき・開始時のルール ==========

  /** サルベージ: 3で場を流した人が、捨て札から1枚回収する */
  async salvage(gs: GameState, player: Player): Promise<void> {
    if (!gs.ruleSettings.salvage || player.isFinished || gs.discardPile.length === 0) return;
    await this.showCutIn('サルベージ');
    await this.recoverFromDiscard(gs, player, player, 'サルベージ', 1);
  }

  /** ギロチン時計: 何回目のパスで敗北になるかを、大貧民が決める */
  async setGuillotineClock(gs: GameState): Promise<void> {
    const daihinmin = gs.players.find(p => p.rank === PlayerRank.DAIHINMIN && !p.isFinished);
    if (!gs.ruleSettings.guillotineClock || !daihinmin) return;
    const count = await this.playerControllers.get(daihinmin.id)
      ?.chooseCountdownValue(10, 50, 'ギロチン時計：何回目のパスで敗北にしますか？');
    if (count === undefined) return;
    gs.guillotineClockCount = count;
    await this.showCutIn('ギロチン時計');
    this.log(daihinmin, 'ギロチン時計', `${count}回目のパスで敗北`);
  }

  /** どかん: 場のカードの合計と手札の合計が同じか */
  isDokan(gs: GameState, player: Player): boolean {
    const sum = (cards: readonly Card[]): number => cards.reduce((total, c) => total + DOKAN_VALUES[c.rank], 0);
    const handSum = sum(handGetCards(player.hand));
    return gs.ruleSettings.dokan && handSum > 0 && handSum === sum(fieldGetAllCards(gs.field));
  }

  // ========== プレイで発動するルール ==========

  private aceJanaiKa({ gs }: RuleContext): void {
    gs.isEveryoneHeimin = true;
    this.finishService.finishRemaining(gs);
  }

  private konagona({ gs, player }: RuleContext): void {
    if (player.isFinished) player.finishPosition = null;
    this.finishService.finishAsFirst(gs, player);
  }

  private async queenBomber(context: RuleContext): Promise<void> {
    const { gs, player } = context;
    const controller = this.playerControllers.get(player.id);
    if (!controller) return;
    const ranks: Rank[] = [];
    for (let i = 0; i < this.countOf(context, 'Q'); i++) {
      ranks.push(await controller.chooseCardRank('クイーンボンバー：全員に捨てさせる数字を選んでください'));
    }
    this.log(player, 'クイーンボンバー', `${ranks.join(', ')}を廃棄せよ`);

    for (const target of [...this.othersFrom(gs, player), player]) {
      const cards = handGetCards(target.hand).filter(c => ranks.includes(c.rank));
      if (cards.length > 0) this.discard(gs, target, cards, 'クイーンボンバー', '廃棄');
      // 同時に手札がなくなったら、先に捨てた人から上がる
      if (!target.isFinished && handIsEmpty(target.hand)) this.finishService.finish(gs, target);
    }
  }

  private jeanneDArc({ gs, player }: RuleContext): void {
    const target = this.othersFrom(gs, player)[0];
    if (target) this.discard(gs, target, this.strongest(gs, target, 2), 'ジャンヌダルク', '最強カードを捨てた');
  }

  private discardStrongestOfAll({ gs, player }: RuleContext, effect: EffectName, count: number): void {
    for (const target of [...this.othersFrom(gs, player), player]) {
      if (!target.isFinished) this.discard(gs, target, this.strongest(gs, target, count), effect, '最強カードを捨てた');
    }
  }

  private thief({ gs, player }: RuleContext): void {
    const target = this.othersFrom(gs, player)[0];
    if (target) this.take(target, player, this.strongest(gs, target, 1), 'シーフ');
  }

  private jokerSeize({ gs, player }: RuleContext): void {
    const target = this.othersFrom(gs, player)[0];
    if (target) this.take(target, player, this.jokersOf(target).slice(0, 1), 'ジョーカー請求');
  }

  private nero({ gs, player }: RuleContext): void {
    for (const target of this.othersFrom(gs, player)) {
      this.take(target, player, this.strongest(gs, target, 1), 'ネロ');
    }
  }

  private takeJokers({ gs, player }: RuleContext, effect: EffectName, max: number): void {
    let remaining = max;
    for (const target of this.othersFrom(gs, player)) {
      const jokers = this.jokersOf(target).slice(0, remaining);
      this.take(target, player, jokers, effect);
      remaining -= jokers.length;
    }
  }

  private kingsPrivilege({ gs, player }: RuleContext): void {
    const left = this.neighbor(gs, player, -1);
    if (!left) return;
    [player.hand, left.hand] = [left.hand, player.hand];
    this.log(player, '王の特権', `${left.name}と手札を交換`);
  }

  private async redFive({ gs, player }: RuleContext): Promise<void> {
    const target = await this.chooseOther(gs, player, '赤い5：手札を混ぜるプレイヤーを選んでください');
    if (!target) return;
    this.redistribute(gs, [player, target]);
    this.log(player, '赤い5', `${target.name}と手札を混ぜて配り直した`);
  }

  private cyclone({ gs, player }: RuleContext): void {
    this.redistribute(gs, gs.players.filter(p => !p.isFinished));
    this.log(player, 'サイクロン', '全員の手札を混ぜて配り直した');
  }

  private gloriousRevolution({ gs }: RuleContext): void {
    const daifugo = gs.players.find(p => p.rank === PlayerRank.DAIFUGO);
    if (!daifugo) return;
    gs.forcedDaihinminIds.push(daifugo.id);
    this.log(daifugo, '名誉革命', 'は大貧民に転落する');
  }

  private async industrialRevolution({ gs, player }: RuleContext): Promise<void> {
    const controller = this.playerControllers.get(player.id);
    for (const target of this.othersFrom(gs, player)) {
      const chosen = await controller?.chooseCardsFromOpponentHand(
        [...handGetCards(target.hand)], 1, `産業革命：${target.name}の手札から1枚選んでください`
      ) ?? [];
      this.take(target, player, chosen.slice(0, 1), '産業革命');
    }
  }

  private async deathSentence({ gs, player }: RuleContext): Promise<void> {
    const target = await this.chooseOther(gs, player, '死の宣告：次にパスすると敗北するプレイヤーを選んでください');
    if (!target) return;
    gs.deathSentenceTarget = target.id;
    this.log(player, '死の宣告', `${target.name}はパスすると敗北`);
  }

  private async shininasai({ gs, player }: RuleContext): Promise<void> {
    const target = await this.chooseOther(gs, player, '死になさい革命：大貧民にするプレイヤーを選んでください');
    if (!target) return;
    gs.forcedDaihinminIds.push(target.id);
    this.log(player, '死になさい革命', `${target.name}は大貧民になる`);
  }

  private async blackMarket({ gs, player }: RuleContext): Promise<void> {
    const target = await this.chooseOther(gs, player, '闇市：交換相手を選んでください');
    if (!target) return;
    const count = Math.min(2, handSize(player.hand));
    const given = await this.chooseExactly(player, count, `闇市：${target.name}に渡すカードを${count}枚選んでください`);
    const received = this.strongest(gs, target, 2);
    this.give(player, target, given, '闇市');
    this.take(target, player, received, '闇市');
  }

  private async nineGamble({ gs, player }: RuleContext): Promise<void> {
    const target = await this.chooseOther(gs, player, '9賭け：手札を1枚捨てさせるプレイヤーを選んでください');
    if (!target) return;
    const hand = handGetCards(target.hand);
    this.discard(gs, target, [hand[nextRandomInt(gs, hand.length)]], '9賭け', '捨てた');
  }

  private async nineShuffle({ gs, player }: RuleContext): Promise<void> {
    const controller = this.playerControllers.get(player.id);
    const others = this.othersFrom(gs, player);
    if (!controller || others.length < 2) return;
    const order = [...await controller.choosePlayerOrder(others, '9シャッフル：対戦相手の新しい席順を選んでください')];
    // 上がった人と自分の席は動かさない
    const ids = new Set(others.map(p => p.id));
    gs.players = gs.players.map(p => ids.has(p.id) ? order.shift()! : p);
    gs.currentPlayerIndex = gs.players.indexOf(player);
    this.log(player, '9シャッフル', '席順を変えた');
  }

  private async claim({ gs, player }: RuleContext, effect: EffectName): Promise<void> {
    const target = await this.chooseOther(gs, player, `${effect}：カードを要求するプレイヤーを選んでください`);
    const rank = target && await this.playerControllers.get(player.id)
      ?.chooseCardRank(`${effect}：${target.name}から欲しいカードを宣言してください`);
    if (!target || !rank) return;
    const card = handGetCards(target.hand).find(c => c.rank === rank);
    if (card) this.take(target, player, [card], effect);
    else this.log(player, effect, `${target.name}は${rank}を持っていなかった`);
  }

  private async endCountdown({ gs, player }: RuleContext): Promise<void> {
    const count = await this.playerControllers.get(player.id)
      ?.chooseCountdownValue(10, 50, '終焉のカウントダウン：何回目のパスで敗北にしますか？');
    if (count === undefined) return;
    gs.endCountdownValue = count;
    this.log(player, '終焉のカウントダウン', `${count}回目のパスで敗北`);
  }

  private babaOchi({ gs, player }: RuleContext): void {
    const target = this.othersFrom(gs, player).find(p => this.jokersOf(p).length > 0);
    if (target) this.finishService.defeat(gs, target);
  }

  private async yagiriNoWatashi({ gs, player }: RuleContext): Promise<void> {
    const target = await this.chooseOther(gs, player, '矢切の渡し：カードを渡すプレイヤーを選んでください');
    if (!target) return;
    const cards = await this.chooseExactly(player, 1, `矢切の渡し：${target.name}に渡すカードを1枚選んでください`);
    this.give(player, target, cards, '矢切の渡し');
  }

  private async recover({ gs, player }: RuleContext, effect: EffectName, count: number): Promise<void> {
    await this.recoverFromDiscard(gs, player, player, effect, count);
  }

  private async zombie({ gs, player }: RuleContext): Promise<void> {
    const next = this.othersFrom(gs, player)[0];
    if (next) await this.recoverFromDiscard(gs, player, next, 'ゾンビ', 1);
  }

  private takePreviousCards({ gs, player }: RuleContext, effect: EffectName, count: number): void {
    const cards = fieldTakePreviousCards(gs.field, count);
    if (cards.length === 0) return;
    handAdd(player.hand, cards);
    this.log(player, effect, '直前のカードを回収', cards);
  }

  private async galaxyExpress999({ gs, player }: RuleContext): Promise<void> {
    if (handSize(player.hand) < 2) return;
    const cards = await this.chooseExactly(player, 2, '銀河鉄道999：捨てる2枚を選んでください');
    this.discard(gs, player, cards, '銀河鉄道999', '捨てた');
    await this.recoverFromDiscard(gs, player, player, '銀河鉄道999', 2);
  }

  private blackSeven({ gs, player, play }: RuleContext): void {
    const count = play.cards.filter(c => c.rank === '7' && getSuitColor(c.suit) === 'black').length;
    this.drawRandom(gs, player, count, '黒7');
  }

  private tyrant({ gs, player }: RuleContext): void {
    for (const target of this.othersFrom(gs, player)) this.drawRandom(gs, target, 1, '暴君');
  }

  private reKing(context: RuleContext): void {
    const { gs, player } = context;
    for (const target of [...this.othersFrom(gs, player), player]) {
      if (!target.isFinished) this.drawRandom(gs, target, this.countOf(context, 'K'), 'Re:KING');
    }
  }

  private async sevenPass({ gs, player }: RuleContext): Promise<void> {
    const next = this.othersFrom(gs, player)[0];
    if (!next) return;
    const cards = await this.chooseExactly(player, 1, `7渡し：${next.name}に渡すカードを1枚選んでください`);
    this.give(player, next, cards, '7渡し');
  }

  private async nineReturn(context: RuleContext): Promise<void> {
    const { gs, player } = context;
    const previous = this.othersFrom(gs, player).at(-1);
    if (!previous) return;
    const count = Math.min(this.countOf(context, '9'), handSize(player.hand));
    const cards = await this.chooseExactly(player, count, `9戻し：${previous.name}に渡すカードを${count}枚選んでください`);
    this.give(player, previous, cards, '9戻し');
  }

  private async discardChosen({ gs, player }: RuleContext, effect: EffectName, max: number): Promise<void> {
    const count = Math.min(max, handSize(player.hand));
    const cards = await this.chooseExactly(player, count, `${effect}：捨てるカードを${count}枚選んでください`);
    this.discard(gs, player, cards, effect, '捨てた');
  }

  private async kingPastor({ gs }: RuleContext): Promise<void> {
    const passes: { from: Player; to: Player; cards: Card[] }[] = [];
    for (const from of gs.players.filter(p => !p.isFinished)) {
      const to = this.neighbor(gs, from, 1);
      if (!to) return;
      passes.push({ from, to, cards: await this.chooseExactly(from, 1, `キング牧師：${to.name}に渡すカードを1枚選んでください`) });
    }
    // 全員が選び終えてから同時に渡す
    for (const { from, to, cards } of passes) this.give(from, to, cards, 'キング牧師');
  }

  private async fivePick(context: RuleContext): Promise<void> {
    const { gs, player } = context;
    const controller = this.playerControllers.get(player.id);
    let candidates = this.othersFrom(gs, player);
    for (let i = this.countOf(context, '5'); i > 0 && controller && candidates.length > 0; i--) {
      const target = await controller.choosePlayer(candidates, '5ピック：手札を見るプレイヤーを選んでください');
      candidates = candidates.filter(p => p.id !== target.id);
      this.log(target, '5ピック', 'の手札', [...handGetCards(target.hand)], [player.id]);
    }
  }

  private showNextPlayersCard({ gs, player }: RuleContext, effect: '弱見せ' | '強見せ', index: 0 | -1): void {
    const next = this.othersFrom(gs, player)[0];
    if (!next) return;
    const card = sortByStrength(handGetCards(next.hand), gs).at(index)!;
    this.log(next, effect, effect === '弱見せ' ? '最弱カードを公開' : '最強カードを公開', [card]);
  }

  private cartel({ gs }: RuleContext): void {
    const members = gs.players.filter(p => p.rank !== PlayerRank.DAIFUGO);
    for (const member of members) {
      if (member.isFinished) continue;
      this.log(member, 'カルテル', 'の手札', [...handGetCards(member.hand)], members.map(p => p.id));
    }
  }

  // ========== 共通の操作 ==========

  /** player の次の人から手番の順に並べた、まだ上がっていない他の人 */
  private othersFrom(gs: GameState, player: Player): Player[] {
    return playersInTurnOrder(gs, gs.players.indexOf(player)).filter(p => p !== player && !p.isFinished);
  }

  /** 手番の向きに関係なく、席順で隣の（上がっていない）人 */
  private neighbor(gs: GameState, player: Player, direction: 1 | -1): Player | undefined {
    const { players } = gs;
    const index = players.indexOf(player);
    return players
      .map((_, i) => players[(index + direction * (i + 1) + players.length * 2) % players.length])
      .find(p => p !== player && !p.isFinished);
  }

  private countOf({ play }: RuleContext, rank: Rank): number {
    return play.cards.filter(c => c.rank === rank).length;
  }

  private strongest(gs: GameState, player: Player, count: number): Card[] {
    return sortByStrength(handGetCards(player.hand), gs).slice(-count);
  }

  private jokersOf(player: Player): Card[] {
    return handGetCards(player.hand).filter(c => c.rank === 'JOKER');
  }

  /** そのカードを手放しても、禁止上がりにならないか */
  private canSpend(gs: GameState, player: Player, cards: readonly Card[]): boolean {
    return handSize(player.hand) > cards.length || !gs.ruleSettings.forbiddenFinish || !isForbiddenFinish(cards);
  }

  private async confirm(player: Player, prompt: string): Promise<boolean> {
    return await this.playerControllers.get(player.id)?.confirm(prompt) ?? false;
  }

  private async chooseOther(gs: GameState, player: Player, prompt: string): Promise<Player | undefined> {
    const others = this.othersFrom(gs, player);
    if (others.length === 0) return undefined;
    return this.playerControllers.get(player.id)?.choosePlayer(others, prompt);
  }

  private async chooseExactly(player: Player, count: number, prompt: string): Promise<Card[]> {
    if (count === 0) return [];
    return this.chooseCards(player, {
      validate: cards => cards.length === count ? { valid: true } : { valid: false, reason: `${count}枚選んでください` },
    }, prompt);
  }

  private async chooseOptionalCards(
    player: Player, isAllowed: (cards: Card[]) => boolean, prompt: string
  ): Promise<Card[]> {
    return this.chooseCards(player, {
      validate: cards => cards.length === 0 || isAllowed(cards)
        ? { valid: true }
        : { valid: false, reason: 'そのカードは選べません' },
    }, prompt);
  }

  private async chooseCards(player: Player, validator: Validator, prompt: string): Promise<Card[]> {
    const controller = this.playerControllers.get(player.id);
    if (!controller) return [];
    const cards = await controller.chooseCardsInHand(validator, prompt);
    const held = new Set(handGetCards(player.hand).map(c => c.id));
    if (!validator.validate(cards).valid || !cards.every(c => held.has(c.id))) {
      throw new Error(`Invalid card choice: ${prompt}`);
    }
    return cards;
  }

  private async recoverFromDiscard(
    gs: GameState, chooser: Player, receiver: Player, effect: EffectName, count: number
  ): Promise<void> {
    const max = Math.min(count, gs.discardPile.length);
    if (max === 0) return;
    const chosen = await this.playerControllers.get(chooser.id)?.chooseCardsFromDiscard(
      gs.discardPile, max,
      receiver === chooser
        ? `${effect}：捨て札から${max}枚まで回収できます`
        : `${effect}：捨て札から1枚選んで${receiver.name}に渡してください`
    ) ?? [];
    const ids = new Set(chosen.slice(0, max).map(c => c.id));
    const cards = gs.discardPile.filter(c => ids.has(c.id));
    if (cards.length === 0) return;
    gs.discardPile = gs.discardPile.filter(c => !ids.has(c.id));
    handAdd(receiver.hand, cards);
    this.log(chooser, effect, receiver === chooser ? '回収した' : `${receiver.name}に渡した`, cards);
  }

  private drawRandom(gs: GameState, player: Player, count: number, effect: EffectName): void {
    const cards: Card[] = [];
    while (cards.length < count && gs.discardPile.length > 0) {
      cards.push(...gs.discardPile.splice(nextRandomInt(gs, gs.discardPile.length), 1));
    }
    if (cards.length === 0) return;
    handAdd(player.hand, cards);
    this.log(player, effect, '捨て札から引いた', cards);
  }

  /** 全員の手札を混ぜて、元と同じ枚数ずつ配り直す */
  private redistribute(gs: GameState, players: Player[]): void {
    const cards = shuffled(gs, players.flatMap(p => p.hand.cards));
    for (const player of players) player.hand.cards = cards.splice(0, handSize(player.hand));
  }

  private discard(gs: GameState, player: Player, cards: Card[], effect: EffectName, message: string): void {
    if (cards.length === 0) return;
    handRemove(player.hand, cards);
    gs.discardPile.push(...cards);
    this.log(player, effect, message, cards);
  }

  private give(from: Player, to: Player, cards: Card[], effect: EffectName): void {
    if (cards.length === 0) return;
    handRemove(from.hand, cards);
    handAdd(to.hand, cards);
    this.log(from, effect, `${to.name}に渡した`, cards);
  }

  private take(from: Player, to: Player, cards: Card[], effect: EffectName): void {
    if (cards.length === 0) return;
    handRemove(from.hand, cards);
    handAdd(to.hand, cards);
    this.log(to, effect, `${from.name}から貰った`, cards);
  }

  private async showCutIn(effect: EffectName): Promise<void> {
    await this.presentationRequester.requestCutIns([toCutIn(effect)]);
  }

  private log(player: Player, effect: EffectName, message: string, cards?: Card[], visibleTo?: string[]): void {
    this.presentationRequester.addLog({
      type: 'effect', playerName: player.name, message, cards, effectNames: [effect], visibleTo,
    });
  }
}

function cardSetKey(cards: readonly Card[]): string {
  return cards.map(c => c.id).sort().join();
}
