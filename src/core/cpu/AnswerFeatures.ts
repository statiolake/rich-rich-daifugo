import { Card, RANKS, Rank, SUITS, Suit } from '../domain/card/Card';
import { PlayType, representativeCard } from '../domain/card/Play';
import { fieldGetAllCards } from '../domain/game/Field';
import { GameState, resetFieldEffects } from '../domain/game/GameState';
import { Player } from '../domain/player/Player';
import { PlayerRank } from '../domain/player/PlayerRank';
import { playersInTurnOrder } from '../phase/handlers/FinishService';
import { EIGHT_CUT_EFFECTS, FIELD_CLEAR_EFFECTS } from '../phase/PlayPhase';
import { EFFECT_DEFINITIONS, EffectName, isRevolutionFixed } from '../rules/effects/EffectDefinitions';
import { isStrengthReversed } from '../rules/strength/CardStrength';
import { isForbiddenFinish } from '../rules/validators/PlayValidator';
import { Candidate } from './candidateAnswers';
import { Question } from './Question';

const ALL_RANKS: readonly Rank[] = [...RANKS, 'JOKER'];
const ALL_SUITS: readonly Suit[] = [...SUITS, Suit.JOKER];
const PLAY_TYPES = Object.values(PlayType);
const PLAYER_RANKS = Object.values(PlayerRank);
const EFFECTS = Object.keys(EFFECT_DEFINITIONS) as EffectName[];
/** 長い名前から探さないと、「9戻し」の中の別の効果に当たる */
const EFFECTS_BY_LENGTH = [...EFFECTS].sort((a, b) => b.length - a.length);
const QUESTION_TYPES: readonly Question['type'][] = [
  'PLAY', 'HAND', 'DISCARD_PILE', 'OPPONENT_HAND', 'PLAYER', 'RANK', 'ORDER', 'COUNT', 'CONFIRM',
];
const SUIT_INDEX = new Map(ALL_SUITS.map((suit, i) => [suit, i]));
const RANK_INDEX = new Map(ALL_RANKS.map((rank, i) => [rank, i]));
const EFFECT_INDEX = new Map(EFFECTS.map((effect, i) => [effect, i]));

/** 特徴として見る、手番の近い相手の人数 */
const MAX_OTHERS = 3;
const MAX_HAND = 20;

let featureCount = 0;
/** 番号を size 個まとめて取る */
function block(size: number): (index: number) => number {
  const offset = featureCount;
  featureCount += size;
  return index => offset + Math.max(0, Math.min(size - 1, index));
}

// 番号は学習済みの重みと対応するので、並びや大きさを変えたら学習し直す
const F = {
  // 問いの文脈
  question: block(QUESTION_TYPES.length),
  prompt: block(EFFECTS.length + 1),
  ownRank: block(PLAYER_RANKS.length + 1),
  ownSize: block(MAX_HAND),
  otherSize: block(MAX_OTHERS * (MAX_HAND + 1)),
  otherRank: block(MAX_OTHERS * (PLAYER_RANKS.length + 1)),
  finishedCount: block(4),
  fieldType: block(PLAY_TYPES.length + 1),
  fieldRank: block(2 * ALL_RANKS.length),
  fieldOwner: block(MAX_OTHERS + 2),
  trump: block(ALL_RANKS.length + 1),
  goneCount: block(ALL_RANKS.length * 5),
  // 答えたあと
  flag: block(24),
  parity: block(3),
  suitLock: block(5),
  colorLock: block(3),
  teleforce: block(9),
  passClock: block(8),
  revolutionCount: block(4),
  card: block(ALL_RANKS.length * ALL_SUITS.length),
  rankCount: block(2 * ALL_RANKS.length * 5),
  size: block(MAX_HAND + 1),
  finishable: block(6),
  rankKinds: block(ALL_RANKS.length),
  spare: block(7),
  isPass: block(1),
  played: block(ALL_RANKS.length * 2),
  playType: block(PLAY_TYPES.length),
  effect: block(EFFECTS.length),
  targetSeat: block(MAX_OTHERS),
  targetSize: block(MAX_HAND),
  targetRank: block(PLAYER_RANKS.length + 1),
  rank: block(ALL_RANKS.length),
  ownRankCount: block(5),
  hiddenRankCount: block(5),
  count: block(6),
  accept: block(2),
  orderSize: block(MAX_OTHERS * (MAX_HAND + 1)),
};

