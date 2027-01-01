import { GamePhaseType, GameState } from '../../../core/domain/game/GameState';
import { characterOf } from '../../characters/cast';
import { useCutInStore } from '../../store/cutInStore';
import { useGameStore } from '../../store/gameStore';
import { useTableStore } from '../../store/tableStore';
import { seatIndexOf } from '../../table/seats';
import { Callouts } from '../effects/Callouts';
import { GrandCutIn } from '../effects/GrandCutIn';
import { HumanControl } from '../player/HumanControl';
import { SeatPlate } from '../player/SeatPlate';
import { HandButtons } from '../stage/HandButtons';
import { GameLog } from './GameLog';
import { GameStatusPanel } from './GameStatusPanel';

/** プレイ中に、3D の卓に重ねて出すもの */
export const TableHud: React.FC<{ gameState: GameState }> = ({ gameState }) => {
  const localPlayerId = useGameStore(state => state.localPlayerId);
  const recentCall = useTableStore(state => state.recentCall);
  const callouts = useCutInStore(state => state.callouts);
  const grand = useCutInStore(state => state.grand);
  const actorId = (grand ?? callouts[0])?.playerId;
  const { players, currentPlayerIndex, phase } = gameState;

  return (
    <div className="absolute inset-0">
      <GameStatusPanel gameState={gameState} />
      <GameLog />
      {players.map((player, index) => ({ player, index, seat: seatIndexOf(gameState, index, localPlayerId) })).map(({ player, index, seat }) => (
        <SeatPlate
          // 席替えのときは、移った先で現れ直す
          key={`${player.id}:${seat}`}
          player={player}
          character={characterOf(gameState, player.id)}
          seatIndex={seat}
          isLocal={player.id === localPlayerId}
          isCurrent={phase === GamePhaseType.PLAY && index === currentPlayerIndex && !player.isFinished}
          isActing={player.id === actorId}
          isLast={player.finishPosition === players.length}
          call={recentCall?.playerIds.includes(player.id) ? recentCall : null}
        />
      ))}
      <HandButtons />
      <HumanControl />
      <Callouts />
      <GrandCutIn />
    </div>
  );
};
