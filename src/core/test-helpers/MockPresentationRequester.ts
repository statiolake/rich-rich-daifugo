import { Player } from '../domain/player/Player';
import { PresentationRequester, CutIn, GameLog } from '../domain/presentation/PresentationRequester';

/**
 * テスト用のモック PresentationRequester
 * カットイン表示とログを記録するだけで実際の表示は行わない
 */
export class MockPresentationRequester implements PresentationRequester {
  public cutInHistory: CutIn[][] = [];
  public logHistory: GameLog[] = [];
  /** 飛ばされた人のID。1回の知らせごとの配列 */
  public skipHistory: string[][] = [];

  async requestCutIns(cutIns: CutIn[]): Promise<void> {
    this.cutInHistory.push([...cutIns]);
  }

  async settle(): Promise<void> {}

  addLog(log: GameLog): void {
    this.logHistory.push(log);
  }

  showSkip(players: readonly Player[]): void {
    this.skipHistory.push(players.map(p => p.id));
  }

  /**
   * 最後に表示されたカットインを取得
   */
  getLastCutIns(): CutIn[] | undefined {
    return this.cutInHistory[this.cutInHistory.length - 1];
  }

  /**
   * すべてのカットイン履歴を取得
   */
  getAllCutIns(): CutIn[] {
    return this.cutInHistory.flat();
  }

  /**
   * 特定のエフェクトが表示されたかチェック
   */
  hasEffect(effect: string): boolean {
    return this.getAllCutIns().some(cutIn => cutIn.effect === effect);
  }

  /**
   * モックをリセット
   */
  reset(): void {
    this.cutInHistory = [];
    this.logHistory = [];
    this.skipHistory = [];
  }
}
