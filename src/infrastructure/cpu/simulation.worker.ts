import { AnswerNet } from '../../core/cpu/AnswerNet';
import { NetBrain } from '../../core/cpu/NetBrain';
import { Simulator } from '../../core/cpu/Simulator';
import { decodeWeights } from '../../core/cpu/decodeWeights';
import { TRAINED_WEIGHTS } from '../../core/cpu/trainedWeights';
import { SimulationRequest, SimulationResponse } from './SimulationMessage';

const policy = new NetBrain(new AnswerNet(decodeWeights(TRAINED_WEIGHTS)));
let simulator: Promise<Simulator>;

self.onmessage = async ({ data }: MessageEvent<SimulationRequest>) => {
  if (data.situation) simulator = Simulator.create(data.situation, policy);
  self.postMessage(await respond(data));
};

async function respond({ id, answers, timeMs }: SimulationRequest): Promise<SimulationResponse> {
  const deadline = performance.now() + timeMs;
  try {
    const current = await simulator;
    const scores: number[][] = [];
    do {
      const seed = Math.floor(Math.random() * 2 ** 32);
      const row: number[] = [];
      for (const answer of answers) row.push(await current.simulate(answer, seed));
      scores.push(row);
    } while (performance.now() < deadline);
    return { id, scores };
  } catch (error) {
    return { id, error: String(error) };
  }
}
