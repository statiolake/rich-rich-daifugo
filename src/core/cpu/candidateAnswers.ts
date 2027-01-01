import { Card, RANKS } from '../domain/card/Card';
import { handGetCards } from '../domain/card/Hand';
import { Play } from '../domain/card/Play';
import { GameState } from '../domain/game/GameState';
import { CoreAction } from '../domain/player/CoreAction';
import { enumeratePlayCandidates, enumerateSelections } from '../rules/candidates/PlayCandidates';
import { TriggerEffect } from '../rules/effects/TriggerEffectAnalyzer';
import { sortByStrength } from '../rules/strength/CardStrength';
import { Question } from './Question';

/** 手札や捨て札から何枚か選ぶとき、組み合わせを全部は比べずに絞り込む数 */
const MAX_COMBINATIONS = 80;

/** 答えの候補 */
export interface Candidate {
  action: CoreAction;
  /** 選ぶカード。カードを選ぶ問いでなければ空 */
  cards: readonly Card[];
  /** カードを場に出すときの役 */
  play?: Play;
  effects: readonly TriggerEffect[];
}

/** 問いに対する答えの候補を並べる。どれも許される答えで、1つ以上ある */
export function candidateAnswers(question: Question, playerId: string, gameState: GameState): Candidate[] {
  switch (question.type) {
    case 'PLAY': {
      const candidates: Candidate[] = [];
      for (const cards of [...enumeratePlayCandidates(handOf(playerId, gameState)), []]) {
        const result = question.validator.validate(cards);
        if (result.valid) candidates.push({ ...selectCards(cards), play: result.play, effects: result.triggeredEffects ?? [] });
      }
      if (candidates.length === 0) throw new Error('CPU が出せるカードがなく、パスもできません');
      return candidates;
    }
    case 'HAND': {
      const hand = sortByStrength(handOf(playerId, gameState), gameState);
      const choices = handSelections(hand, cards => question.validator.validate(cards).valid);
      if (choices.length === 0) throw new Error(`CPU が選べるカードがありません: ${question.prompt}`);
      return choices.map(selectCards);
    }
    case 'DISCARD_PILE':
      // 何も拾わないのが最善のことも多い
      return [[], ...combinationsUpTo(sortByStrength(question.cards, gameState).reverse(), question.maxCount)]
        .map(selectCards);
    case 'OPPONENT_HAND':
      return [[], ...combinationsUpTo(question.cards, question.maxCount)].map(selectCards);
    case 'PLAYER':
      return question.players.map(p => answer({ type: 'PLAYER_SELECTION', playerId: p.id }));
    case 'RANK':
      return [...RANKS, 'JOKER' as const].map(rank => answer({ type: 'RANK_SELECTION', rank }));
    case 'ORDER':
      return permutations(question.players.map(p => p.id)).map(playerIds => answer({ type: 'PLAYER_ORDER', playerIds }));
    case 'COUNT': {
      const { min, max } = question;
      const values = [0, 1, 2, 3, 5, 8, 13, 21, max - min].map(offset => Math.min(min + offset, max));
      return [...new Set(values)].map(value => answer({ type: 'COUNTDOWN_VALUE', value }));
    }
    case 'CONFIRM':
      return [false, true].map(accepted => answer({ type: 'CONFIRM', accepted }));
  }
}

/** 特殊ルールで手放すカードの選び方。枚数だけが決まっているときは、その枚数の組み合わせを並べる */
function handSelections(hand: readonly Card[], isAllowed: (cards: Card[]) => boolean): Card[][] {
  const seen = new Map<string, Card[]>();
  const add = (cards: Card[]): void => {
    if (isAllowed(cards)) seen.set(cards.map(c => c.id).sort().join(), cards);
  };
  for (const cards of enumerateSelections(hand)) add(cards);
  add([]);
  const sizes = new Set([...seen.values()].map(cards => cards.length));
  for (const size of sizes) {
    for (const cards of combinations(hand, size, MAX_COMBINATIONS)) add(cards);
  }
  return [...seen.values()];
}

function handOf(playerId: string, gameState: GameState): readonly Card[] {
  return handGetCards(gameState.players.find(p => p.id === playerId)!.hand);
}

function selectCards(cards: readonly Card[]): Candidate {
  return { action: { type: 'CARD_SELECTION', cardIds: cards.map(c => c.id) }, cards, effects: [] };
}

function answer(action: CoreAction): Candidate {
  return { action, cards: [], effects: [] };
}

function combinationsUpTo(cards: readonly Card[], maxCount: number): Card[][] {
  return Array.from({ length: Math.min(maxCount, cards.length) }, (_, i) =>
    combinations(cards, i + 1, MAX_COMBINATIONS)).flat();
}

/** items から count 個を選ぶ組み合わせを、先頭に近いものから最大 limit 個まで並べる */
function combinations<T>(items: readonly T[], count: number, limit: number): T[][] {
  // 組み合わせが limit を超えるなら、先頭のほうの要素だけから選ぶ
  let pool = items.length;
  while (pool > count && binomial(pool, count) > limit) pool--;
  const result: T[][] = [];
  const extend = (start: number, chosen: T[]): void => {
    if (chosen.length === count) {
      result.push(chosen);
      return;
    }
    for (let i = start; i <= pool - (count - chosen.length); i++) extend(i + 1, [...chosen, items[i]]);
  };
  if (count <= items.length) extend(0, []);
  return result;
}

function binomial(n: number, k: number): number {
  let result = 1;
  for (let i = 1; i <= k; i++) result = result * (n - k + i) / i;
  return result;
}

/** 並べ替えをすべて列挙する。5人以上では多すぎるので、先頭の4人だけを入れ替える */
function permutations<T>(items: readonly T[]): T[][] {
  const permute = (rest: readonly T[]): T[][] => rest.length === 0
    ? [[]]
    : rest.flatMap((item, i) => permute(rest.filter((_, j) => j !== i)).map(tail => [item, ...tail]));
  return permute(items.slice(0, 4)).map(head => [...head, ...items.slice(4)]);
}
