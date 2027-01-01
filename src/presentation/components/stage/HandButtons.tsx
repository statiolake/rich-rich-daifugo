import { GamePhaseType } from '../../../core/domain/game/GameState';
import { Card, Suit } from '../../../core/domain/card/Card';
import { isForbiddenFinish } from '../../../core/rules/validators/PlayValidator';
import { useHandSelection } from '../../hooks/useHandSelection';
import { useViewport } from '../../hooks/useViewport';
import { useGameStore } from '../../store/gameStore';
import { useSelectionStore } from '../../store/selectionStore';
import { useTableStore } from '../../store/tableStore';
import { handSlot } from '../../table/handLayout';

const SUIT_NAMES: Record<Suit, string> = {
  [Suit.SPADE]: 'スペードの',
  [Suit.HEART]: 'ハートの',
  [Suit.DIAMOND]: 'ダイヤの',
  [Suit.CLUB]: 'クラブの',
  [Suit.JOKER]: '',
};

const cardName = (card: Card): string => card.suit === Suit.JOKER ? 'ジョーカー' : SUIT_NAMES[card.suit] + card.rank;

/** 3D で描いた自分の手札に重ねる、透明なボタン */
export const HandButtons: React.FC = () => {
  const gameState = useGameStore(state => state.gameState);
  const localPlayerId = useGameStore(state => state.localPlayerId);
  const toggleCard = useSelectionStore(state => state.toggleCard);
  const hoverCard = useTableStore(state => state.hoverCard);
  const selection = useHandSelection();
  const viewport = useViewport();

  const hand = gameState?.players.find(p => p.id === localPlayerId)?.hand.cards ?? [];
  if (!gameState || gameState.phase === GamePhaseType.RESULT) return null;
  const isLastCardForbidden = gameState.ruleSettings.forbiddenFinish && hand.length === 1 && isForbiddenFinish(hand);

  return hand.map((card, index) => {
    const slot = handSlot(index, hand.length, viewport);
    return (
      <button
        key={card.id}
        data-silent
        disabled={!selection}
        aria-label={cardName(card)}
        aria-pressed={selection?.selectedIds.has(card.id) ?? false}
        onClick={() => toggleCard(card)}
        onPointerEnter={() => hoverCard(card.id)}
        onPointerLeave={() => hoverCard(null)}
        onFocus={() => hoverCard(card.id)}
        onBlur={() => hoverCard(null)}
        className="absolute rounded-lg focus-visible:outline-offset-0"
        style={{
          left: slot.x - slot.width / 2,
          // 選ぶと持ち上がる分まで、上に広げておく
          top: slot.y - slot.height * .74,
          width: slot.width,
          height: slot.height * 1.24,
          transform: `rotate(${-slot.rotation}rad)`,
        }}
      >
        {isLastCardForbidden && <span className="text-red-500 text-7xl font-black">✕</span>}
      </button>
    );
  });
};
