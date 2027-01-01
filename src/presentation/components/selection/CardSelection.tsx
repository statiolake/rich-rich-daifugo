import { SelectionRequest, useSelectionStore } from '../../store/selectionStore';
import { Card } from '../card/Card';
import { SelectionPanel } from './SelectionPanel';

interface CardSelectionProps {
  request: Extract<SelectionRequest, { type: 'cards' }>;
}

export const CardSelection: React.FC<CardSelectionProps> = ({ request }) => {
  const selectedCards = useSelectionStore(state => state.selectedCards);
  const toggleCard = useSelectionStore(state => state.toggleCard);

  return (
    <SelectionPanel prompt={request.prompt}>
      <div className="game-panel max-w-4xl max-h-[40vh] overflow-y-auto custom-scrollbar">
        <div className="flex flex-wrap justify-center gap-2 px-4 pt-6 pb-4">
          {request.cards.map(card => (
            <Card
              key={card.id}
              card={card}
              isSelected={selectedCards.some(c => c.id === card.id)}
              onClick={() => toggleCard(card)}
            />
          ))}
        </div>
      </div>
      <button
        onClick={() => request.resolve(selectedCards)}
        className={selectedCards.length > 0 ? 'game-btn-success' : 'game-btn-secondary'}
      >
        {selectedCards.length > 0 ? `決定（${selectedCards.length}/${request.maxCount}枚）` : '選ばない'}
      </button>
    </SelectionPanel>
  );
};
