import { SelectionPanel } from './SelectionPanel';

interface ButtonSelectionProps {
  prompt: string;
  options: { label: string; onSelect: () => void }[];
}

/** 並んだボタンを1つ押して答える */
export const ButtonSelection: React.FC<ButtonSelectionProps> = ({ prompt, options }) => (
  <SelectionPanel prompt={prompt}>
    <div className="flex flex-wrap justify-center gap-3 max-w-3xl px-4">
      {options.map(({ label, onSelect }) => (
        <button key={label} onClick={onSelect} className="game-btn-secondary !px-5 !py-3">
          {label}
        </button>
      ))}
    </div>
  </SelectionPanel>
);
