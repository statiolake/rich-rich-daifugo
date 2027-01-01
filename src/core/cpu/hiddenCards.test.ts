import { describe, expect, it } from 'vitest';
import { CardFactory } from '../domain/card/Card';
import { GameState, cloneGameState, createGameState } from '../domain/game/GameState';
import { PlayerType, createPlayer } from '../domain/player/Player';
import { sortHand } from '../rules/strength/CardStrength';
import { reshuffleHiddenCards } from './hiddenCards';

/** 13枚ずつ配り、残りを伏せた状態 */
function deal(): GameState {
  const deck = CardFactory.createDeck();
  const players = ['me', 'a', 'b', 'c'].map(id => createPlayer(id, id, PlayerType.CPU));
  players.forEach((p, i) => { p.hand.cards = deck.filter((_, j) => j < 52 && j % 4 === i); });
  const state = createGameState(players);
  state.blindCards = deck.slice(52);
  players.forEach(p => sortHand(p.hand, state));
  return state;
}

const handIds = (state: GameState) => state.players.map(p => p.hand.cards.map(c => c.id));

describe('見えないカードの配り直し', () => {
  it('本当の持ち主が違っても、見えていることが同じなら結果は同じになる', () => {
    const state = deal();
    const swapped = cloneGameState(state);
    const [, a, b] = swapped.players;
    [a.hand.cards, b.hand.cards] = [b.hand.cards, a.hand.cards];

    reshuffleHiddenCards(state, 'me', new Set(), 7);
    reshuffleHiddenCards(swapped, 'me', new Set(), 7);
    expect(handIds(swapped)).toEqual(handIds(state));
  });

  it('自分の手札と持ち主を知っているカードは動かず、カードの増減もない', () => {
    const state = deal();
    const before = cloneGameState(state);
    const known = before.players[1].hand.cards[0];
    for (let seed = 0; seed < 20; seed++) {
      reshuffleHiddenCards(state, 'me', new Set([known.id]), seed);
      expect(handIds(state)[0]).toEqual(handIds(before)[0]);
      expect(handIds(state)[1]).toContain(known.id);
      expect(handIds(state).map(ids => ids.length)).toEqual([13, 13, 13, 13]);
      const all = [...handIds(state).flat(), ...state.blindCards.map(c => c.id)];
      expect(new Set(all).size).toBe(54);
    }
  });
});
