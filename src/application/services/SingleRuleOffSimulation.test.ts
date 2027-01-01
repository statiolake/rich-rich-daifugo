import { describe, it } from 'vitest';
import { DEFAULT_RULE_SETTINGS, RuleSettings } from '../../core/domain/game/RuleSettings';
import { playRounds } from '../test-helpers/simulation';

const RULE_NAMES = Object.keys(DEFAULT_RULE_SETTINGS) as (keyof RuleSettings)[];

describe('ルールを 1 つだけ OFF にした通しプレイ', () => {
  it.each(RULE_NAMES)('%s だけを OFF にしても最後まで進む', async name => {
    for (let seed = 1; seed <= 3; seed++) await playRounds(4, { ...DEFAULT_RULE_SETTINGS, [name]: false }, seed, 2);
  }, 60_000);
});
