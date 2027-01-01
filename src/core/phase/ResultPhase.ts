import { GamePhase } from './GamePhase';
import { GameState, GamePhaseType } from '../domain/game/GameState';
import { Player } from '../domain/player/Player';
import { PlayerRank } from '../domain/player/PlayerRank';
import { RankAssignmentService } from './handlers/RankAssignmentService';

/**
 * 結果フェーズ
 *
 * 上がった順に都落ちなどの順位の入れ替えを施し、次のラウンドの階級を決める。
 */
export class ResultPhase implements GamePhase {
  readonly type = GamePhaseType.RESULT;
  private rankAssignmentService = new RankAssignmentService();

  async enter(gameState: GameState): Promise<void> {
    const { ruleSettings: rules, previousDaifugoId, previousFugoId } = gameState;
    const ranking = [...gameState.players].sort((a, b) => a.finishPosition! - b.finishPosition!);

    if (gameState.isEveryoneHeimin) {
      ranking.forEach(p => { p.rank = PlayerRank.HEIMIN; });
      this.recordRanks(gameState);
      gameState.cityFall = null;
      return;
    }

    const isGekokujou = rules.gekokujou && ranking[0].id === gameState.previousDaihinminId;
    const previousRanks = new Map(ranking.map(p => [p.id, p.rank]));
    gameState.cityFall = null;

    const previousDaifugo = ranking.find(p => p.id === previousDaifugoId);
    const previousFugoPosition = ranking.findIndex(p => p.id === previousFugoId);
    if (previousDaifugo && ranking[0] === previousDaifugo) {
      // 京落ち: 大富豪が連続で1位になると、富豪は大貧民に落ちる
      if (rules.kyoOchi && previousFugoPosition > 0) this.moveTo(ranking, previousFugoPosition, ranking.length - 1);
    } else if (previousDaifugo && rules.cityFall) {
      const fallenFrom = ranking.indexOf(previousDaifugo);
      gameState.cityFall = {
        victimId: previousDaifugo.id,
        attackerId: ranking[0].id,
        aheadIds: ranking.slice(0, fallenFrom).map(p => p.id),
      };
      this.moveTo(ranking, fallenFrom, ranking.length - 1);
      // 府落ち: 都落ちのとき、富豪が2位でなければ貧民に落ちる
      if (rules.fuOchi && previousFugoPosition > 1) {
        this.moveTo(ranking, ranking.findIndex(p => p.id === previousFugoId), ranking.length - 2);
      }
    }

    for (const id of gameState.forcedDaihinminIds) {
      this.moveTo(ranking, ranking.findIndex(p => p.id === id), ranking.length - 1);
    }

    this.rankAssignmentService.assignRanks(ranking);
    ranking.forEach((p, i) => { p.finishPosition = i + 1; });
    if (isGekokujou) this.reverseRanks(gameState.players, previousRanks);
    this.recordRanks(gameState);
  }

  async update(_gameState: GameState): Promise<GamePhaseType | null> {
    // 次のラウンドに進むかどうかは UI が決める
    return null;
  }

  async exit(_gameState: GameState): Promise<void> {}

  private moveTo(ranking: Player[], from: number, to: number): void {
    ranking.splice(to, 0, ...ranking.splice(from, 1));
  }

  /** 下剋上: 大貧民が1位になったら、全員の階級が前回の逆になる */
  private reverseRanks(players: Player[], previousRanks: Map<string, PlayerRank | null>): void {
    const reversed: Record<PlayerRank, PlayerRank> = {
      [PlayerRank.DAIFUGO]: PlayerRank.DAIHINMIN,
      [PlayerRank.FUGO]: PlayerRank.HINMIN,
      [PlayerRank.HEIMIN]: PlayerRank.HEIMIN,
      [PlayerRank.HINMIN]: PlayerRank.FUGO,
      [PlayerRank.DAIHINMIN]: PlayerRank.DAIFUGO,
    };
    for (const player of players) {
      const previous = previousRanks.get(player.id);
      if (previous) player.rank = reversed[previous];
    }
  }

  /** 次のラウンドで参照する、今回の階級を記録する */
  private recordRanks(gameState: GameState): void {
    const idOf = (rank: PlayerRank): string | null => gameState.players.find(p => p.rank === rank)?.id ?? null;
    const daifugoId = idOf(PlayerRank.DAIFUGO);
    if (!daifugoId) gameState.consecutiveDaifugoWins = 0;
    else if (daifugoId === gameState.previousDaifugoId) gameState.consecutiveDaifugoWins++;
    else gameState.consecutiveDaifugoWins = 1;

    gameState.previousDaifugoId = daifugoId;
    gameState.previousDaihinminId = idOf(PlayerRank.DAIHINMIN);
    gameState.previousFugoId = idOf(PlayerRank.FUGO);
  }
}
