import { describe, it, expect } from 'vitest';
import { ExchangePhase } from './ExchangePhase';
import { Card, CardFactory, Rank, Suit } from '../domain/card/Card';
import { createHandData } from '../domain/card/Hand';
import { createGameState } from '../domain/game/GameState';
import { DEFAULT_RULE_SETTINGS, RuleSettings } from '../domain/game/RuleSettings';
import { createPlayer, PlayerType } from '../domain/player/Player';
import { PlayerRank } from '../domain/player/PlayerRank';
import { MockPlayerController } from '../test-helpers/MockPlayerController';
import { MockPresentationRequester } from '../test-helpers/MockPresentationRequester';

const ALL_OFF = Object.fromEntries(
  Object.keys(DEFAULT_RULE_SETTINGS).map(name => [name, false])
) as unknown as RuleSettings;
const cards = (suit: Suit, ...ranks: Rank[]): Card[] => ranks.map(rank => CardFactory.create(suit, rank));

/** 大富豪が弱い2枚を渡すことにして交換し、交換後の手札の数字を弱い順に返す */
async function exchange(rules: Partial<RuleSettings>, daihinminRanks: Rank[]) {
  const daifugo = createPlayer('high', 'high', PlayerType.CPU);
  const daihinmin = createPlayer('low', 'low', PlayerType.CPU);
  daifugo.rank = PlayerRank.DAIFUGO;
  daifugo.hand = createHandData(cards(Suit.SPADE, '3', '4', 'K'));
  daihinmin.rank = PlayerRank.DAIHINMIN;
  daihinmin.hand = createHandData(cards(Suit.HEART, ...daihinminRanks));

  const controller = new MockPlayerController();
  controller.setNextCardChoice(daifugo.hand.cards.slice(0, 2));
  await new ExchangePhase(new Map([['high', controller]]), new MockPresentationRequester())
    .enter(createGameState([daifugo, daihinmin], { ...ALL_OFF, ...rules }));
  return [daifugo, daihinmin].map(p => p.hand.cards.map(c => c.rank));
}

describe('ExchangePhase', () => {
  it('大貧民は最強の2枚を差し出し、大富豪は選んだ2枚を返す', async () => {
    expect(await exchange({}, ['5', 'A', '2'])).toEqual([['K', 'A', '2'], ['3', '4', '5']]);
  });

  it('天変地異: 大貧民の手札が10以下だけなら交換しない', async () => {
    expect(await exchange({ catastrophe: true }, ['5', '9', '10'])).toEqual([['3', '4', 'K'], ['5', '9', '10']]);
  });
});
