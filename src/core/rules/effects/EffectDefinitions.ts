import { getSuitColor } from '../../domain/card/Card';
import { Play, representativeCard } from '../../domain/card/Play';
import { GameState } from '../../domain/game/GameState';
import { Player } from '../../domain/player/Player';
import { CutIn } from '../../domain/presentation/PresentationRequester';

interface EffectSource {
  player: Player;
  play: Play;
}

interface EffectDefinition {
  /** カットインの色 */
  variant: CutIn['variant'];
  /** 状態を書き換えるだけで済む効果。カードの移動や選択を伴うものは SpecialRuleExecutor が行う */
  apply?: (gameState: GameState, source: EffectSource) => void;
}

/** オーメン・超革命・核爆弾により、革命状態がもう変わらなくなっているか */
export function isRevolutionFixed(gs: GameState): boolean {
  return gs.isOmenActive || gs.isSuperRevolutionActive || gs.isNuclearBombActive;
}

function flipRevolution(gs: GameState): void {
  if (isRevolutionFixed(gs)) return;
  gs.isRevolution = !gs.isRevolution;
  countRevolution(gs);
}

/** 四民平等: 1ゲーム中に革命が4回起きたら、全員平民で終わる */
function countRevolution(gs: GameState): void {
  gs.revolutionCount++;
  if (!gs.ruleSettings.shiminByodo || gs.revolutionCount < 4) return;
  gs.isEveryoneHeimin = true;
  gs.isRevolution = false;
  gs.revolutionCount = 0;
}

function cancelElevenBack(gs: GameState): void {
  gs.isElevenBack = false;
  gs.elevenBackDuration = 0;
}

function reverseTurnOrder(gs: GameState): void {
  gs.isReversed = !gs.isReversed;
}

function lockColor(gs: GameState, { play }: EffectSource): void {
  gs.colorLock = getSuitColor(representativeCard(play).suit);
}

