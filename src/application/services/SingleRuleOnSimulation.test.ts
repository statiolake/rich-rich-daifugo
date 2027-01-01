import { describe, it } from 'vitest';
import { DEFAULT_RULE_SETTINGS, RuleSettings } from '../../core/domain/game/RuleSettings';
import { playRounds } from '../test-helpers/simulation';

const RULE_NAMES = Object.keys(DEFAULT_RULE_SETTINGS) as (keyof RuleSettings)[];
const ALL_OFF = Object.fromEntries(RULE_NAMES.map(name => [name, false])) as unknown as RuleSettings;

describe('ルールを 1 つだけ ON にした通しプレイ', () => {
  it('全ルール OFF でも最後まで進む', async () => {
    for (let seed = 1; seed <= 20; seed++) await playRounds(4, ALL_OFF, seed, 3);
  }, 60_000);

  it.each(RULE_NAMES)('%s だけを ON にしても最後まで進む', async name => {
    for (let seed = 1; seed <= 3; seed++) await playRounds(4, { ...ALL_OFF, [name]: true }, seed, 3);
  }, 60_000);
});
