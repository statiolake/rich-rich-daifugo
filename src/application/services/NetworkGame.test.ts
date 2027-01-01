import { describe, it, expect } from 'vitest';
import { GameState } from '../../core/domain/game/GameState';
import { hashGameState } from '../../core/domain/game/StateHash';
import { DEFAULT_RULE_SETTINGS } from '../../core/domain/game/RuleSettings';
import { CPUPlayerController } from '../../core/player-controller/CPUPlayerController';
import { RandomBrain } from '../../core/test-helpers/RandomBrain';
import { MockPresentationRequester } from '../../core/test-helpers/MockPresentationRequester';
import { HostGameMessage, GuestGameMessage, NetworkPlayer } from '../../infrastructure/network/NetworkProtocol';
import { LocalClient } from './GameSession';
import { GuestGame } from './GuestGame';
import { HostGame } from './HostGame';

const PLAYERS: NetworkPlayer[] = [
  { id: 'host', name: 'ホスト', type: 'HOST' },
  { id: 'guest-1', name: 'ゲスト1', type: 'GUEST' },
  { id: 'guest-2', name: 'ゲスト2', type: 'GUEST' },
  { id: 'cpu', name: 'CPU', type: 'CPU' },
];

interface Peer {
  client: () => LocalClient;
  state: GameState | null;
}

/** 人間の代わりに CPU が操作する端末 */
function createPeer(playerId: string, onState: () => void): Peer {
  const peer: Peer = {
    state: null,
    client: () => {
      const presentation = new MockPresentationRequester();
      let current: GameState | null = null;
      let isClosed = false;
      return {
        presentation,
        controller: new CPUPlayerController(playerId, () => current!, new RandomBrain(Math.random)),
        onStateUpdated: state => {
          current = state;
          if (isClosed) return;
          peer.state = state;
          onState();
        },
        onError: error => { throw error; },
        close: () => { isClosed = true; },
      };
    },
  };
  return peer;
}

/** ホスト1人とゲスト2人をつなぎ、届く順序だけが保証された通信を模す */
function connect(options: { tamper?: (message: HostGameMessage, to: string) => HostGameMessage } = {}) {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach(l => l());
  const peers = new Map(['host', 'guest-1', 'guest-2'].map(id => [id, createPeer(id, notify)]));
  const syncCounts = new Map<string, number>();
  const guests = new Map<string, GuestGame>();

  const host: HostGame = new HostGame({
    players: PLAYERS,
    ruleSettings: DEFAULT_RULE_SETTINGS,
    createBrain: () => new RandomBrain(Math.random),
    sendToPlayer: (playerId, message) => {
      if (message.type === 'SYNC') syncCounts.set(playerId, (syncCounts.get(playerId) ?? 0) + 1);
      const data = JSON.stringify(options.tamper?.(message, playerId) ?? message);
      setTimeout(() => guests.get(playerId)?.receive(JSON.parse(data)), 0);
    },
  }, peers.get('host')!.client());
  for (const id of ['guest-1', 'guest-2']) {
    guests.set(id, new GuestGame(id, peers.get(id)!.client, (message: GuestGameMessage) => {
      const data = JSON.stringify(message);
      setTimeout(() => host.receive(id, JSON.parse(data)), 0);
    }));
  }

  const isOver = (id: string, round: number): boolean => {
    const state = peers.get(id)!.state;
    return state?.round === round && state.phase === 'RESULT';
  };
  const waitForResult = (ids: string[], round: number) => new Promise<void>(resolve => {
    const check = () => {
      if (!ids.every(id => isOver(id, round))) return;
      listeners.delete(check);
      resolve();
    };
    listeners.add(check);
    check();
  });
  const expectSameResult = (ids: string[]) => {
    expect(new Set(ids.map(id => hashGameState(peers.get(id)!.state!))).size).toBe(1);
  };
  return { host, guests, syncCounts, waitForResult, expectSameResult };
}

describe('対戦', () => {
  const everyone = ['host', 'guest-1', 'guest-2'];

  it('全員が同じゲームを、交換を含む2ラウンド目以降まで進める', async () => {
    const game = connect();
    game.host.start();
    await game.waitForResult(everyone, 1);
    game.expectSameResult(everyone);
    for (const round of [2, 3]) {
      game.host.startNextRound();
      await game.waitForResult(everyone, round);
      game.expectSameResult(everyone);
    }
    // ラウンドの開始時以外に送り直しが起きていない
    expect([...game.syncCounts.values()]).toEqual([3, 3]);
  }, 10_000);

  it('ゲストの状態がずれても、送り直して追いつく', async () => {
    let tampered = false;
    const game = connect({
      tamper: (message, to) => {
        if (message.type !== 'TURN_COMPLETED' || message.turnNumber !== 3 || to !== 'guest-1') return message;
        tampered = true;
        return { ...message, stateHash: 'broken' };
      },
    });
    game.host.start();
    await game.waitForResult(everyone, 1);
    expect(tampered).toBe(true);
    expect(game.syncCounts.get('guest-1')).toBe(2);
    game.expectSameResult(everyone);
  }, 10_000);

  it('切断したゲストの残りの手番は CPU が進める', async () => {
    const game = connect();
    game.host.start();
    await new Promise(resolve => setTimeout(resolve, 5));
    game.guests.get('guest-1')!.stop();
    game.guests.delete('guest-1');
    game.host.replaceWithCPU('guest-1');
    await game.waitForResult(['host', 'guest-2'], 1);
    game.expectSameResult(['host', 'guest-2']);
  }, 10_000);

  it('今の場面でできない選択は採用せず、送り直す', async () => {
    const game = connect();
    game.host.start();
    game.host.receive('guest-1', { type: 'ACTION', syncId: 1, action: { type: 'CARD_SELECTION', cardIds: ['ない', 'カード'] } });
    await game.waitForResult(everyone, 1);
    expect(game.syncCounts.get('guest-1')).toBe(2);
    game.expectSameResult(everyone);
  }, 10_000);
});
