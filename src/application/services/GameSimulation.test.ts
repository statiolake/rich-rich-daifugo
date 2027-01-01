import { describe, it } from 'vitest';
import { DEFAULT_RULE_SETTINGS } from '../../core/domain/game/RuleSettings';
import { playRounds } from '../test-helpers/simulation';

describe('CPU 同士の通しプレイ', () => {
  for (const playerCount of [2, 3, 4, 5, 6, 8]) {
    it(`全ルール ON の ${playerCount} 人で、カードの増減や順位の重複なく最後まで進む`, async () => {
      for (let seed = 1; seed <= 25; seed++) {
        await playRounds(playerCount, DEFAULT_RULE_SETTINGS, seed, 4).catch(error => {
          throw new Error(`seed=${seed}`, { cause: error });
        });
      }
    }, 60_000);
  }
});
