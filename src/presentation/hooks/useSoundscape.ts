import { useEffect } from 'react';
import { GamePhaseType, GameState } from '../../core/domain/game/GameState';
import { MusicMood } from '../audio/Music';
import { soundEngine } from '../audio/SoundEngine';
import { useCutInStore } from '../store/cutInStore';
import { useGameStore } from '../store/gameStore';
import { useSelectionStore } from '../store/selectionStore';
import { useSoundSettingsStore } from '../store/soundSettingsStore';
import { useTableStore } from '../store/tableStore';
import { moodOf } from '../table/moodOf';

function musicMoodOf(gameState: GameState | null): MusicMood {
  if (!gameState) return 'title';
  if (gameState.phase === GamePhaseType.RESULT) return 'triumph';
  return ['revolution', 'chaos'].includes(moodOf(gameState)) ? 'storm' : 'table';
}

const countFinished = (gameState: GameState | null): number =>
  gameState?.players.filter(p => p.isFinished).length ?? 0;

/** 画面で起きたことに合わせて音を鳴らす。カードの音は、動きに合わせて GameStage が鳴らす */
export function useSoundscape(): void {
  useEffect(() => {
    const onPress = (event: Event) => {
      soundEngine.unlock();
      if (event.target instanceof Element && event.target.closest('button:not([data-silent]), label')) soundEngine.play('click');
    };
    window.addEventListener('pointerdown', onPress);
    window.addEventListener('keydown', onPress);

    soundEngine.configure(useSoundSettingsStore.getState());
    const unsubscribes = [
      useSoundSettingsStore.subscribe(settings => soundEngine.configure(settings)),
      useGameStore.subscribe(({ gameState }, { gameState: previous }) => {
        soundEngine.setMusicMood(musicMoodOf(gameState));
        if (gameState?.phase === GamePhaseType.RESULT) {
          if (previous?.phase !== GamePhaseType.RESULT) soundEngine.play('fanfare');
        } else if (countFinished(gameState) > countFinished(previous)) {
          soundEngine.play('finish');
        }
      }),
      useCutInStore.subscribe(({ callouts, grand }, previous) => {
        if (callouts !== previous.callouts && callouts.length > 0) soundEngine.play('callout');
        if (grand && grand !== previous.grand) soundEngine.play('grand');
      }),
      useTableStore.subscribe(({ recentPass }, previous) => {
        if (recentPass && recentPass !== previous.recentPass) soundEngine.play('pass');
      }),
      useSelectionStore.subscribe(({ request, selectedCards }, previous) => {
        if (request && request !== previous.request) soundEngine.play('turn');
        else if (request && selectedCards !== previous.selectedCards) soundEngine.play('select');
      }),
    ];
    return () => {
      window.removeEventListener('pointerdown', onPress);
      window.removeEventListener('keydown', onPress);
      unsubscribes.forEach(unsubscribe => unsubscribe());
    };
  }, []);
}
