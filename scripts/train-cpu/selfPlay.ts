import { parentPort } from 'node:worker_threads';
import { AnswerFeatures } from '../../src/core/cpu/AnswerFeatures';
import { AnswerNet } from '../../src/core/cpu/AnswerNet';
import { Brain } from '../../src/core/cpu/Brain';
import { candidateAnswers } from '../../src/core/cpu/candidateAnswers';
import { roundScore } from '../../src/core/cpu/roundScore';
import { DEFAULT_RULE_SETTINGS, RuleSettings } from '../../src/core/domain/game/RuleSettings';
import { PlayerController } from '../../src/core/domain/player/PlayerController';
import { PresentationRequester } from '../../src/core/domain/presentation/PresentationRequester';
import { GameConfigFactory } from '../../src/core/game/GameConfigFactory';
import { GameEngine } from '../../src/core/game/GameEngine';
import { CPUPlayerController } from '../../src/core/player-controller/CPUPlayerController';

export interface SelfPlayOptions {
  /** 全スレッドで共有する重み */
  buffer: SharedArrayBuffer;
  startsAt: number;
  endsAt: number;
}

const PLAYER_COUNT = 4;
/** 交換や都落ちも経験するように、階級を引き継いで続けるラウンドの数 */
const ROUNDS_PER_GAME = 6;
/** 見込みの低い答えも試す割合 */
const EXPLORATION_RATE = .06;
const LEARNING_RATE = .002;
/** 一部のルールを外して遊ぶゲームの割合 */
const PARTIAL_RULES_RATE = .25;

const SILENT: PresentationRequester = {
  async requestCutIns() {}, async settle() {}, addLog() {}, showSkip() {},
};

interface Decision {
  playerId: string;
  shared: number[];
  features: number[];
}

/** 期限まで自己対戦を続け、選んだ答えの見込みを、そのラウンドの成績に近づけていく */
export async function selfPlay({ buffer, startsAt, endsAt }: SelfPlayOptions): Promise<void> {
  // 同時に書き込むと更新がたまに失われるが、学習には差し支えないので待ち合わせない
  const net = new AnswerNet(new Float32Array(buffer));
  let decisions: Decision[] = [];
  const brain: Brain = {
    answer: (question, playerId, gameState) => {
      const candidates = candidateAnswers(question, playerId, gameState);
      if (candidates.length === 1) return candidates[0].action;
      const features = new AnswerFeatures(question, playerId, gameState);
      let best = { index: Math.floor(Math.random() * candidates.length), value: -Infinity };
      if (Math.random() >= EXPLORATION_RATE) {
        net.setShared(features.shared);
        candidates.forEach((candidate, index) => {
          const value = net.evaluate(features.of(candidate));
          if (value > best.value) best = { index, value };
        });
      }
      const chosen = candidates[best.index];
      decisions.push({ playerId, shared: features.shared, features: features.of(chosen) });
      return chosen.action;
    },
  };

  let rounds = 0;
  while (Date.now() < endsAt) {
    const controllers = new Map<string, PlayerController>();
    const config = GameConfigFactory.createStandardGame(PLAYER_COUNT, 0, '', pickRules());
    const engine = new GameEngine(config, { emit() {} }, SILENT, controllers);
    for (const { id } of config.players) {
      controllers.set(id, new CPUPlayerController(id, () => engine.getState(), brain));
    }
    for (let i = 0; i < ROUNDS_PER_GAME; i++) {
      decisions = [];
      await (i === 0 ? engine.start() : engine.startNextRound());
      const remaining = Math.max(0, (endsAt - Date.now()) / (endsAt - startsAt));
      const rate = LEARNING_RATE * Math.max(.05, remaining);
      for (const { playerId, shared, features } of decisions) {
        net.train(shared, features, roundScore(engine.getState(), playerId), rate);
      }
      rounds++;
    }
  }
  parentPort!.postMessage(rounds);
}

function pickRules(): RuleSettings {
  if (Math.random() >= PARTIAL_RULES_RATE) return DEFAULT_RULE_SETTINGS;
  const keepRate = Math.random();
  return Object.fromEntries(
    Object.keys(DEFAULT_RULE_SETTINGS).map(name => [name, Math.random() < keepRate])) as unknown as RuleSettings;
}
