import { BrainFactory } from '../../application/services/GameSession';
import { AnswerNet } from '../../core/cpu/AnswerNet';
import { SearchBrain } from '../../core/cpu/SearchBrain';
import { decodeWeights } from '../../core/cpu/decodeWeights';
import { TRAINED_WEIGHTS } from '../../core/cpu/trainedWeights';
import { WorkerSimulationPool } from './WorkerSimulationPool';

let shared: { net: AnswerNet; pool: WorkerSimulationPool } | null = null;

/** いちばん強い CPU を作る。Worker は最初に1度だけ起動し、ゲームをまたいで使い回す */
export const createCpuBrain: BrainFactory = getSituation => {
  shared ??= { net: new AnswerNet(decodeWeights(TRAINED_WEIGHTS)), pool: new WorkerSimulationPool() };
  return new SearchBrain(shared.net, shared.pool, getSituation);
};
