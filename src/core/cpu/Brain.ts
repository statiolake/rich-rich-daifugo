import { GameState } from '../domain/game/GameState';
import { CoreAction } from '../domain/player/CoreAction';
import { Question } from './Question';

/** 問いへの答えを決めるもの。答えは必ず、その問いで許されるものにする */
export interface Brain {
  answer(question: Question, playerId: string, gameState: GameState): CoreAction | Promise<CoreAction>;
}
