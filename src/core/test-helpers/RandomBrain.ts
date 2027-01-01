import { Brain } from '../cpu/Brain';
import { candidateAnswers } from '../cpu/candidateAnswers';
import { Question } from '../cpu/Question';
import { GameState } from '../domain/game/GameState';
import { CoreAction } from '../domain/player/CoreAction';

/** 候補からでたらめに選ぶ。いろいろな場面を通すために使う */
export class RandomBrain implements Brain {
  constructor(private random: () => number) {}

  answer(question: Question, playerId: string, gameState: GameState): CoreAction {
    const candidates = candidateAnswers(question, playerId, gameState);
    return candidates[Math.floor(this.random() * candidates.length)].action;
  }
}
