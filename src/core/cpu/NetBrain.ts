import { GameState } from '../domain/game/GameState';
import { CoreAction } from '../domain/player/CoreAction';
import { AnswerFeatures } from './AnswerFeatures';
import { AnswerNet } from './AnswerNet';
import { Brain } from './Brain';
import { candidateAnswers } from './candidateAnswers';
import { Question } from './Question';

/**
 * でたらめに答える割合
 *
 * 捨て札の回収と組み合わせると、同じ手順を永遠に繰り返せることがある。いつも最善だけを選ぶと抜け出せない。
 */
const WHIM_RATE = .02;

/** 先を読まずに、見込みのよい答えを選ぶ */
export class NetBrain implements Brain {
  constructor(private net: AnswerNet, private random: () => number = Math.random) {}

  answer(question: Question, playerId: string, gameState: GameState): CoreAction {
    const candidates = candidateAnswers(question, playerId, gameState);
    if (candidates.length === 1) return candidates[0].action;
    if (this.random() < WHIM_RATE) return candidates[Math.floor(this.random() * candidates.length)].action;
    const features = new AnswerFeatures(question, playerId, gameState);
    this.net.setShared(features.shared);
    let best = candidates[0];
    let bestValue = -Infinity;
    for (const candidate of candidates) {
      const value = this.net.evaluate(features.of(candidate));
      if (value > bestValue) [best, bestValue] = [candidate, value];
    }
    return best.action;
  }
}
