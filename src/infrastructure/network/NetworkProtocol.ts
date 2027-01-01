/**
 * P2P通信プロトコル定義
 *
 * ホストとゲストは、それぞれ自分の GameEngine で同じゲームを進める。
 * ホストが状態（SYNC）を送り、以後は全員の選択（ACTION）だけをやり取りして同じ進行を再現する。
 */

import { GameState } from '../../core/domain/game/GameState';
import { CoreAction, PlayerActionEvent } from '../../core/domain/player/CoreAction';

/** 互換性のない変更をしたら上げる。違うバージョン同士は接続できない */
export const PROTOCOL_VERSION = '2';

export interface NetworkPlayer {
  id: string;
  name: string;
  type: 'HOST' | 'GUEST' | 'CPU';
}

/** ゲームの進行に関するホストからのメッセージ */
export type HostGameMessage =
  /**
   * この状態から、actions を順に適用したところまで追いついて続ける。
   * ラウンドの開始時と、ゲストが SYNC_REQUEST を送ったときに届く
   */
  | { type: 'SYNC'; syncId: number; state: GameState; actions: PlayerActionEvent[] }
  /** 自分以外のプレイヤーの選択 */
  | ({ type: 'ACTION' } & PlayerActionEvent)
  /** 手番が終わった時点のホストの状態。自分の状態と違えば SYNC_REQUEST を送る */
  | { type: 'TURN_COMPLETED'; turnNumber: number; stateHash: string }
  /** 切断したプレイヤーを CPU が引き継いだ */
  | { type: 'PLAYER_REPLACED'; playerName: string };

export type HostMessage =
  | HostGameMessage
  | { type: 'PLAYER_LIST'; players: NetworkPlayer[]; yourPlayerId: string }
  /** 参加できない。このあと接続が閉じる */
  | { type: 'JOIN_REJECTED'; reason: string };

/** ゲームの進行に関するゲストからのメッセージ */
export type GuestGameMessage =
  /** 自分の選択。syncId は最後に受け取った SYNC のもので、古いものは無視される */
  | { type: 'ACTION'; syncId: number; action: CoreAction }
  | { type: 'SYNC_REQUEST' };

export type GuestMessage =
  | GuestGameMessage
  | { type: 'JOIN'; playerName: string };

export type NetworkMessage = HostMessage | GuestMessage;

export type ConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'waiting_for_answer'
  | 'connected';
