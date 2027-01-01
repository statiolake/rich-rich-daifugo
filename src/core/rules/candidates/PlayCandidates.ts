import { Card, RANKS, Rank, SUITS, Suit, getSuitColor } from '../../domain/card/Card';
import { handGetCards } from '../../domain/card/Hand';
import { GameState } from '../../domain/game/GameState';
import { Player } from '../../domain/player/Player';
import type { RuleEngine } from '../base/RuleEngine';

/** これより多い組ができる二列階段では、ペアの選び方を全ランクで揃えて数を抑える */
const MAX_DOUBLE_STAIR_PRODUCT = 256;

/**
 * 役になりうる組み合わせを重複なく列挙する。
 *
 * 手札の部分集合をすべて調べると枚数に対して指数的に増えるため、役の形から直接組み立てる。
 * 実際に出せるかどうか（ルールの有効・無効、場との強弱）は含まず、呼び出し側が検証する。
 *
 * @param required 必ず含めるカード。指定すると、それを含む組み合わせだけを列挙する
 */
export function* enumeratePlayCandidates(
  hand: readonly Card[],
  required: readonly Card[] = []
): Generator<Card[]> {
  const requiredIds = new Set(required.map(c => c.id));
  const seen = new Set<string>();

  for (const cards of enumerateShapes(hand, requiredIds)) {
    if (requiredIds.size > 0 && cards.filter(c => requiredIds.has(c.id)).length !== requiredIds.size) continue;
    const key = cards.map(c => c.id).sort().join();
    if (seen.has(key)) continue;
    seen.add(key);
    yield cards;
  }
}

/** プレイヤーが今出せる組み合わせを列挙する */
export function* enumerateValidPlays(
  player: Player,
  gameState: GameState,
  ruleEngine: RuleEngine,
  required: readonly Card[] = []
): Generator<Card[]> {
  for (const cards of enumeratePlayCandidates(handGetCards(player.hand), required)) {
    if (ruleEngine.validate(player, cards, gameState.field, gameState).valid) yield cards;
  }
}

/** プレイヤーが今出せる組み合わせが1つでもあるか */
export function canPlay(player: Player, gameState: GameState, ruleEngine: RuleEngine): boolean {
  return !enumerateValidPlays(player, gameState, ruleEngine).next().done;
}

/** バナナアイス（同色6枚の連番、ジョーカーで補える）になる組み合わせを列挙する */
export function* enumerateBananaIces(hand: readonly Card[]): Generator<Card[]> {
  const jokers = hand.filter(c => c.rank === 'JOKER');
  for (const color of ['red', 'black'] as const) {
    const byRank = groupByRank(hand.filter(c => getSuitColor(c.suit) === color));
    for (let start = 0; start + 6 <= RANKS.length; start++) {
      const groups = RANKS.slice(start, start + 6).map(r => byRank.get(r) ?? []);
      const missing = groups.filter(g => g.length === 0).length;
      if (missing > jokers.length) continue;
      for (const cards of product(groups.filter(g => g.length > 0))) {
        yield [...cards, ...jokers.slice(0, missing)];
      }
    }
  }
}

/**
 * 特殊ルールでカードを選ぶときの候補を列挙する: 何枚かを自由に選ぶ、同じ数字を選ぶ、バナナアイス
 *
 * 自由に選ぶ候補は枚数ごとに1つだけで、hand の先頭から補う。
 *
 * @param required 必ず含めるカード
 */
export function* enumerateSelections(
  hand: readonly Card[],
  required: readonly Card[] = []
): Generator<Card[]> {
  const requiredIds = new Set(required.map(c => c.id));
  const rest = hand.filter(c => !requiredIds.has(c.id));
  for (let count = 0; count <= rest.length; count++) {
    if (required.length + count > 0) yield [...required, ...rest.slice(0, count)];
  }
  for (const rank of [...RANKS, 'JOKER'] as Rank[]) {
    if (!required.every(c => c.rank === rank)) continue;
    for (const cards of subsets(rest.filter(c => c.rank === rank))) {
      if (required.length + cards.length > 0) yield [...required, ...cards];
    }
  }
  for (const cards of enumerateBananaIces(hand)) {
    if (cards.filter(c => requiredIds.has(c.id)).length === requiredIds.size) yield cards;
  }
}

/**
 * すでに選んだカードも含めて、選べる組み合わせの一部になるカードの ID
 *
 * @param isPlay 通常の手番の選択か。特殊ルールでの選択なら false
 */
export function findSelectableCardIds(
  hand: readonly Card[],
  selected: readonly Card[],
  isAllowed: (cards: Card[]) => boolean,
  isPlay: boolean
): Set<string> {
  const ids = new Set<string>();
  if (isPlay) {
    for (const cards of enumeratePlayCandidates(hand, selected)) {
      if (isAllowed(cards)) cards.forEach(c => ids.add(c.id));
    }
    return ids;
  }
  const selectedIds = new Set(selected.map(c => c.id));
  for (const card of hand) {
    const required = selectedIds.has(card.id) ? selected : [...selected, card];
    for (const cards of enumerateSelections(hand, required)) {
      if (!isAllowed(cards)) continue;
      ids.add(card.id);
      break;
    }
  }
  return ids;
}

