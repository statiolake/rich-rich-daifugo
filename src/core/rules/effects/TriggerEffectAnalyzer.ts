import { Card, Rank, Suit, getSuitColor } from '../../domain/card/Card';
import { Play, PlayType, isPairOf, isQuadOf, isSingleOf, isTripleOf } from '../../domain/card/Play';
import { GameState } from '../../domain/game/GameState';
import { PlayerRank } from '../../domain/player/PlayerRank';
import { EFFECT_DEFINITIONS, EffectName, isRevolutionFixed } from './EffectDefinitions';
import { findFieldOverride } from './FieldOverrides';
import { RevolutionName, findRevolution } from './Revolutions';

export type TriggerEffect = EffectName;

/** 革命状態が固定されていても、革命以外の効果は起こるもの */
const REVOLUTIONS_WITH_SIDE_EFFECT: readonly RevolutionName[] = [
  '大革命＋即勝利', 'テポドン', '十字軍', '死になさい革命', '融合革命', '追革',
];

/**
 * トリガーエフェクトアナライザー
 * カードのプレイによって発動するエフェクトを判定する
 *
 * 設計方針：
 * - すべてのエフェクト発動条件のロジックをここに集約
 * - エフェクトの「検出」と「適用」を分離
 * - テスト可能な純粋関数として実装
 */
