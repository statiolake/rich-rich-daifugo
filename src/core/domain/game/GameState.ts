import { Player } from '../player/Player';
import { Field, createField } from './Field';
import { Card } from '../card/Card';
import { RuleSettings, DEFAULT_RULE_SETTINGS } from './RuleSettings';

export enum GamePhaseType {
  SETUP = 'SETUP',
  EXCHANGE = 'EXCHANGE',
  PLAY = 'PLAY',
  RESULT = 'RESULT',
}

/** 前のラウンドで起きた都落ち */
export interface CityFall {
  victimId: string; // 都落ちしたプレイヤー
  attackerId: string; // 代わりに1位になったプレイヤー
  aheadIds: string[]; // 都落ちした人より先に上がったプレイヤー全員
}

export interface GameState {
  players: Player[];
  currentPlayerIndex: number;
  field: Field;
  discardPile: Card[]; // 捨て札（場が流れたカードを蓄積）
  isRevolution: boolean;
  isElevenBack: boolean;
  elevenBackDuration: number; // 強化Jバック時の残り場流れ回数（通常0、強化Jバック時は2）
  isOmenActive: boolean; // オーメン発動後、以降革命が起きない
  isSuperRevolutionActive: boolean; // 超革命発動後、以降革命が固定される
  isReligiousRevolutionActive: boolean; // 宗教革命発動後、Q最強、A最弱となる
  isEightCutPending: boolean; // 8切りに割り込めるか（4止め・7カウンター・10返し・8切り返し）
  suitLock: string | null; // マークしばり（例: 'SPADE', 'HEART', 'DIAMOND', 'CLUB'）
  numberLock: boolean; // 数字しばり（階段の縛り）
  colorLock: 'red' | 'black' | null; // 色縛り（赤:ハート/ダイヤ、黒:スペード/クラブ）
  isReversed: boolean; // ターン順が逆転しているか（9リバース）
  isTwoBack: boolean; // 2バック状態（2を出すと場が流れるまで強さ逆転）
  isDamianActive: boolean; // ダミアン状態（6x3を出すと場が流れるまでパスした人は敗北）
  luckySeven: { playerId: string } | null; // ラッキーセブン（7x3を出したプレイヤー、無敗なら勝利）
  parityRestriction: 'even' | 'odd' | null; // 偶数/奇数制限（4で偶数のみ、5で奇数のみ）
  isTenFreeActive: boolean; // 10フリ状態（10を出した後、次のプレイヤーはどんなカードでも出せる）
  isDoubleDigitSealActive: boolean; // 2桁封じ状態（6を出すと場が流れるまでJ〜Kが出せなくなる）
  hotMilkRestriction: 'warm' | null; // ホットミルク制限（warm: ダイヤ/ハートのみ）
  isArthurActive: boolean; // アーサー状態（Kx3でジョーカーの強さが10〜Jの間になる）
  deathSentenceTarget: string | null; // 死の宣告対象プレイヤーID（パスすると敗北）
  endCountdownValue: number | null; // 終焉のカウントダウン残り値（パスごとに1減少、0でパスした人が敗北）
  teleforceCountdown: number | null; // テレフォースカウントダウン（7から0へ、ターン終了時に減少）
  partialLockSuits: string[] | null; // 片縛り（複数枚で一部スートが一致すると、そのスートを含む組み合わせのみ出せる）
  excludedCards: Card[]; // 強化8切りで除外されたカード（捨て札にも行かない）
  supplyAidUsed: boolean; // 物資救援使用済み
  scavengingUsed: boolean; // 拾い食い使用済み
  guillotineClockCount: number | null; // ギロチン時計カウント（n回目のパスで敗北）
  passCount: number; // 最後にカードが出てからのパスの回数
  turnNumber: number; // ゲーム開始からの通算の手番数
  rngState: number; // 乱数の状態
  round: number;
  phase: GamePhaseType;
  ruleSettings: RuleSettings;
  previousDaifugoId: string | null; // 前ラウンドの大富豪のプレイヤーID（都落ち用）
  previousDaihinminId: string | null; // 前ラウンドの大貧民のプレイヤーID（下剋上用）
  previousFugoId: string | null; // 前ラウンドの富豪のプレイヤーID（京落ち・府落ち用）
  consecutiveDaifugoWins: number; // 大富豪の連続勝利数（京落ち用）
  cityFall: CityFall | null; // 前のラウンドで起きた都落ち（村八分・賠償金・治安維持法・仇討ち禁止令用）
  isNuclearBombActive: boolean; // 核爆弾発動後、革命状態が固定される
  revolutionCount: number; // 現ラウンドの革命回数（四民平等用）
  forcedDaihinminIds: string[]; // 順位に関係なく大貧民になるプレイヤー（名誉革命・死になさい革命）
  isEveryoneHeimin: boolean; // このラウンドの結果が全員平民になるか（四民平等・Aじゃないか）
  isFirstTurn: boolean; // まだ誰もカードを出していないか（ダイヤ3スタート用）
  hasDaifugoPassedFirst: boolean; // 大富豪が最初にパスしたか（大富豪の余裕用）
  trumpRank: string | null; // 切り札/ドラの数字（配布時に決定、その数字が最強になる）
  blindCards: Card[]; // ブラインドカード（端数分のカードを伏せておく）
}

