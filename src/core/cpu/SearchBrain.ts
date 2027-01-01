import { GameState } from '../domain/game/GameState';
import { CoreAction } from '../domain/player/CoreAction';
import { AnswerFeatures } from './AnswerFeatures';
import { AnswerNet } from './AnswerNet';
import { Brain } from './Brain';
import { candidateAnswers } from './candidateAnswers';
import { Question } from './Question';
import { SimulationPool } from './SimulationPool';
import { Situation } from './Situation';
import { searchAnswer } from './searchAnswer';

/** 手番で出すカードを考える時間 */
const PLAY_MS = 600;
/** 1つの手番に何度も挟まる、特殊ルールの問いを考える時間 */
const PROMPT_MS = 300;

/** 見込みのよい答えを、ラウンドの終わりまで何度も試してから選ぶ */
export class SearchBrain implements Brain {
  /** @param getSituation playerId の人が問われている、今の場面 */
  constructor(
    private net: AnswerNet,
    private pool: SimulationPool,
    private getSituation: (playerId: string) => Situation
  ) {}

  async answer(question: Question, playerId: string, gameState: GameState): Promise<CoreAction> {
    const candidates = candidateAnswers(question, playerId, gameState);
    if (candidates.length === 1) return candidates[0].action;
    const features = new AnswerFeatures(question, playerId, gameState);
    this.net.setShared(features.shared);
    const rated = candidates.map(c => ({ action: c.action, prior: this.net.evaluate(features.of(c)) }));
    try {
      return await searchAnswer(
        this.getSituation(playerId), rated, this.pool, question.type === 'PLAY' ? PLAY_MS : PROMPT_MS);
    } catch (error) {
      // 先を読めなくても、見込みだけでゲームは続けられる
      console.error('CPU が先を読めなかった:', error);
      return rated.reduce((best, answer) => answer.prior > best.prior ? answer : best).action;
    }
  }
}
