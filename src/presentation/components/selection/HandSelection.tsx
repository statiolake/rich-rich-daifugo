import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { SelectionRequest, useSelectionStore } from '../../store/selectionStore';
import { useGameStore } from '../../store/gameStore';
import { findSelectableCardIds } from '../../../core/rules/candidates/PlayCandidates';
import { SelectionPanel } from './SelectionPanel';

interface HandSelectionProps {
  request: Extract<SelectionRequest, { type: 'hand' }>;
}

/** 手札からの選択を決定・パスする。カード自体は UnifiedCardLayer で選ぶ */
export const HandSelection: React.FC<HandSelectionProps> = ({ request }) => {
  const selectedCards = useSelectionStore(state => state.selectedCards);
  const hand = useGameStore(state => state.gameState?.players.find(p => p.id === state.localPlayerId)?.hand);

  const canSelectAny = useMemo(
    () => findSelectableCardIds(
      hand?.cards ?? [], [], cards => request.validator.validate(cards).valid, request.prompt === undefined
    ).size > 0,
    [hand, request]
  );

  const result = request.validator.validate(selectedCards);
  const isPass = selectedCards.length === 0;
  const effects = (result.valid && result.triggeredEffects) || [];

  const buttonClass = (): string => {
    if (!result.valid) return 'game-btn text-white';
    if (!isPass) return 'game-btn-success';
    return canSelectAny ? 'game-btn-secondary' : 'game-btn-danger animate-pulse';
  };
  const passLabel = request.prompt === undefined ? 'パス' : result.valid ? '使わない' : '決定';

  return (
    <SelectionPanel prompt={request.prompt}>
      {!isPass && (
        <div className="flex flex-wrap gap-2 justify-center max-w-4xl px-4 text-sm font-bold">
          {result.reason && (
            <span className={`text-white px-4 py-2 rounded-lg shadow-lg ${result.valid ? 'bg-emerald-600' : 'bg-red-600'}`}>
              {result.reason}
            </span>
          )}
          {effects.map(effect => (
            <span key={effect} className="bg-gradient-to-r from-yellow-500 to-amber-500 text-black px-4 py-2 rounded-lg shadow-lg">
              {effect}
            </span>
          ))}
        </div>
      )}
      <motion.button
        whileTap={result.valid ? { scale: 0.95 } : {}}
        onClick={() => request.resolve(selectedCards)}
        disabled={!result.valid}
        className={buttonClass()}
      >
        {isPass ? passLabel : '決定'}
      </motion.button>
    </SelectionPanel>
  );
};
