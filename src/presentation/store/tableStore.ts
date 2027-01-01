import { create } from 'zustand';
import { CardFactory } from '../../core/domain/card/Card';
import { GameState } from '../../core/domain/game/GameState';
import { CardMove, planCardMoves } from '../table/cardMoves';
import { CardZones, locateCards } from '../table/cardZones';

/** 54枚すべて。画面では、どこにあるカードも常に描いておく */
export const DECK = CardFactory.createDeck();
const DECK_IDS = DECK.map(card => card.id);

/** 何も動かないときにも、パスなどを目で追えるように置く間 */
const CALL_MS = 480;
/** 吹き出しを出しておく時間 */
const CALL_BUBBLE_MS = 1100;

let nextCallId = 0;

/** 手番を使わなかった人に出す吹き出し */
export interface TurnCall {
  kind: 'pass' | 'skip';
  playerIds: readonly string[];
  /** 同じ人に続けて出しても区別できる番号 */
  id: number;
}

interface TableStore {
  /** まだゲームが始まっていなければ null */
  zones: CardZones | null;
  /** 直前に起きた移動。起きるたびに新しい配列になる */
  moves: CardMove[];
  /** たったいま出た吹き出し */
  recentCall: TurnCall | null;
  /** 動きを見せ終わる時刻（performance.now） */
  settledAt: number;
  /** 指している自分の手札 */
  hoveredCardId: string | null;

  update: (gameState: GameState) => void;
  showCall: (kind: TurnCall['kind'], playerIds: readonly string[]) => void;
  hoverCard: (cardId: string | null) => void;
  clear: () => void;
}

export const useTableStore = create<TableStore>((set, get) => ({
  zones: null,
  moves: [],
  recentCall: null,
  settledAt: 0,
  hoveredCardId: null,

  update: (gameState) => {
    const zones = locateCards(gameState, DECK_IDS);
    const { moves, totalMs } = planCardMoves(get().zones, zones);
    set({
      zones,
      moves: moves.length > 0 ? moves : get().moves,
      settledAt: Math.max(get().settledAt, performance.now() + totalMs),
    });
  },

  showCall: (kind, playerIds) => {
    const call = { kind, playerIds, id: nextCallId++ };
    set(state => ({ recentCall: call, settledAt: Math.max(state.settledAt, performance.now() + CALL_MS) }));
    setTimeout(() => {
      if (get().recentCall === call) set({ recentCall: null });
    }, CALL_BUBBLE_MS);
  },

  hoverCard: hoveredCardId => set({ hoveredCardId }),

  clear: () => set({ zones: null, moves: [], recentCall: null, settledAt: 0, hoveredCardId: null }),
}));
