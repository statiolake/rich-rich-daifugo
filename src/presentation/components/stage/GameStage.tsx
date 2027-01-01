import { useEffect, useRef, useState } from 'react';
import { GamePhaseType } from '../../../core/domain/game/GameState';
import { preloadPortraits } from '../../characters/cast';
import { preloadProps } from '../../cutin/propUrls';
import { soundEngine } from '../../audio/SoundEngine';
import { useHandSelection } from '../../hooks/useHandSelection';
import { useViewport } from '../../hooks/useViewport';
import type { GameScene } from '../../scene/GameScene';
import { useCutInStore } from '../../store/cutInStore';
import { useGameStore } from '../../store/gameStore';
import { DECK, useTableStore } from '../../store/tableStore';
import { moodOf } from '../../table/moodOf';
import { seatsByPlayer } from '../../table/seats';

const NO_SEATS: ReadonlyMap<string, number> = new Map();

/** 画面の奥に広がる 3D の卓。ゲームの状態を映すだけで、操作は受けない */
export const GameStage: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<GameScene | null>(null);
  const [isUnavailable, setIsUnavailable] = useState(false);

  const gameState = useGameStore(state => state.gameState);
  const localPlayerId = useGameStore(state => state.localPlayerId);
  const zones = useTableStore(state => state.zones);
  const hoveredId = useTableStore(state => state.hoveredCardId);
  const selection = useHandSelection();
  const viewport = useViewport();

  useEffect(() => {
    let isCancelled = false;
    let created: GameScene | null = null;
    const load = async () => {
      // three.js は大きいので、タイトルの文字を先に出してから読み込む
      const [{ GameScene }, { loadCardFonts }, { loadSceneArt }] = await Promise.all([
        import('../../scene/GameScene'), import('../../scene/cardTextures'), import('../../scene/sceneArt'),
      ]);
      const [art] = await Promise.all([loadSceneArt(), loadCardFonts()]);
      if (isCancelled) return;
      created = new GameScene(
        containerRef.current!, DECK, art, window.matchMedia('(prefers-reduced-motion: reduce)').matches, {
          onCardDeparted: kind => soundEngine.play(kind === 'play' ? 'throw' : 'deal'),
          onCardLanded: (kind, weight) => { if (kind === 'play') soundEngine.play('land', weight); },
        });
      setScene(created);
      preloadPortraits();
      preloadProps();
    };
    load().catch((error: unknown) => {
      console.error('3D の画面を作れない:', error);
      if (!isCancelled) setIsUnavailable(true);
    });
    return () => {
      isCancelled = true;
      created?.dispose();
      setScene(null);
    };
  }, []);

  useEffect(() => {
    const isPlaying = gameState?.phase === GamePhaseType.PLAY;
    const isResult = gameState?.phase === GamePhaseType.RESULT;
    const seats = gameState ? seatsByPlayer(gameState, localPlayerId) : NO_SEATS;
    scene?.setState({
      mode: !gameState ? 'title' : isResult ? 'result' : 'table',
      mood: gameState ? moodOf(gameState) : 'calm',
      currentSeat: isPlaying ? seats.get(gameState.players[gameState.currentPlayerIndex].id)! : null,
      isReversed: gameState?.isReversed ?? false,
      zones, seats, selection, hoveredId, viewport,
      // 結果の上に手札が重ならないように、自分の残りも相手と同じに卓の上へ戻す
      localPlayerId: isResult ? null : localPlayerId,
      areHandsOpen: localPlayerId === null,
    });
  }, [scene, gameState, localPlayerId, zones, selection, hoveredId, viewport]);

  useEffect(() => {
    if (!scene) return;
    // 続けて起きた移動を React が1回の描画にまとめると途中の動きが抜けるので、直接受け取る
    return useTableStore.subscribe(({ moves, recentCall }, previous) => {
      if (moves !== previous.moves) scene.play(moves);
      if (recentCall?.kind === 'skip' && recentCall !== previous.recentCall) scene.expectSkip();
    });
  }, [scene]);

  useEffect(() => {
    if (!scene) return;
    return useCutInStore.subscribe(({ chain, isFinale }, previous) => {
      const hit = chain.at(-1);
      if (isFinale && !previous.isFinale) scene.strike();
      else if (hit && chain !== previous.chain) {
        if (hit.act.isGrand) scene.strike();
        else scene.jolt(Math.min(1, chain.length / 6));
      }
    });
  }, [scene]);

  return (
    <div ref={containerRef} className="fixed inset-0 bg-ink">
      {isUnavailable && (
        <p className="absolute inset-x-0 top-0 z-50 p-3 text-center bg-red-900">
          このブラウザでは WebGL が使えないため、卓を表示できません
        </p>
      )}
    </div>
  );
};
