import { GameConfig } from './GameConfig';
import { GameState, GamePhaseType, advanceToNextRound, createGameState } from '../domain/game/GameState';
import { GamePhase } from '../phase/GamePhase';
import { SetupPhase } from '../phase/SetupPhase';
import { ExchangePhase } from '../phase/ExchangePhase';
import { PlayPhase } from '../phase/PlayPhase';
import { ResultPhase } from '../phase/ResultPhase';
import { RuleEngine } from '../rules/base/RuleEngine';
import { GameEventEmitter } from '../domain/events/GameEventEmitter';
import { createPlayer } from '../domain/player/Player';
import { PlayerController } from '../domain/player/PlayerController';
import { PresentationRequester } from '../domain/presentation/PresentationRequester';

export class GameEngine {
  private gameState: GameState;
  private phases: Map<GamePhaseType, GamePhase>;
  private currentPhase: GamePhase;
  private eventEmitter: GameEventEmitter;
  private playerControllers: Map<string, PlayerController>;
  private ruleEngine: RuleEngine;
  private presentationRequester: PresentationRequester;
  private isStopped = false;

  constructor(
    config: GameConfig,
    eventEmitter: GameEventEmitter,
    presentationRequester: PresentationRequester,
    playerControllers: Map<string, PlayerController>
  ) {
    this.eventEmitter = eventEmitter;
    this.presentationRequester = presentationRequester;
    this.playerControllers = playerControllers;
    this.ruleEngine = new RuleEngine();

    // プレイヤーを作成
    const players = config.players.map(pConfig =>
      createPlayer(pConfig.id, pConfig.name, pConfig.type)
    );

    this.gameState = createGameState(players, config.ruleSettings, config.seed);

    // PlayPhaseに必要な依存性を注入
    const playPhase = new PlayPhase(
      this.playerControllers,
      this.ruleEngine,
      this.eventEmitter,
      this.presentationRequester
    );

    // ExchangePhaseに必要な依存性を注入
    const exchangePhase = new ExchangePhase(
      this.playerControllers,
      this.presentationRequester
    );

    this.phases = new Map<GamePhaseType, GamePhase>([
      [GamePhaseType.SETUP, new SetupPhase(this.presentationRequester)],
      [GamePhaseType.EXCHANGE, exchangePhase],
      [GamePhaseType.PLAY, playPhase],
      [GamePhaseType.RESULT, new ResultPhase()],
    ]);

    this.currentPhase = this.phases.get(GamePhaseType.SETUP)!;
  }

  /**
   * ゲームを最初のラウンドから始め、ラウンドが終わるまで進める
   */
  async start(): Promise<void> {
    await this.playRound();
  }

  /**
   * 階級を引き継いで次のラウンドを始め、終わるまで進める
   */
  async startNextRound(): Promise<void> {
    advanceToNextRound(this.gameState);
    await this.playRound();
  }

  /**
   * 'round:started' か 'turn:completed' の時点の状態から、ラウンドが終わるまで進める
   */
  async resumeFrom(state: GameState): Promise<void> {
    this.gameState = state;
    this.emitStateUpdated();
    if (state.phase === GamePhaseType.PLAY) {
      this.currentPhase = this.phases.get(GamePhaseType.PLAY)!;
      await this.runPlayLoop();
    } else {
      await this.playRound();
    }
  }

  /**
   * ゲームを打ち切る。選択待ちが解けても、それ以上は進まない
   */
  stop(): void {
    this.isStopped = true;
  }

  getState(): Readonly<GameState> {
    return this.gameState;
  }

  getRuleEngine(): RuleEngine {
    return this.ruleEngine;
  }

  private async playRound(): Promise<void> {
    this.eventEmitter.emit('round:started', { gameState: this.getState() });
    await this.enterPhase(GamePhaseType.SETUP);
    await this.enterPhase(GamePhaseType.EXCHANGE);
    await this.enterPhase(GamePhaseType.PLAY);
    await this.runPlayLoop();
  }

  private async runPlayLoop(): Promise<void> {
    while (!this.isStopped) {
      const nextPhase = await this.currentPhase.update(this.gameState);
      if (this.isStopped) return;
      if (nextPhase) break;
      this.emitStateUpdated();
    }
    if (this.isStopped) return;
    await this.enterPhase(GamePhaseType.RESULT);
    this.eventEmitter.emit('round:ended', { gameState: this.getState() });
  }

  private async enterPhase(type: GamePhaseType): Promise<void> {
    if (this.isStopped) return;
    await this.currentPhase.exit(this.gameState);
    this.gameState.phase = type;
    this.currentPhase = this.phases.get(type)!;
    await this.currentPhase.enter(this.gameState);
    if (!this.isStopped) this.emitStateUpdated();
  }

  private emitStateUpdated(): void {
    this.eventEmitter.emit('state:updated', { gameState: this.getState() });
  }
}