function* enumerateShapes(hand: readonly Card[], requiredIds: ReadonlySet<string>): Generator<Card[]> {
  const byRank = groupByRank(hand);
  const of = (rank: Rank): Card[] => byRank.get(rank) ?? [];
  const find = (suit: Suit, rank: Rank): Card | undefined => of(rank).find(c => c.suit === suit);
  const jokerSets = subsets(of('JOKER'));

  // 同じ数字（ジョーカーの代用を含む）
  yield* jokerSets.filter(s => s.length > 0);
  for (const rank of RANKS) {
    for (const cards of subsets(of(rank))) {
      if (cards.length === 0) continue;
      for (const jokers of jokerSets) yield [...cards, ...jokers];
    }
  }

  // 階段・飛び階段
  for (const suit of SUITS) {
    for (let diff = 1; diff <= 6; diff++) {
      for (let start = 0; start < RANKS.length; start++) {
        const run: Card[] = [];
        for (let i = start; i < RANKS.length; i += diff) {
          const card = find(suit, RANKS[i]);
          if (!card) break;
          run.push(card);
          if (run.length >= 3) yield [...run];
        }
      }
    }
  }

  // 二列階段
  for (let start = 0; start < RANKS.length; start++) {
    const pairs: Card[][][] = [];
    for (let i = start; i < RANKS.length && of(RANKS[i]).length >= 2; i++) {
      const needed = of(RANKS[i]).filter(c => requiredIds.has(c.id)).length;
      const options = subsets(of(RANKS[i]))
        .filter(s => s.length === 2 && s.filter(c => requiredIds.has(c.id)).length === needed);
      if (options.length === 0) break;
      pairs.push(options);
      if (pairs.length < 3) continue;
      if (pairs.reduce((n, p) => n * p.length, 1) <= MAX_DOUBLE_STAIR_PRODUCT) {
        for (const combo of product(pairs)) yield combo.flat();
      } else {
        for (let k = 0; k < 6; k++) yield pairs.flatMap(p => p[k % p.length]);
      }
    }
  }

  // エンペラー
  for (let start = 0; start + 4 <= RANKS.length; start++) {
    for (const cards of product(RANKS.slice(start, start + 4).map(of))) {
      if (new Set(cards.map(c => c.suit)).size === 4) yield cards;
    }
  }

  // 女装
  for (const queens of subsets(of('Q'))) {
    for (const kings of subsets(of('K'))) {
      if (queens.length > 0 && queens.length === kings.length) yield [...queens, ...kings];
    }
  }

  // 固定の組み合わせ: トンネル、平安京流し、サイクロン
  const suited: Rank[][] = [['A', '2', '3'], ['7', '9', '4'], ['3', 'A', '9', '6']];
  for (const suit of SUITS) {
    for (const ranks of suited) {
      const cards = ranks.map(r => find(suit, r));
      if (cards.every(c => c !== undefined)) yield cards as Card[];
    }
  }

  // 死になさい革命、スペ階
  const shininasai = (['4', '2', '7', '3', 'A'] as const).map(r => find(Suit.SPADE, r));
  if (shininasai.every(c => c !== undefined)) yield shininasai as Card[];
  const [spadeTwo, spadeThree] = [find(Suit.SPADE, '2'), find(Suit.SPADE, '3')];
  if (spadeTwo && spadeThree) {
    for (const joker of of('JOKER')) yield [spadeTwo, joker, spadeThree];
  }

  // サザンクロス、世露死苦革命
  for (const [pairRank, a, b] of [['3', '9', '6'], ['4', '6', '9']] as const) {
    const pairs = subsets(of(pairRank)).filter(s => s.length === 2);
    for (const [pair, x, y] of product<Card | Card[]>([pairs, of(a), of(b)])) {
      yield [pair, x, y].flat();
    }
  }

  // 粉々革命
  for (const color of ['red', 'black']) {
    const cards = [...of('5'), ...of('7')].filter(c => getSuitColor(c.suit) === color);
    if (cards.length === 4) yield cards;
  }
}

function groupByRank(cards: readonly Card[]): Map<Rank, Card[]> {
  const groups = new Map<Rank, Card[]>();
  for (const card of cards) {
    const group = groups.get(card.rank);
    if (group) group.push(card);
    else groups.set(card.rank, [card]);
  }
  return groups;
}

function subsets<T>(items: readonly T[]): T[][] {
  return items.reduce<T[][]>((acc, item) => [...acc, ...acc.map(s => [...s, item])], [[]]);
}

function* product<T>(groups: readonly (readonly T[])[]): Generator<T[]> {
  if (groups.length === 0) {
    yield [];
    return;
  }
  const [head, ...rest] = groups;
  for (const item of head) {
    for (const tail of product(rest)) yield [item, ...tail];
  }
}
