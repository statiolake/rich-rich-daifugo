import { useViewport } from '../../hooks/useViewport';
import { SelectionRequest, useSelectionStore } from '../../store/selectionStore';
import { handCardHeight } from '../../table/handLayout';
import { RANKS } from '../../../core/domain/card/Card';
import { HandSelection } from '../selection/HandSelection';
import { CardSelection } from '../selection/CardSelection';
import { ButtonSelection } from '../selection/ButtonSelection';
import { NumberSelection } from '../selection/NumberSelection';

const renderRequest = (request: SelectionRequest): React.ReactNode => {
  const { prompt } = request;
  switch (request.type) {
    case 'hand':
      return <HandSelection request={request} />;
    case 'cards':
      return <CardSelection request={request} />;
    case 'number':
      return <NumberSelection request={request} />;
    case 'rank':
      return (
        <ButtonSelection
          prompt={prompt!}
          options={[...RANKS, 'JOKER' as const].map(rank => ({
            label: rank === 'JOKER' ? 'ジョーカー' : rank,
            onSelect: () => request.resolve(rank),
          }))}
        />
      );
    case 'player':
      return (
        <ButtonSelection
          prompt={prompt!}
          options={request.players.map(player => ({ label: player.name, onSelect: () => request.resolve(player) }))}
        />
      );
    case 'confirm':
      return (
        <ButtonSelection
          prompt={prompt!}
          options={[
            { label: 'はい', onSelect: () => request.resolve(true) },
            { label: 'いいえ', onSelect: () => request.resolve(false) },
          ]}
        />
      );
  }
};

/** 自分に求められている選択 */
export const HumanControl: React.FC = () => {
  const request = useSelectionStore(state => state.request);
  const viewport = useViewport();

  if (!request) return null;
  return (
    // 選んだカードが持ち上がっても重ならない高さに置く
    <div className="absolute inset-x-0 pointer-events-none" style={{ bottom: handCardHeight(viewport) * 1.34 + 26 }}>
      {renderRequest(request)}
    </div>
  );
};