export class TriggerEffectAnalyzer {
  /**
   * 現在の手番のプレイヤーが play を出したときに発動するエフェクトを、適用する順に返す
   *
   * @param gameState play を場に加える前の状態
   */
  analyze(play: Play, gameState: GameState): TriggerEffect[] {
    const rules = gameState.ruleSettings;
    const fieldPlay = gameState.field.currentPlay;
    const has = (rank: Rank): boolean => play.cards.some(c => c.rank === rank);
    const fieldHas = (rank: Rank): boolean => fieldPlay?.cards.some(c => c.rank === rank) ?? false;
    const hasDiscard = gameState.discardPile.length > 0;
    const isDaihinmin = gameState.players[gameState.currentPlayerIndex]?.rank === PlayerRank.DAIHINMIN;

    const revolutionEffect = this.revolutionEffect(play, gameState);
    const enhancedJBack = rules.enhancedJBack && isTripleOf(play, 'J');

    const conditions: [TriggerEffect | null, boolean][] = [
      // 場のカードに対する返し技
      [fieldPlay && findFieldOverride(play, fieldPlay, gameState), true],
      ['平安京流し', !fieldPlay && play.type === PlayType.HEIANKYO_FLOW],
      ['砂嵐', rules.sandstorm && isTripleOf(play, '3')],

      // 革命
      [revolutionEffect, true],
      ['核爆弾', rules.nuclearBomb && revolutionEffect !== null && play.cards.length >= 6],
      ['革命流し', rules.revolutionFlow && revolutionEffect !== null && has('8')],
      ['ババ落ち', rules.babaOchi && revolutionEffect !== null && play.cards.length >= 5 &&
        play.cards.filter(c => c.rank === 'JOKER').length === 1],
      ['粉々革命', play.type === PlayType.KONAGONA],

      // 強さの変化
      [gameState.isElevenBack ? 'イレブンバック解除' : 'イレブンバック', has('J') && !enhancedJBack],
      ['強化Jバック', enhancedJBack],
      ['6戻し', rules.sixReturn && gameState.isElevenBack && has('6')],
      ['2バック', rules.twoBack && has('2')],
      ['アーサー', rules.arthur && isTripleOf(play, 'K')],

      // 8切りへの割り込み
      ['4止め', rules.fourStop && gameState.isEightCutPending && isPairOf(play, '4')],
      ['7カウンター', rules.sevenCounter && gameState.isEightCutPending &&
        play.cards.some(c => c.rank === '7' && c.suit === Suit.SPADE)],
      ['8切り返し', rules.eightCounter && gameState.isEightCutPending && has('8')],
      ['10返し', rules.tenCounter && gameState.isEightCutPending && this.isTenCounter(play, fieldPlay)],

      // 場を流す
      ['8切り', rules.eightCut && has('8')],
      ['矢切の渡し', rules.yagiriNoWatashi && has('8')],
      ['強化8切り', rules.enhancedEightCut && isTripleOf(play, '8')],
      ['5切り', rules.fiveCut && gameState.isRevolution && has('5')],
      ['6切り', rules.sixCut && gameState.isRevolution && has('6')],
      ['7切り', rules.sevenCut && gameState.isRevolution && has('7')],
      ['救急車', rules.ambulance && isPairOf(play, '9')],
      ['ろくろ首', rules.rokurokubi && isPairOf(play, '6')],
      ['威厳', rules.dignity && play.type === PlayType.STAIR && has('J') && has('Q') && has('K')],
      ['スペ階', play.type === PlayType.SPADE_STAIR],

      // 縛り・制限
      ['Q解き', rules.queenRelease && (gameState.suitLock !== null || gameState.numberLock) && has('Q')],
      ...this.lockEffects(play, gameState),
      ['5色縛り', rules.fiveColorLock && !gameState.colorLock && this.countOf(play, '5') === 1 &&
        play.cards.every(c => c.rank === '5' || c.rank === 'JOKER')],
      ['偶数制限', rules.evenRestriction && has('4')],
      ['奇数制限', rules.oddRestriction && has('5')],
      ['2桁封じ', rules.doubleDigitSeal && has('6')],
      ['ホットミルク', rules.hotMilk && has('9') && fieldHas('3')],
      ['10フリ', rules.tenFree && has('10')],

      // 手番の操作
      ['5スキップ', rules.fiveSkip && has('5')],
      ['フリーメイソン', rules.freemason && has('6')],
      ['10飛び', rules.tenSkip && has('10')],
      ['9リバース', rules.nineReverse && has('9')],
      ['Qリバース', rules.queenReverse && has('Q')],
      ['Kリバース', rules.kingReverse && has('K')],
      ['9クイック', rules.nineQuick && has('9')],
      ['Qラブ', rules.queenLove && has('Q') && play.type !== PlayType.STAIR],

      // 条件付きの勝敗
      ['ラッキーセブン', rules.luckySeven && isTripleOf(play, '7')],
      ['ダミアン', rules.damian && isTripleOf(play, '6')],
      ['死の宣告', rules.deathSentence && isQuadOf(play, '4')],
      ['Aじゃないか', rules.aceJanaiKa && isQuadOf(play, 'A')],
      ['終焉のカウントダウン', rules.endCountdown && isDaihinmin && isSingleOf(play, '4') &&
        gameState.endCountdownValue === null],
      ['テレフォース', rules.teleforce && isSingleOf(play, '4') && gameState.teleforceCountdown === null],

      // カードの移動
      ['クイーンボンバー', rules.queenBomber && has('Q')],
      ['ジャンヌダルク', rules.jeanneDArc && isTripleOf(play, 'Q')],
      ['ブラッディメアリ', rules.bloodyMary && isTripleOf(play, 'Q')],
      ['DEATH', rules.death && isTripleOf(play, '4')],
      ['シーフ', rules.thief && isTripleOf(play, '4')],
      ['ジョーカー請求', rules.jokerSeize && has('4')],
      ['ネロ', rules.nero && isTripleOf(play, 'K')],
      ['王の特権', rules.kingsPrivilege && isTripleOf(play, 'K')],
      ['赤い5', rules.redFive && (isSingleOf(play, '5', Suit.HEART) || isSingleOf(play, '5', Suit.DIAMOND))],
      ['産業革命', rules.industrialRevolution && isQuadOf(play, '3')],
      ['闇市', rules.blackMarket && isTripleOf(play, 'A')],
      ['オークション', rules.auction && isTripleOf(play, '10')],
      ['サイクロン', play.type === PlayType.CYCLONE],
      ['9賭け', rules.nineGamble && has('9')],
      ['9シャッフル', rules.nineShuffle && isPairOf(play, '9')],
      ['6もらい', rules.sixClaim && has('6')],
      ['9もらい', rules.nineClaim && has('9')],
      ['キングの行進', rules.kingsMarch && has('K') && hasDiscard],
      ['ゾンビ', rules.zombie && isTripleOf(play, '3') && hasDiscard],
      ['サタン', rules.satan && isTripleOf(play, '6')],
      ['栗拾い', rules.chestnutPicking && has('9')],
      ['死者蘇生', rules.resurrection && has('4') && fieldPlay !== null],
      ['銀河鉄道999', rules.galaxyExpress999 && isTripleOf(play, '9')],
      ['黒7', rules.blackSeven && hasDiscard &&
        play.cards.some(c => c.rank === '7' && getSuitColor(c.suit) === 'black')],
      ['7渡し', rules.sevenPass && has('7')],
      ['7付け', rules.sevenAttach && has('7')],
      ['9戻し', rules.nineReturn && has('9')],
      ['10捨て', rules.tenDiscard && has('10')],
      ['暴君', rules.tyrant && has('2') && hasDiscard],
      ['キング牧師', rules.kingPastor && has('K')],
      ['Re:KING', rules.reKing && has('K') && hasDiscard],
      ['A税収', rules.aceTax && has('A') && fieldPlay !== null],

      // 情報公開
      ['5ピック', rules.fivePick && has('5')],
      ['弱見せ', rules.weakShow && has('9')],
      ['強見せ', rules.strongShow && has('6')],
      ['カルテル', rules.cartel && isDaihinmin && play.type === PlayType.STAIR && has('3') && has('4') && has('5')],
    ];

    return conditions.flatMap(([effect, isTriggered]) => effect && isTriggered ? [effect] : []);
  }

