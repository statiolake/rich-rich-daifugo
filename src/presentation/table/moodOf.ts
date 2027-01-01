import { GamePhaseType, GameState } from '../../core/domain/game/GameState';
import { MoodName } from '../scene/Mood';

/** 革命やバックで強さが変わっている場面ほど、卓の色を変えて知らせる */
export function moodOf(gameState: GameState): MoodName {
  if (gameState.phase === GamePhaseType.RESULT) return 'triumph';
  const isRevolution = gameState.isRevolution || gameState.isReligiousRevolutionActive;
  const isBack = gameState.isElevenBack || gameState.isTwoBack;
  if (isRevolution && isBack) return 'chaos';
  return isRevolution ? 'revolution' : isBack ? 'back' : 'calm';
}
