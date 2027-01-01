import { useHandSelection } from '../../hooks/useHandSelection';
import { SelectionRequest, useSelectionStore } from '../../store/selectionStore';
import { SelectionPanel } from './SelectionPanel';

interface HandSelectionProps {
  request: Extract<SelectionRequest, { type: 'hand' }>;
}

/** 手札からの選択を決定・パスする。カード自体は HandButtons で選ぶ */
export const HandSelection: React.FC<HandSelectionProps> = ({ request }) => {
  const selectedCards = useSelectionStore(state => state.selectedCards);
  const canSelectAny = (useHandSelection()?.selectableIds.size ?? 0) > 0;

  const result = request.validator.validate(selectedCards);
  const isPass = selectedCards.length === 0;
  const effects = (result.valid && result.triggeredEffects) || [];

  const buttonClass = (): string => {
    if (!result.valid) return 'game-btn';
    if (!isPass) return 'game-btn-success';
    return canSelectAny ? 'game-btn-secondary' : 'game-btn-danger';
  };
  const passLabel = request.prompt === undefined ? 'パス' : result.valid ? '使わない' : '決定';

  return (
    <SelectionPanel prompt={request.prompt}>
      {!isPass && (
        <div className="flex flex-wrap gap-2 justify-center max-w-4xl px-4 text-sm font-bold">
          {result.reason && (
            <span className={`px-4 py-1.5 ${result.valid ? 'bg-emerald-800/90' : 'bg-red-800/90'}`}>
              {result.reason}
            </span>
          )}
          {effects.map(effect => (
            <span key={effect} className="px-4 py-1.5 bg-gold text-ink">
              {effect}
            </span>
          ))}
        </div>
      )}
      <button
        onClick={() => request.resolve(selectedCards)}
        disabled={!result.valid}
        className={buttonClass()}
      >
        {isPass ? passLabel : '決定'}
      </button>
    </SelectionPanel>
  );
};
