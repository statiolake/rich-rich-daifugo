import { create } from 'zustand';
import { CardFactory } from '../../core/domain/card/Card';
import { GameState } from '../../core/domain/game/GameState';
import { CardMove, planCardMoves } from '../table/cardMoves';
import { CardZones, locateCards } from '../table/cardZones';

/** 54枚すべて。画面では、どこにあるカードも常に描いておく */
export const DECK = CardFactory.createDeck();
const DECK_IDS = DECK.map(card => card.id);

/** 何も動かないときにも、パスなどを目で追えるように置く間 */
const PASS_MS = 480;
/** パスの吹き出しを出しておく時間 */
const PASS_BUBBLE_MS = 1100;

let nextPassId = 0;

interface TableStore {
  /** まだゲームが始まっていなければ null */
  zones: CardZones | null;
  /** 直前に起きた移動。起きるたびに新しい配列になる */
  moves: CardMove[];
  /** たったいまパスした人。同じ人が続けてパスしても区別できるよう番号を付ける */
  recentPass: { playerId: string; id: number } | null;
  /** 動きを見せ終わる時刻（performance.now） */
  settledAt: number;
  /** 指している自分の手札 */
  hoveredCardId: string | null;

  update: (gameState: GameState) => void;
  showPass: (playerId: string) => void;
  hoverCard: (cardId: string | null) => void;
  clear: () => void;
}

export const useTableStore = create<TableStore>((set, get) => ({
  zones: null,
  moves: [],
  recentPass: null,
  settledAt: 0,
  hoveredCardId: null,

  update: (gameState) => {
    const previous = get().zones;
    const zones = locateCards(gameState, DECK_IDS);
    // 途中の状態から始まったときは、そこまでの動きを見せずに並べる
    const { moves, totalMs } = previous ? planCardMoves(previous, zones) : { moves: [], totalMs: 0 };
    set({
      zones,
      moves: moves.length > 0 ? moves : get().moves,
      settledAt: Math.max(get().settledAt, performance.now() + totalMs),
    });
  },

  showPass: (playerId) => {
    const pass = { playerId, id: nextPassId++ };
    set(state => ({ recentPass: pass, settledAt: Math.max(state.settledAt, performance.now() + PASS_MS) }));
    setTimeout(() => {
      if (get().recentPass === pass) set({ recentPass: null });
    }, PASS_BUBBLE_MS);
  },

  hoverCard: hoveredCardId => set({ hoveredCardId }),

  clear: () => set({ zones: null, moves: [], recentPass: null, settledAt: 0, hoveredCardId: null }),
}));