  private revolutionEffect(play: Play, gameState: GameState): TriggerEffect | null {
    const rules = gameState.ruleSettings;
    // 名誉革命は革命の代わりに起こる。落とす相手の大富豪がいなければ、ふつうの革命になる
    if (rules.gloriousRevolution && isQuadOf(play, '4') &&
      gameState.players.some(p => p.rank === PlayerRank.DAIFUGO)) {
      return '名誉革命';
    }

    const name = findRevolution(play, gameState.field.currentPlay, rules);
    if (!name) return null;
    if (isRevolutionFixed(gameState) && !REVOLUTIONS_WITH_SIDE_EFFECT.includes(name)) return null;

    const endName = `${name}終了`;
    return gameState.isRevolution && endName in EFFECT_DEFINITIONS ? endName as TriggerEffect : name;
  }

  /** 前のプレイと条件が揃ったときに掛かる縛り */
  private lockEffects(play: Play, gameState: GameState): [TriggerEffect, boolean][] {
    const rules = gameState.ruleSettings;
    const fieldPlay = gameState.field.currentPlay;
    if (!fieldPlay) return [];

    const suit = this.commonValue(play, c => c.suit);
    const suitLock = rules.suitLock && !gameState.suitLock &&
      suit !== null && suit === this.commonValue(fieldPlay, c => c.suit);

    const numberLock = rules.numberLock && !gameState.numberLock &&
      play.type === PlayType.STAIR && fieldPlay.type === PlayType.STAIR;

    const color = this.commonValue(play, c => getSuitColor(c.suit));
    const colorLock = rules.colorLock && !gameState.colorLock &&
      color !== null && color === this.commonValue(fieldPlay, c => getSuitColor(c.suit));

    const strictLock = rules.strictLock && suitLock && numberLock;
    return [
      ['激縛り', strictLock],
      ['マークしばり', suitLock && !strictLock],
      ['数字しばり', numberLock && !strictLock],
      ['色縛り', colorLock],
    ];
  }

  /** ジョーカー以外の全カードに共通する値。揃っていなければ null */
  private commonValue<T>(play: Play, valueOf: (card: Card) => T): T | null {
    const values = new Set(play.cards.filter(c => c.rank !== 'JOKER').map(valueOf));
    return values.size === 1 ? [...values][0] : null;
  }

  private countOf(play: Play, rank: Rank): number {
    return play.cards.filter(c => c.rank === rank).length;
  }

  /** 場の8と同じスートの10を含むか */
  private isTenCounter(play: Play, fieldPlay: Play | null): boolean {
    const eightSuits = fieldPlay?.cards.filter(c => c.rank === '8').map(c => c.suit) ?? [];
    return play.cards.some(c => c.rank === '10' && eightSuits.includes(c.suit));
  }
}
