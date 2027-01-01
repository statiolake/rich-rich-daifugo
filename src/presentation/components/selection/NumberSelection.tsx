import { useState } from 'react';
import { SelectionRequest } from '../../store/selectionStore';
import { SelectionPanel } from './SelectionPanel';

interface NumberSelectionProps {
  request: Extract<SelectionRequest, { type: 'number' }>;
}

export const NumberSelection: React.FC<NumberSelectionProps> = ({ request }) => {
  const [value, setValue] = useState(request.min);

  return (
    <SelectionPanel prompt={request.prompt}>
      <label className="game-panel px-6 py-4 flex items-center gap-4 text-white font-orbitron text-2xl">
        <input
          type="range"
          min={request.min}
          max={request.max}
          value={value}
          onChange={e => setValue(Number(e.target.value))}
          className="w-64"
        />
        {value}
      </label>
      <button onClick={() => request.resolve(value)} className="game-btn-success">決定</button>
    </SelectionPanel>
  );
};
