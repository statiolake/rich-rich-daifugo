import { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { GamePhaseType } from '../../../core/domain/game/GameState';
import { useSoundscape } from '../../hooks/useSoundscape';
import { useGameStore } from '../../store/gameStore';
import { useMultiplayerStore } from '../../store/multiplayerStore';
import { MultiplayerFlow } from '../multiplayer/MultiplayerFlow';
import { RuleSettingsPanel } from '../settings/RuleSettingsPanel';
import { SoundToggles } from '../settings/SoundToggles';
import { GameStage } from '../stage/GameStage';
import { TitleScreen } from '../title/TitleScreen';
import { ResultScreen } from './ResultScreen';
import { TableHud } from './TableHud';

const PLAYER_NAME_STORAGE_KEY = 'daifugo_player_name';

function loadPlayerName(): string {
  try {
    return localStorage.getItem(PLAYER_NAME_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export const GameBoard: React.FC = () => {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isWatching, setIsWatching] = useState(false);
  const [playerName, setPlayerName] = useState(loadPlayerName);
  const [isMultiplayerMode, setIsMultiplayerMode] = useState(false);

  const gameState = useGameStore(state => state.gameState);
  const startGame = useGameStore(state => state.startGame);
  const continueGame = useGameStore(state => state.continueGame);
  const reset = useGameStore(state => state.reset);
  const error = useGameStore(state => state.error);
  const clearError = useGameStore(state => state.clearError);
  const isGuest = useMultiplayerStore(state => state.mode === 'guest');
  const connectionError = useMultiplayerStore(state => state.error);
  useSoundscape();

  useEffect(() => {
    try {
      localStorage.setItem(PLAYER_NAME_STORAGE_KEY, playerName);
    } catch {
      // localStorageが使えない環境では無視
    }
  }, [playerName]);

  const backToTitle = () => {
    reset();
    setIsMultiplayerMode(false);
  };

  return (
    <div className="fixed inset-0 overflow-hidden">
      <GameStage />

      <AnimatePresence>
        {!gameState && !isMultiplayerMode && (
          <TitleScreen
            key="title"
            playerName={playerName}
            onPlayerNameChange={setPlayerName}
            isWatching={isWatching}
            onWatchingChange={setIsWatching}
            onStart={() => startGame({ playerName: playerName.trim() || 'あなた', autoCPU: isWatching })}
            onMultiplayer={() => setIsMultiplayerMode(true)}
            onSettings={() => setIsSettingsOpen(true)}
          />
        )}
        {gameState?.phase === GamePhaseType.RESULT && (
          <ResultScreen
            key="result"
            gameState={gameState}
            onContinue={isGuest ? null : continueGame}
            onBackToTitle={backToTitle}
          />
        )}
      </AnimatePresence>
      {!gameState && isMultiplayerMode && <MultiplayerFlow initialPlayerName={playerName} onCancel={backToTitle} />}
      {gameState && gameState.phase !== GamePhaseType.RESULT && <TableHud gameState={gameState} />}

      <RuleSettingsPanel isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
      <SoundToggles />

      {error && (
        <div className="fixed top-4 inset-x-0 mx-auto w-fit z-[120] flex items-center gap-4 bg-red-700 px-6 py-3">
          {error}
          <button onClick={clearError} aria-label="閉じる">✕</button>
        </div>
      )}
      {isGuest && connectionError && gameState && (
        <div className="fixed inset-0 bg-black/80 flex flex-col items-center justify-center gap-6 z-[110] text-xl">
          {connectionError}
          <button onClick={backToTitle} className="game-btn-secondary">タイトルに戻る</button>
        </div>
      )}
    </div>
  );
};
