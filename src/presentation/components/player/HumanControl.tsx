import { useGameStore } from '../../store/gameStore';
import { SelectionRequest, useSelectionStore } from '../../store/selectionStore';
import { GamePhaseType } from '../../../core/domain/game/GameState';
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

/** 自分に求められている選択。なければ、誰の手番を待っているか */
export const HumanControl: React.FC = () => {
  const gameState = useGameStore(state => state.gameState);
  const localPlayerId = useGameStore(state => state.localPlayerId);
  const request = useSelectionStore(state => state.request);

  if (!gameState || gameState.phase === GamePhaseType.RESULT) return null;
  // 上がったあとでも、最後に出したカードの効果で選択を求められることがある
  const isPlaying = gameState.players.some(p => p.id === localPlayerId && !p.isFinished);
  if (!request && !isPlaying) return null;

  return (
    <div className="absolute inset-x-0 bottom-[170px] pointer-events-none" style={{ zIndex: 60 }}>
      {request ? renderRequest(request) : (
        <div className="text-center">
          <span className="inline-block px-6 py-3 rounded-xl bg-black/40 border border-white/10 text-white/70 animate-pulse">
            {gameState.phase === GamePhaseType.PLAY
              ? `${gameState.players[gameState.currentPlayerIndex].name} のターン`
              : '準備中…'}
          </span>
        </div>
      )}
    </div>
  );
};
