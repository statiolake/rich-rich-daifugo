import { Player } from '../../domain/player/Player';
import { PlayerRank } from '../../domain/player/PlayerRank';

/**
 * 順位から階級を割り当てるサービス
 */
export class RankAssignmentService {
  /** @param ranking 1位から順に並べた全プレイヤー */
  assignRanks(ranking: readonly Player[]): void {
    ranking.forEach((player, index) => {
      player.rank = this.rankOf(index + 1, ranking.length);
    });
  }

  private rankOf(position: number, total: number): PlayerRank {
    if (position === 1) return PlayerRank.DAIFUGO;
    if (position === total) return PlayerRank.DAIHINMIN;
    // 3人のときは間が1人なので、富豪と貧民は置かない
    if (total >= 4 && position === 2) return PlayerRank.FUGO;
    if (total >= 4 && position === total - 1) return PlayerRank.HINMIN;
    return PlayerRank.HEIMIN;
  }
}