export const FEATURE_COUNT = featureCount;

const promptEffects = new Map<string, number>();

/** 説明文に出てくる効果の番号。なければ0 */
function promptIndex(question: Question): number {
  if (question.type === 'PLAY') return 0;
  // 名前や枚数が変わるだけの文が多いので、調べた結果を覚えておく
  const known = promptEffects.get(question.prompt);
  if (known !== undefined) return known;
  const effect = EFFECTS_BY_LENGTH.find(name => question.prompt.includes(name));
  const index = effect ? EFFECT_INDEX.get(effect)! + 1 : 0;
  promptEffects.set(question.prompt, index);
  return index;
}

const rankIndex = (player: Player): number => player.rank ? PLAYER_RANKS.indexOf(player.rank) + 1 : 0;
const sizeIndex = (player: Player): number => player.isFinished ? 0 : Math.min(MAX_HAND, player.hand.cards.length);

function countRanks(cards: readonly Card[]): number[] {
  const counts = new Array<number>(ALL_RANKS.length).fill(0);
  for (const card of cards) counts[RANK_INDEX.get(card.rank)!]++;
  return counts;
}

/**
 * 問いと答えを、当てはまる特徴の番号の一覧にする
 *
 * 答える人に見えないもの（他の人の手札や伏せ札の中身）は使わない。
 */
export class AnswerFeatures {
  /** どの答えにも共通する特徴 */
  readonly shared: number[] = [];
  private player: Player;
  private others: Player[];
  private goneCounts: number[];
  private handCounts: number[];

  constructor(private question: Question, private playerId: string, private gameState: GameState) {
    const { players, field } = gameState;
    this.player = players.find(p => p.id === playerId)!;
    this.others = playersInTurnOrder(gameState, players.indexOf(this.player)).slice(1);
    this.goneCounts = countRanks([...gameState.discardPile, ...fieldGetAllCards(field)]);
    this.handCounts = countRanks(this.player.hand.cards);

    const out = this.shared;
    out.push(F.question(QUESTION_TYPES.indexOf(question.type)), F.prompt(promptIndex(question)));
    out.push(F.ownRank(rankIndex(this.player)), F.ownSize(this.player.hand.cards.length - 1));
    this.others.slice(0, MAX_OTHERS).forEach((other, seat) => {
      out.push(F.otherSize(seat * (MAX_HAND + 1) + sizeIndex(other)));
      out.push(F.otherRank(seat * (PLAYER_RANKS.length + 1) + rankIndex(other)));
    });
    out.push(F.finishedCount(players.filter(p => p.isFinished).length));
    const fieldPlay = field.currentPlay;
    out.push(F.fieldType(fieldPlay ? PLAY_TYPES.indexOf(fieldPlay.type) + 1 : 0));
    if (fieldPlay) {
      const reversed = isStrengthReversed(gameState) ? ALL_RANKS.length : 0;
      out.push(F.fieldRank(reversed + RANK_INDEX.get(representativeCard(fieldPlay).rank)!));
      out.push(F.fieldOwner(this.others.findIndex(p => p.id === field.currentPlayerId) + 1));
    }
    out.push(F.trump(gameState.trumpRank ? RANK_INDEX.get(gameState.trumpRank as Rank)! + 1 : 0));
    this.goneCounts.forEach((count, i) => out.push(F.goneCount(i * 5 + Math.min(4, count))));
  }

