import { Card } from '../../core/domain/card/Card';
import { GameState } from '../../core/domain/game/GameState';

const CARD_WIDTH = 64;
const CARD_HEIGHT = 96;
/** 裏向きの束で、1枚ごとにずらす幅 */
const STACK_STEP = 3;

export interface Viewport {
  width: number;
  height: number;
}

export interface CardPlacement {
  x: number;
  y: number;
  rotation: number;
  zIndex: number;
  isFaceUp: boolean;
  isVisible: boolean;
  isInLocalHand: boolean;
  /** 裏向きの手札の束の一番上なら、束の枚数 */
  stackCount?: number;
}

/** 自分が必ず下の席（0番）になるように数えた席の番号。観戦のときは最初の人が下に座る */
export function seatIndexOf(gameState: GameState, playerIndex: number, localPlayerId: string | null): number {
  const { players } = gameState;
  const localIndex = Math.max(0, players.findIndex(p => p.id === localPlayerId));
  return (playerIndex - localIndex + players.length) % players.length;
}

/** 席ごとの、手札を並べる場所の下端の中央。席は下から手番の順に並ぶ */
export function seatPosition(seatIndex: number, { width, height }: Viewport): { x: number; y: number } {
  return [
    { x: width * 0.5, y: height - 54 },
    { x: width * 0.1, y: height * 0.5 + CARD_HEIGHT / 2 },
    { x: width * 0.5, y: height * 0.15 + CARD_HEIGHT / 2 },
    { x: width * 0.9, y: height * 0.5 + CARD_HEIGHT / 2 },
  ][seatIndex];
}

/** 見えているカード（手札と場）の置き場所。含まれないカードは画面に出さない */
export function layoutCards(
  gameState: GameState, localPlayerId: string | null, viewport: Viewport
): Map<string, CardPlacement> {
  const placements = new Map<string, CardPlacement>();

  gameState.players.forEach((player, playerIndex) => {
    const { cards } = player.hand;
    const isLocal = player.id === localPlayerId;
    const seat = seatPosition(seatIndexOf(gameState, playerIndex, localPlayerId), viewport);
    const stackWidth = CARD_WIDTH + (cards.length - 1) * STACK_STEP;
    cards.forEach((card, i) => {
      placements.set(card.id, {
        x: isLocal ? handX(i, cards, viewport) : seat.x - stackWidth / 2 + i * STACK_STEP,
        y: seat.y - CARD_HEIGHT,
        rotation: 0,
        zIndex: 100 + i,
        isFaceUp: isLocal,
        isVisible: true,
        isInLocalHand: isLocal,
        stackCount: !isLocal && i === cards.length - 1 ? cards.length : undefined,
      });
    });
  });

  gameState.field.history.forEach(({ play }, playIndex) => {
    const step = CARD_WIDTH + 6;
    const left = viewport.width / 2 - ((play.cards.length - 1) * step + CARD_WIDTH) / 2;
    play.cards.forEach((card, i) => {
      placements.set(card.id, {
        x: left + i * step,
        y: viewport.height / 2 - CARD_HEIGHT / 2,
        rotation: (playIndex % 3 - 1) * 2,
        zIndex: 200 + playIndex * 10 + i,
        isFaceUp: true,
        isVisible: true,
        isInLocalHand: false,
      });
    });
  });

  return placements;
}

/** 手札にも場にもないカードの位置。場に吸い込まれるように消える */
export function hiddenPlacement(viewport: Viewport): CardPlacement {
  return {
    x: viewport.width / 2 - CARD_WIDTH / 2,
    y: viewport.height / 2 - CARD_HEIGHT / 2,
    rotation: 0,
    zIndex: 0,
    isFaceUp: false,
    isVisible: false,
    isInLocalHand: false,
  };
}

/** 画面の下に横一列に並べる。幅に収まらない枚数なら重ねる */
function handX(index: number, cards: readonly Card[], viewport: Viewport): number {
  const margin = 16;
  const step = Math.min(
    CARD_WIDTH + 8,
    (viewport.width - margin * 2 - CARD_WIDTH) / Math.max(1, cards.length - 1)
  );
  const left = (viewport.width - step * (cards.length - 1) - CARD_WIDTH) / 2;
  return left + index * step;
}