/**
 * @param seed 乱数の種。省略すると毎回違うゲームになる
 */
export function createGameState(
  players: Player[],
  ruleSettings: RuleSettings = DEFAULT_RULE_SETTINGS,
  seed: number = Math.floor(Math.random() * 2 ** 32)
): GameState {
  return {
    players,
    currentPlayerIndex: 0,
    field: createField(),
    discardPile: [],
    isRevolution: false,
    isElevenBack: false,
    elevenBackDuration: 0,
    isOmenActive: false,
    isSuperRevolutionActive: false,
    isReligiousRevolutionActive: false,
    isReversed: false,
    luckySeven: null,
    ...createFieldEffects(),
    deathSentenceTarget: null,
    endCountdownValue: null,
    teleforceCountdown: null,
    excludedCards: [],
    supplyAidUsed: false,
    scavengingUsed: false,
    guillotineClockCount: null,
    turnNumber: 0,
    rngState: seed,
    round: 1,
    phase: GamePhaseType.SETUP,
    ruleSettings,
    previousDaifugoId: null,
    previousDaihinminId: null,
    previousFugoId: null,
    consecutiveDaifugoWins: 0,
    cityFall: null,
    isNuclearBombActive: false,
    revolutionCount: 0,
    forcedDaihinminIds: [],
    isEveryoneHeimin: false,
    isFirstTurn: false,
    hasDaifugoPassedFirst: false,
    trumpRank: null,
    blindCards: [],
  };
}

/** ゲームを進めても元に影響しない複製を作る */
export function cloneGameState(gameState: GameState): GameState {
  // カードや役は作ったあと書き換えないので、入れ物だけを作り直す
  return {
    ...gameState,
    players: gameState.players.map(p => ({ ...p, hand: { cards: [...p.hand.cards] } })),
    field: { ...gameState.field, history: [...gameState.field.history] },
    discardPile: [...gameState.discardPile],
    excludedCards: [...gameState.excludedCards],
    blindCards: [...gameState.blindCards],
    forcedDaihinminIds: [...gameState.forcedDaihinminIds],
  };
}

/** 場が流れるまで続く効果の初期値 */
function createFieldEffects() {
  return {
    passCount: 0,
    isEightCutPending: false,
    suitLock: null,
    numberLock: false,
    colorLock: null,
    isTwoBack: false,
    isDamianActive: false,
    parityRestriction: null,
    isTenFreeActive: false,
    isDoubleDigitSealActive: false,
    hotMilkRestriction: null,
    isArthurActive: false,
    partialLockSuits: null,
  } satisfies Partial<GameState>;
}

/** 場が流れるまで続く効果をすべて解除する（11バックは持続回数があるので含まない） */
export function resetFieldEffects(gameState: GameState): void {
  Object.assign(gameState, createFieldEffects());
}

/** 階級や都落ちなど次のラウンドに響くものだけを残し、次のラウンドの開始前の状態にする */
export function advanceToNextRound(gameState: GameState): void {
  const { players, ruleSettings, rngState } = gameState;
  for (const player of players) {
    player.isFinished = false;
    player.finishPosition = null;
  }
  Object.assign(gameState, {
    ...createGameState(players, ruleSettings, rngState),
    round: gameState.round + 1,
    turnNumber: gameState.turnNumber,
    previousDaifugoId: gameState.previousDaifugoId,
    previousDaihinminId: gameState.previousDaihinminId,
    previousFugoId: gameState.previousFugoId,
    consecutiveDaifugoWins: gameState.consecutiveDaifugoWins,
    cityFall: gameState.cityFall,
  });
}
