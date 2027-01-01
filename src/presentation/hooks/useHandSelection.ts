import { useMemo } from 'react';
import { findSelectableCardIds } from '../../core/rules/candidates/PlayCandidates';
import { HandSelection } from '../scene/CardTroupe';
import { useGameStore } from '../store/gameStore';
import { useSelectionStore } from '../store/selectionStore';

/** 手札から選ぶことを求められているとき、いま選べるカードと選んでいるカード。求められていなければ null */
export function useHandSelection(): HandSelection | null {
  const request = useSelectionStore(state => state.request);
  const selectedCards = useSelectionStore(state => state.selectedCards);
  const hand = useGameStore(state => state.gameState?.players.find(p => p.id === state.localPlayerId)?.hand.cards);

  return useMemo(() => request?.type === 'hand' && hand ? {
    selectableIds: findSelectableCardIds(
      hand, selectedCards, cards => request.validator.validate(cards).valid, request.prompt === undefined),
    selectedIds: new Set(selectedCards.map(c => c.id)),
  } : null, [request, selectedCards, hand]);
}
