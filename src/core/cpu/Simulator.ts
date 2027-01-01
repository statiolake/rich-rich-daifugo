import { GameEventEmitter } from '../domain/events/GameEventEmitter';
import { GameState, cloneGameState } from '../domain/game/GameState';
import { CoreAction, PlayerActionEvent } from '../domain/player/CoreAction';
import { PlayerController } from '../domain/player/PlayerController';
import { GameEngine } from '../game/GameEngine';
import { PresentationRequester } from '../domain/presentation/PresentationRequester';
import { CPUPlayerController } from '../player-controller/CPUPlayerController';
import { Brain } from './Brain';
import { CardMemory } from './CardMemory';
import { Question } from './Question';
import { Situation } from './Situation';
import { reshuffleHiddenCards } from './hiddenCards';
import { roundScore } from './roundScore';

const SILENT: PresentationRequester = {
  async requestCutIns() {}, async settle() {}, addLog() {}, showSkip() {},
};

/** 1つの場面から、答えを変えながらラウンドの終わりまで何度も試す */
export class Simulator {
  private constructor(
    private playerId: string,
    /** 問いの直前に、手番が終わったときの状態 */
    private checkpoint: GameState,
    /** checkpoint から問いまでの選択 */
    private actions: readonly PlayerActionEvent[],
    private seenCardIds: ReadonlySet<string>,
    private policy: Brain
  ) {}

  /** @param policy 答えたあとの、全員の選び方 */
  static async create({ roundStart, actions, playerId }: Situation, policy: Brain): Promise<Simulator> {
    let checkpoint = cloneGameState(roundStart);
    let checkpointIndex = 0;
    let index = 0;
    const memory = new CardMemory(playerId, () => engine.getState());
    const events: GameEventEmitter = {
      emit: event => {
        if (event === 'round:started') return;
        memory.seeOwnHand();
        if (event !== 'turn:completed') return;
        checkpoint = cloneGameState(engine.getState());
        checkpointIndex = index;
      },
    };

    let reach!: () => void;
    const reached = new Promise<void>(resolve => { reach = resolve; });
    const engine = createEngine(roundStart, events, memory, {
      answer: (question, askedId) => {
        if (index < actions.length) return replay(actions[index++], askedId);
        if (askedId !== playerId) throw new Error(`${playerId} ではなく ${askedId} への問いになった`);
        memory.seeOwnHand();
        if (question.type === 'OPPONENT_HAND') memory.see(question.cards);
        reach();
        // ここから先は simulate で進める
        return new Promise(() => {});
      },
    });
    await Promise.race([
      reached,
      engine.resumeFrom(cloneGameState(roundStart)).then(() => { throw new Error('問いの前にラウンドが終わった'); }),
    ]);

    const pending = actions.slice(checkpointIndex);
    // 選び終えているがまだ動いていないカードは、配り直すと二重になる
    const chosenIds = pending.flatMap(({ action }) => action.type === 'CARD_SELECTION' ? action.cardIds : []);
    return new Simulator(playerId, checkpoint, pending, new Set([...memory.seenCardIds, ...chosenIds]), policy);
  }

  /**
   * 問いに answer で答え、ラウンドが終わるまで進める
   *
   * @param seed 見えないカードの配り方と、そのあとの乱数を決める
   * @returns 答えた人の成績
   */
  async simulate(answer: CoreAction, seed: number): Promise<number> {
    let index = 0;
    const engine = createEngine(this.checkpoint, { emit() {} }, SILENT, {
      answer: (question: Question, askedId: string, gameState: GameState) => {
        if (index < this.actions.length) return replay(this.actions[index++], askedId);
        if (index++ > this.actions.length) return this.policy.answer(question, askedId, gameState);
        reshuffleHiddenCards(gameState, this.playerId, this.seenCardIds, seed);
        return answer;
      },
    });
    await engine.resumeFrom(cloneGameState(this.checkpoint));
    return roundScore(engine.getState(), this.playerId);
  }
}

function createEngine(
  state: GameState, events: GameEventEmitter, presentation: PresentationRequester, brain: Brain
): GameEngine {
  const controllers = new Map<string, PlayerController>();
  const engine = new GameEngine(
    { players: state.players, ruleSettings: state.ruleSettings }, events, presentation, controllers);
  for (const { id } of state.players) {
    controllers.set(id, new CPUPlayerController(id, () => engine.getState(), brain));
  }
  return engine;
}

function replay({ playerId, action }: PlayerActionEvent, askedId: string): CoreAction {
  if (playerId !== askedId) throw new Error(`${playerId} の選択を ${askedId} の問いで再現しようとした`);
  return action;
}
