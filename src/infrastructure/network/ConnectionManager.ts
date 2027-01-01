/**
 * 複数のWebRTC接続を管理するマネージャー
 *
 * ホスト側：複数のゲストとの接続を管理
 * ゲスト側：ホストとの単一接続を管理
 */

import { WebRTCConnection, ConnectionEventHandlers } from './WebRTCConnection';
import {
  HostMessage,
  GuestMessage,
  ConnectionState,
} from './NetworkProtocol';

export interface ConnectionInfo {
  connection: WebRTCConnection;
  playerId: string | null; // JOIN後に設定
}

export interface ConnectionManagerEventHandlers {
  onGuestDisconnected?: (connectionId: string, playerId: string | null) => void;
  onGuestMessage?: (connectionId: string, message: GuestMessage) => void;
  onHostMessage?: (message: HostMessage) => void;
  onStateChange?: (state: ConnectionState) => void;
}

/**
 * ホスト側の接続マネージャー
 */
export class HostConnectionManager {
  private connections: Map<string, ConnectionInfo> = new Map();
  private handlers: ConnectionManagerEventHandlers = {};

  /**
   * イベントハンドラを設定
   */
  setHandlers(handlers: ConnectionManagerEventHandlers): void {
    this.handlers = { ...this.handlers, ...handlers };
  }

  /**
   * 新しいゲスト接続用のオファーを生成
   */
  async createOfferForGuest(): Promise<{ connectionId: string; offer: string }> {
    const connection = new WebRTCConnection();
    const connectionId = connection.getId();

    const connectionHandlers: ConnectionEventHandlers = {
      onMessage: (message) => {
        this.handlers.onGuestMessage?.(connectionId, message as GuestMessage);
      },
      onStateChange: (state) => {
        const info = this.connections.get(connectionId);
        if (info) {
          if (state === 'disconnected') {
            this.connections.delete(connectionId);
            this.handlers.onGuestDisconnected?.(connectionId, info.playerId);
          }
        }
      },
      onError: (error) => {
        console.error(`[HostConnectionManager] Connection ${connectionId} error:`, error);
      },
    };

    connection.setHandlers(connectionHandlers);

    this.connections.set(connectionId, {
      connection,
      playerId: null,
    });

    const offer = await connection.createOffer();
    return { connectionId, offer };
  }

  /**
   * ゲストからのアンサーを受け入れ
   */
  async acceptAnswer(connectionId: string, answer: string): Promise<void> {
    const info = this.connections.get(connectionId);
    if (!info) {
      throw new Error(`Connection not found: ${connectionId}`);
    }

    await info.connection.acceptAnswer(answer);
  }

  /**
   * ゲストにプレイヤーIDを割り当て
   */
  assignPlayerId(connectionId: string, playerId: string): void {
    const info = this.connections.get(connectionId);
    if (info) {
      info.playerId = playerId;
    }
  }

  /**
   * 特定のゲストにメッセージを送信
   */
  sendToGuest(connectionId: string, message: HostMessage): void {
    const info = this.connections.get(connectionId);
    if (info && info.connection.isConnected()) {
      info.connection.send(message);
    }
  }

  /**
   * 特定のプレイヤーにメッセージを送信
   */
  sendToPlayer(playerId: string, message: HostMessage): void {
    for (const [, info] of this.connections) {
      if (info.playerId === playerId && info.connection.isConnected()) {
        info.connection.send(message);
        return;
      }
    }
  }

  /**
   * 接続情報からプレイヤーIDを取得
   */
  getPlayerIdByConnectionId(connectionId: string): string | null {
    return this.connections.get(connectionId)?.playerId ?? null;
  }

  /**
   * プレイヤーIDから接続IDを取得
   */
  getConnectionIdByPlayerId(playerId: string): string | null {
    for (const [connectionId, info] of this.connections) {
      if (info.playerId === playerId) {
        return connectionId;
      }
    }
    return null;
  }

  /**
   * 特定のゲスト接続を切断
   */
  disconnectGuest(connectionId: string): void {
    const info = this.connections.get(connectionId);
    if (info) {
      // 先に外して、自分から切ったものを相手の切断として知らせないようにする
      this.connections.delete(connectionId);
      info.connection.close();
    }
  }

  /**
   * すべての接続を閉じる
   */
  closeAll(): void {
    for (const connectionId of [...this.connections.keys()]) this.disconnectGuest(connectionId);
  }
}

/**
 * ゲスト側の接続マネージャー
 */
export class GuestConnectionManager {
  private connection: WebRTCConnection | null = null;
  private handlers: ConnectionManagerEventHandlers = {};
  private state: ConnectionState = 'disconnected';

  /**
   * イベントハンドラを設定
   */
  setHandlers(handlers: ConnectionManagerEventHandlers): void {
    this.handlers = { ...this.handlers, ...handlers };
  }

  /**
   * ホストのオファーを受け入れてアンサーを生成
   */
  async acceptOfferFromHost(offer: string): Promise<string> {
    this.close();
    const connection = new WebRTCConnection();
    this.connection = connection;

    const connectionHandlers: ConnectionEventHandlers = {
      onMessage: (message) => {
        this.handlers.onHostMessage?.(message as HostMessage);
      },
      onStateChange: (state) => {
        // 自分から閉じた接続や、やり直す前の接続のものは無視する
        if (this.connection !== connection) return;
        this.state = state;
        this.handlers.onStateChange?.(state);
      },
      onError: (error) => {
        console.error(`[GuestConnectionManager] Connection error:`, error);
      },
    };

    connection.setHandlers(connectionHandlers);
    return connection.acceptOffer(offer);
  }

  /**
   * ホストにメッセージを送信
   */
  sendToHost(message: GuestMessage): void {
    // stateがconnectedならDataChannelは開いているはずなので送信を試みる
    if (this.connection && this.state === 'connected') {
      this.connection.send(message);
    } else {
      console.warn(`[GuestConnectionManager] Cannot send - state: ${this.state}`);
    }
  }

  /**
   * 接続を閉じる
   */
  close(): void {
    const connection = this.connection;
    this.connection = null;
    connection?.close();
    this.state = 'disconnected';
  }
}
