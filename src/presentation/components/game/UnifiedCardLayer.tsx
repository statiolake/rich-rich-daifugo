import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '../../store/gameStore';
import { useSelectionStore } from '../../store/selectionStore';
import { useViewport } from '../../hooks/useViewport';
import { hiddenPlacement, layoutCards } from '../../utils/cardLayout';
import { GamePhaseType } from '../../../core/domain/game/GameState';
import { CardFactory } from '../../../core/domain/card/Card';
import { findSelectableCardIds } from '../../../core/rules/candidates/PlayCandidates';
import { isForbiddenFinish } from '../../../core/rules/validators/PlayValidator';
import { Card } from '../card/Card';

const DECK = CardFactory.createDeck();

/** 54枚のカードを常に描き、ゲーム状態が変わるたびに新しい位置へ動かす */
export const UnifiedCardLayer: React.FC = () => {
  const gameState = useGameStore(state => state.gameState);
  const localPlayerId = useGameStore(state => state.localPlayerId);
  const request = useSelectionStore(state => state.request);
  const selectedCards = useSelectionStore(state => state.selectedCards);
  const toggleCard = useSelectionStore(state => state.toggleCard);
  const viewport = useViewport();

  const placements = useMemo(
    () => gameState && layoutCards(gameState, localPlayerId, viewport),
    [gameState, localPlayerId, viewport]
  );
  const hand = useMemo(
    () => gameState?.players.find(p => p.id === localPlayerId)?.hand.cards ?? [],
    [gameState, localPlayerId]
  );
  const selectableIds = useMemo(
    () => request?.type === 'hand'
      ? findSelectableCardIds(
          hand, selectedCards, cards => request.validator.validate(cards).valid, request.prompt === undefined)
      : new Set<string>(),
    [hand, request, selectedCards]
  );

  if (!gameState || !placements || gameState.phase === GamePhaseType.RESULT) return null;

  const isSelecting = request?.type === 'hand';
  const isLastCardForbidden = gameState.ruleSettings.forbiddenFinish && hand.length === 1 && isForbiddenFinish(hand);
  const hidden = hiddenPlacement(viewport);

  const highlightClass = (cardId: string): string => {
    if (isLastCardForbidden) return 'opacity-50';
    if (!selectableIds.has(cardId)) return '';
    return selectedCards.some(c => c.id === cardId)
      ? 'drop-shadow-[0_0_40px_rgba(250,204,21,1)]'
      : 'ring-2 ring-blue-400 border-blue-300 border-2 drop-shadow-[0_0_30px_rgba(96,165,250,0.95)]';
  };

  return (
    <div className="fixed inset-0 pointer-events-none" style={{ zIndex: 50 }}>
      {DECK.map(card => {
        const placement = placements.get(card.id) ?? hidden;
        const isClickable = isSelecting && placement.isInLocalHand;
        return (
          <motion.div
            key={card.id}
            className={isClickable ? 'absolute pointer-events-auto' : 'absolute'}
            style={{ left: 0, top: 0, zIndex: placement.zIndex }}
            initial={{ x: hidden.x, y: hidden.y, opacity: 0 }}
            animate={{
              x: placement.x,
              y: placement.y,
              rotate: placement.rotation,
              scale: placement.isVisible ? 1 : 0.8,
              opacity: placement.isVisible ? 1 : 0,
            }}
            transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
          >
            <Card
              card={card}
              isSelected={selectedCards.some(c => c.id === card.id)}
              isFaceUp={placement.isFaceUp}
              cardCount={placement.stackCount}
              onClick={isClickable ? () => toggleCard(card) : undefined}
              className={placement.isInLocalHand ? highlightClass(card.id) : ''}
            />
            {placement.isInLocalHand && isLastCardForbidden && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-red-600 text-6xl font-bold">
                ✕
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
};
