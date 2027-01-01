import { CoreAction } from '../domain/player/CoreAction';
import { Situation } from './Situation';

/** 場面の続きを、まとめて試すもの */
export interface SimulationPool {
  /**
   * 見えないカードの配り方を変えながら、どの配り方でも answers の全部を1回ずつ試す
   *
   * @param timeMs 試し続ける時間の目安。短くても1通りの配り方は試す
   * @returns 配り方ごとの、answers の順に並べた成績
   */
  simulate(situation: Situation, answers: readonly CoreAction[], timeMs: number): Promise<number[][]>;
}