/** すべての効果の見せ方と、状態への作用 */
const DEFINITIONS = {
  '砂嵐': { variant: 'red' },
  '革命': { variant: 'red', apply: flipRevolution },
  '革命終了': { variant: 'blue', apply: flipRevolution },
  '階段革命': { variant: 'red', apply: flipRevolution },
  '階段革命終了': { variant: 'blue', apply: flipRevolution },
  'イレブンバック': { variant: 'blue', apply: gs => { gs.isElevenBack = true; } },
  'イレブンバック解除': { variant: 'blue', apply: cancelElevenBack },
  '4止め': { variant: 'blue' },
  '8切り': { variant: 'green' },
  '救急車': { variant: 'red' },
  'ろくろ首': { variant: 'red' },
  'エンペラー': { variant: 'gold', apply: flipRevolution },
  'エンペラー終了': { variant: 'blue', apply: flipRevolution },
  'クーデター': { variant: 'red', apply: flipRevolution },
  'クーデター終了': { variant: 'blue', apply: flipRevolution },
  'オーメン': { variant: 'yellow', apply: gs => { flipRevolution(gs); gs.isOmenActive = true; } },
  '大革命＋即勝利': { variant: 'gold', apply: flipRevolution },
  '5スキップ': { variant: 'blue' },
  '10飛び': { variant: 'green' },
  '7渡し': { variant: 'blue' },
  '7付け': { variant: 'blue' },
  '10捨て': { variant: 'red' },
  'クイーンボンバー': { variant: 'red' },
  '9リバース': { variant: 'blue', apply: reverseTurnOrder },
  'スペ3返し': { variant: 'green' },
  'ダウンナンバー': { variant: 'blue' },
  'ラッキーセブン': { variant: 'gold', apply: (gs, { player }) => { gs.luckySeven = { playerId: player.id }; } },
  'マークしばり': { variant: 'blue', apply: (gs, { play }) => { gs.suitLock = representativeCard(play).suit; } },
  '数字しばり': { variant: 'blue', apply: gs => { gs.numberLock = true; } },
  '激縛り': { variant: 'red', apply: (gs, { play }) => { gs.suitLock = representativeCard(play).suit; gs.numberLock = true; } },
  'Q解き': { variant: 'gold', apply: gs => { gs.suitLock = null; gs.numberLock = false; } },
  '6戻し': { variant: 'green', apply: cancelElevenBack },
  'ナナサン革命': { variant: 'red', apply: flipRevolution },
  'ナナサン革命終了': { variant: 'blue', apply: flipRevolution },
  '色縛り': { variant: 'blue', apply: lockColor },
  'キングの行進': { variant: 'gold' },
  '33返し': { variant: 'gold' },
  '暗殺': { variant: 'red' },
  '5切り': { variant: 'green' },
  '6切り': { variant: 'green' },
  '7切り': { variant: 'green' },
  'ジョーカー革命': { variant: 'gold', apply: flipRevolution },
  'ジョーカー革命終了': { variant: 'blue', apply: flipRevolution },
  'Qリバース': { variant: 'blue', apply: reverseTurnOrder },
  'Kリバース': { variant: 'blue', apply: reverseTurnOrder },
  'スペ2返し': { variant: 'green' },
  '2バック': { variant: 'blue', apply: gs => { gs.isTwoBack = !gs.isTwoBack; } },
  'ゾンビ': { variant: 'green' },
  'サタン': { variant: 'red' },
  '栗拾い': { variant: 'green' },
  '銀河鉄道999': { variant: 'gold' },
  '黒7': { variant: 'blue' },
  '9クイック': { variant: 'green' },
  '9戻し': { variant: 'blue' },
  '強化Jバック': { variant: 'gold', apply: gs => { gs.isElevenBack = true; gs.elevenBackDuration = 2; } },
  'フリーメイソン': { variant: 'green' },
  'ダミアン': { variant: 'red', apply: gs => { gs.isDamianActive = true; } },
  '5ピック': { variant: 'blue' },
  '弱見せ': { variant: 'green' },
  '強見せ': { variant: 'red' },
  '暴君': { variant: 'red' },
  'ジョーカー返し': { variant: 'gold' },
  '7カウンター': { variant: 'blue' },
  '偶数制限': { variant: 'blue', apply: gs => { gs.parityRestriction = 'even'; } },
  '奇数制限': { variant: 'blue', apply: gs => { gs.parityRestriction = 'odd'; } },
  '10フリ': { variant: 'green', apply: gs => { gs.isTenFreeActive = true; } },
  '死者蘇生': { variant: 'gold' },
  'ジャンヌダルク': { variant: 'gold' },
  'ブラッディメアリ': { variant: 'red' },
  'キング牧師': { variant: 'gold' },
  'Re:KING': { variant: 'gold' },
  'DEATH': { variant: 'red' },
  'シーフ': { variant: 'blue' },
  '2桁封じ': { variant: 'blue', apply: gs => { gs.isDoubleDigitSealActive = true; } },
  'ホットミルク': { variant: 'yellow', apply: gs => { gs.hotMilkRestriction = 'warm'; } },
  'ジョーカー請求': { variant: 'gold' },
  'Qラブ': { variant: 'red' },
  'A税収': { variant: 'gold' },
  'ネロ': { variant: 'red' },
  '王の特権': { variant: 'gold' },
  '5色縛り': { variant: 'blue', apply: lockColor },
  '威厳': { variant: 'gold' },
  '赤い5': { variant: 'red' },
  '名誉革命': { variant: 'gold' },
  'アーサー': { variant: 'gold', apply: gs => { gs.isArthurActive = true; } },
  '産業革命': { variant: 'gold' },
  '死の宣告': { variant: 'red' },
  '闇市': { variant: 'gold' },
  '9賭け': { variant: 'yellow' },
  '9シャッフル': { variant: 'blue' },
  '6もらい': { variant: 'green' },
  '9もらい': { variant: 'green' },
  '終焉のカウントダウン': { variant: 'red' },
  'テレフォース': { variant: 'red', apply: gs => { gs.teleforceCountdown = 7; } },
  'Aじゃないか': { variant: 'gold' },
  '十字軍': { variant: 'gold', apply: flipRevolution },
  'オークション': { variant: 'gold' },
  '矢切の渡し': { variant: 'blue' },
  '8切り返し': { variant: 'green' },
  '10返し': { variant: 'blue' },
  '強化8切り': { variant: 'red' },
  '物資救援': { variant: 'gold' },
  '拾い食い': { variant: 'green' },
  'カルテル': { variant: 'blue' },
  'ギロチン時計': { variant: 'red' },
  '飛び連番革命': { variant: 'red', apply: flipRevolution },
  '飛び連番革命終了': { variant: 'blue', apply: flipRevolution },
  '宗教革命': { variant: 'gold', apply: gs => { gs.isReligiousRevolutionActive = true; gs.parityRestriction = 'odd'; countRevolution(gs); } },
  '超革命': { variant: 'gold', apply: gs => { flipRevolution(gs); gs.isSuperRevolutionActive = true; } },
  '超革命終了': { variant: 'blue', apply: gs => { flipRevolution(gs); gs.isSuperRevolutionActive = true; } },
  '革命流し': { variant: 'green' },
  'スペ階': { variant: 'gold' },
  'テポドン': { variant: 'gold', apply: flipRevolution },
  'どかん': { variant: 'gold' },
  'サザンクロス': { variant: 'gold', apply: flipRevolution },
  'サザンクロス終了': { variant: 'gold', apply: flipRevolution },
  '平安京流し': { variant: 'blue' },
  'サイクロン': { variant: 'red' },
  '粉々革命': { variant: 'gold' },
  '世露死苦革命': { variant: 'red', apply: flipRevolution },
  '世露死苦革命終了': { variant: 'red', apply: flipRevolution },
  '死になさい革命': { variant: 'red', apply: flipRevolution },
  '死になさい革命終了': { variant: 'red', apply: flipRevolution },
  'ババ落ち': { variant: 'red' },
  '核爆弾': { variant: 'red', apply: gs => { gs.isNuclearBombActive = true; } },
  '天和': { variant: 'gold' },
  'モノポリー': { variant: 'gold' },
  '融合革命': { variant: 'red', apply: flipRevolution },
  '融合革命終了': { variant: 'blue', apply: flipRevolution },
  '追革': { variant: 'red', apply: flipRevolution },
  '追革終了': { variant: 'blue', apply: flipRevolution },
  'カタパルト革命': { variant: 'red', apply: flipRevolution },
  'スペード返し': { variant: 'blue' },
  'バナナアイス': { variant: 'yellow' },
  '上がり流し': { variant: 'green' },
  '次期エース': { variant: 'gold' },
  'サルベージ': { variant: 'green' },
  '天変地異': { variant: 'gold' },
  '伏せ交換': { variant: 'gold' },
  '絶対王政': { variant: 'gold' },
  '独占禁止法': { variant: 'gold' },
  'ゲリラ兵': { variant: 'green' },
  '大富豪の余裕': { variant: 'gold' },
  '四民平等': { variant: 'gold' },
} satisfies Record<string, EffectDefinition>;

export type EffectName = keyof typeof DEFINITIONS;

export const EFFECT_DEFINITIONS: Readonly<Record<EffectName, EffectDefinition>> = DEFINITIONS;

export function toCutIn(effect: EffectName): CutIn {
  return { effect, variant: EFFECT_DEFINITIONS[effect].variant };
}