  /** candidate で答えたときだけの特徴 */
  of(candidate: Candidate): number[] {
    const { question, player, gameState } = this;
    const { action, cards, play, effects } = candidate;
    const out: number[] = [];

    let hand: readonly Card[] = player.hand.cards;
    if (question.type === 'PLAY' || question.type === 'HAND') {
      hand = cards.length > 0 ? hand.filter(c => !cards.includes(c)) : hand;
      if (cards.length === 0) out.push(F.isPass(0));
    } else if (cards.length > 0) {
      hand = [...hand, ...cards];
    }

    let after = gameState;
    if (play) {
      after = { ...gameState };
      for (const effect of effects) {
        EFFECT_DEFINITIONS[effect].apply?.(after, { player, play });
        out.push(F.effect(EFFECT_INDEX.get(effect)!));
      }
      if (effects.some(e => FIELD_CLEAR_EFFECTS.includes(e) || EIGHT_CUT_EFFECTS.includes(e))) {
        resetFieldEffects(after);
        after.isElevenBack = after.isElevenBack && after.elevenBackDuration > 1;
      }
      const { rank } = representativeCard(play);
      out.push(F.played((isStrengthReversed(gameState) ? ALL_RANKS.length : 0) + RANK_INDEX.get(rank)!));
      out.push(F.playType(PLAY_TYPES.indexOf(play.type)));
    }
    this.pushState(out, after);
    this.pushHand(out, hand, isStrengthReversed(after));

    switch (action.type) {
      case 'PLAYER_SELECTION': {
        const seat = this.others.findIndex(p => p.id === action.playerId);
        const target = this.others[seat];
        out.push(F.targetSeat(seat), F.targetSize(target.hand.cards.length), F.targetRank(rankIndex(target)));
        break;
      }
      case 'RANK_SELECTION': {
        const index = RANK_INDEX.get(action.rank)!;
        const total = action.rank === 'JOKER' ? 2 : 4;
        out.push(F.rank(index), F.ownRankCount(this.handCounts[index]));
        out.push(F.hiddenRankCount(total - this.handCounts[index] - this.goneCounts[index]));
        break;
      }
      case 'PLAYER_ORDER':
        action.playerIds.slice(0, MAX_OTHERS).forEach((id, seat) => {
          out.push(F.orderSize(seat * (MAX_HAND + 1) + sizeIndex(this.others.find(p => p.id === id)!)));
        });
        break;
      case 'COUNTDOWN_VALUE':
        out.push(F.count(Math.floor(action.value / 10)));
        break;
      case 'CONFIRM':
        out.push(F.accept(action.accepted ? 1 : 0));
        break;
    }
    return out;
  }

  private pushState(out: number[], gs: GameState): void {
    const flags = [
      gs.isRevolution, gs.isElevenBack, gs.isTwoBack, isStrengthReversed(gs), gs.isReligiousRevolutionActive,
      isRevolutionFixed(gs), gs.isReversed, gs.isDamianActive, gs.isArthurActive, gs.isTenFreeActive,
      gs.isDoubleDigitSealActive, gs.hotMilkRestriction !== null, gs.numberLock, gs.partialLockSuits !== null,
      gs.luckySeven?.playerId === this.playerId, gs.luckySeven !== null && gs.luckySeven.playerId !== this.playerId,
      gs.deathSentenceTarget === this.playerId, gs.deathSentenceTarget !== null && gs.deathSentenceTarget !== this.playerId,
      gs.forcedDaihinminIds.includes(this.playerId), gs.forcedDaihinminIds.some(id => id !== this.playerId),
      gs.isEveryoneHeimin, gs.cityFall?.victimId === this.playerId, gs.isFirstTurn, gs.supplyAidUsed,
    ];
    flags.forEach((isOn, i) => { if (isOn) out.push(F.flag(i)); });
    out.push(F.parity(gs.parityRestriction === null ? 0 : gs.parityRestriction === 'even' ? 1 : 2));
    out.push(F.suitLock(gs.suitLock === null ? 4 : SUIT_INDEX.get(gs.suitLock as Suit)!));
    out.push(F.colorLock(gs.colorLock === null ? 0 : gs.colorLock === 'red' ? 1 : 2));
    out.push(F.teleforce(gs.teleforceCountdown === null ? 8 : gs.teleforceCountdown));
    const clock = Math.min(gs.endCountdownValue ?? 99, gs.guillotineClockCount ?? 99);
    out.push(F.passClock(clock - 1));
    out.push(F.revolutionCount(gs.revolutionCount));
  }

  private pushHand(out: number[], hand: readonly Card[], isReversed: boolean): void {
    let finishable = 0;
    for (const card of hand) {
      out.push(F.card(RANK_INDEX.get(card.rank)! * ALL_SUITS.length + SUIT_INDEX.get(card.suit)!));
      if (!isForbiddenFinish([card])) finishable++;
    }
    let kinds = 0;
    const offset = isReversed ? ALL_RANKS.length * 5 : 0;
    countRanks(hand).forEach((count, i) => {
      if (count === 0) return;
      kinds++;
      out.push(F.rankCount(offset + i * 5 + Math.min(4, count)));
    });
    out.push(F.size(hand.length), F.finishable(finishable), F.rankKinds(kinds), F.spare(hand.length - kinds));
  }
}
