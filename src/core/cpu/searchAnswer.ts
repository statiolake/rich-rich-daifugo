import { CoreAction } from '../domain/player/CoreAction';
import { SimulationPool } from './SimulationPool';
import { Situation } from './Situation';

/** 試す前の見込みを、何回分の成績として数えるか */
const PRIOR_WEIGHT = 8;
/** 見込みの低いものまで全部試すと、1つあたりの回数が足りなくなる */
const MAX_ANSWERS = 24;
/** 2番手との差が、ばらつきに比べてこれだけ大きければ、そこで決める */
const CLEAR_MARGIN = 4;

export interface RatedAnswer {
  action: CoreAction;
  /** 試す前に見込んだ成績 */
  prior: number;
}

interface Contender extends RatedAnswer {
  scores: number[];
}

/** 有望な答えを半分ずつに絞りながら繰り返し試し、成績のいちばんよい答えを選ぶ */
export async function searchAnswer(
  situation: Situation, answers: readonly RatedAnswer[], pool: SimulationPool, timeMs: number
): Promise<CoreAction> {
  let contenders: Contender[] = [...answers]
    .sort((a, b) => b.prior - a.prior)
    .slice(0, MAX_ANSWERS)
    .map(answer => ({ ...answer, scores: [] }));
  const roundMs = timeMs / Math.ceil(Math.log2(contenders.length));

  while (contenders.length > 1) {
    const results = await pool.simulate(situation, contenders.map(c => c.action), roundMs);
    for (const scores of results) scores.forEach((score, i) => contenders[i].scores.push(score));
    contenders.sort((a, b) => estimate(b) - estimate(a));
    if (isClear(contenders[0], contenders[1])) break;
    contenders = contenders.slice(0, Math.ceil(contenders.length / 2));
  }
  return contenders[0].action;
}

function estimate({ scores, prior }: Contender): number {
  return (scores.reduce((sum, score) => sum + score, 0) + prior * PRIOR_WEIGHT) / (scores.length + PRIOR_WEIGHT);
}

/** 同じ配り方どうしで比べた差が、偶然とは思えないほど大きいか */
function isClear(best: Contender, second: Contender): boolean {
  const differences = best.scores.map((score, i) => score - second.scores[i]);
  const count = differences.length;
  if (count < 30) return false;
  const mean = differences.reduce((sum, d) => sum + d, 0) / count;
  const variance = differences.reduce((sum, d) => sum + (d - mean) ** 2, 0) / (count - 1);
  return mean > CLEAR_MARGIN * Math.sqrt(variance / count);
}
