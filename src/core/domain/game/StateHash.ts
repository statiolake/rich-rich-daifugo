import { GameState } from './GameState';

/** ゲーム状態全体のハッシュ。同じ状態なら同じ値になる（対戦相手との食い違いの検出用） */
export function hashGameState(gameState: GameState): string {
  // FNV-1a
  const text = JSON.stringify(gameState);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
