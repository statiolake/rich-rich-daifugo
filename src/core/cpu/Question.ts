import { Card } from '../domain/card/Card';
import { Player } from '../domain/player/Player';
import { Validator } from '../domain/player/PlayerController';

/** ゲームからプレイヤーへの問い。PlayerController のメソッド1つに、type が1つ対応する */
export type Question =
  | { type: 'PLAY'; validator: Validator }
  | { type: 'HAND'; validator: Validator; prompt: string }
  | { type: 'DISCARD_PILE'; cards: readonly Card[]; maxCount: number; prompt: string }
  | { type: 'OPPONENT_HAND'; cards: readonly Card[]; maxCount: number; prompt: string }
  | { type: 'PLAYER'; players: readonly Player[]; prompt: string }
  | { type: 'RANK'; prompt: string }
  | { type: 'ORDER'; players: readonly Player[]; prompt: string }
  | { type: 'COUNT'; min: number; max: number; prompt: string }
  | { type: 'CONFIRM'; prompt: string };
