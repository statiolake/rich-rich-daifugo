import { CoreAction } from '../../core/domain/player/CoreAction';
import { Situation } from '../../core/cpu/Situation';

export interface SimulationRequest {
  id: number;
  /** 直前の依頼と同じ場面なら省略する */
  situation?: Situation;
  answers: readonly CoreAction[];
  timeMs: number;
}

export type SimulationResponse =
  | { id: number; scores: number[][] }
  | { id: number; error: string };
