import { GameState } from '../../domain/game/GameState';
import { Player } from '../../domain/player/Player';
import { handIsEmpty, handSize } from '../../domain/card/Hand';
import { PresentationRequester } from '../../domain/presentation/PresentationRequester';

/** 手番の順に、start の人から並べた全プレイヤー */
export function playersInTurnOrder(gameState: GameState, start: number): Player[] {
  const { players, isReversed } = gameState;
  const direction = isReversed ? -1 : 1;
  return players.map((_, i) => players[(start + direction * i + players.length * players.length) % players.length]);
}

/**
 * 上がり・敗北による順位付け
 *
 * 上がった人は上から、敗北した人は下から順位を埋めるので、順位は重複しない。
 * 階級は途中では変えず、ResultPhase でまとめて割り当てる。
 */
export class FinishService {
  constructor(private presentationRequester: PresentationRequester) {}

  /** 上がり。手札が残っていれば捨て札にする */
  finish(gameState: GameState, player: Player): void {
    this.discardHand(gameState, player);
    this.place(player, this.openPositions(gameState)[0]);
    this.log('finish', player, `${player.finishPosition}位で上がり`);
  }

  /** すでに上がった人を繰り下げて、1位で上がる */
  finishAsFirst(gameState: GameState, player: Player): void {
    const firstOpen = this.openPositions(gameState)[0];
    for (const other of gameState.players) {
      if (other.finishPosition !== null && other.finishPosition < firstOpen) other.finishPosition++;
    }
    this.discardHand(gameState, player);
    this.place(player, 1);
    this.log('finish', player, '1位で上がり');
  }

  /** 敗北。残っている中で最も低い順位になる */
  defeat(gameState: GameState, player: Player): void {
    this.discardHand(gameState, player);
    this.place(player, this.openPositions(gameState).at(-1)!);
    this.log('system', player, `敗北（${player.finishPosition}位）`);
  }

  /** 手札がなくなった人を、手番の順に上がらせる */
  settle(gameState: GameState): void {
    for (const player of playersInTurnOrder(gameState, gameState.currentPlayerIndex)) {
      if (!player.isFinished && handIsEmpty(player.hand)) this.finish(gameState, player);
    }
  }

  /** 残った全員を手札の少ない順（同数なら手番の順）に並べて、ゲームを終わらせる */
  finishRemaining(gameState: GameState): void {
    const remaining = playersInTurnOrder(gameState, gameState.currentPlayerIndex)
      .filter(p => !p.isFinished)
      .sort((a, b) => handSize(a.hand) - handSize(b.hand));
    for (const player of remaining) {
      this.place(player, this.openPositions(gameState)[0]);
      this.log('system', player, `${player.finishPosition}位`);
    }
  }

  private openPositions(gameState: GameState): number[] {
    const taken = new Set(gameState.players.map(p => p.finishPosition));
    return gameState.players.map((_, i) => i + 1).filter(position => !taken.has(position));
  }

  private place(player: Player, position: number): void {
    player.isFinished = true;
    player.finishPosition = position;
  }

  private discardHand(gameState: GameState, player: Player): void {
    gameState.discardPile.push(...player.hand.cards);
    player.hand.cards = [];
  }

  private log(type: 'finish' | 'system', player: Player, message: string): void {
    this.presentationRequester.addLog({ type, playerName: player.name, message });
  }
}
