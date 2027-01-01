import { GameState } from '../../../core/domain/game/GameState';

export interface StatusLabel {
  label: string;
  tone: 'danger' | 'shift' | 'limit' | 'fortune';
}

const SUIT_MARKS: Record<string, string> = { SPADE: '♠', HEART: '♥', DIAMOND: '♦', CLUB: '♣' };

/** いま効いているルールの状態。ラウンド中ずっと続くものから並べる */
export function statusLabelsOf(gs: GameState): StatusLabel[] {
  const labels: StatusLabel[] = [];
  const add = (isActive: unknown, tone: StatusLabel['tone'], label: string) => {
    if (isActive) labels.push({ label, tone });
  };
  add(gs.trumpRank, 'fortune', `切り札 ${gs.trumpRank}`);
  add(gs.isRevolution, 'danger', '革命');
  add(gs.isOmenActive, 'danger', 'オーメン');
  add(gs.isSuperRevolutionActive, 'danger', '超革命');
  add(gs.isReligiousRevolutionActive, 'danger', '宗教革命');
  add(gs.isNuclearBombActive, 'danger', '核爆弾');
  add(gs.luckySeven, 'fortune', 'ラッキー7');

  add(gs.isElevenBack, 'shift', gs.elevenBackDuration > 0 ? `Jバック あと${gs.elevenBackDuration}` : 'Jバック');
  add(gs.isTwoBack, 'shift', '2バック');
  add(gs.isReversed, 'shift', 'リバース');
  add(gs.isTenFreeActive, 'fortune', '10フリ');
  add(gs.isArthurActive, 'shift', 'アーサー');
  add(gs.suitLock, 'limit', `${SUIT_MARKS[gs.suitLock ?? '']}縛り`);
  add(gs.numberLock, 'limit', '数字縛り');
  add(gs.colorLock, 'limit', gs.colorLock === 'red' ? '赤縛り' : '黒縛り');
  add(gs.partialLockSuits?.length, 'limit', `片縛り ${gs.partialLockSuits?.map(s => SUIT_MARKS[s]).join('')}`);
  add(gs.parityRestriction, 'limit', gs.parityRestriction === 'even' ? '偶数縛り' : '奇数縛り');
  add(gs.isDoubleDigitSealActive, 'limit', '2桁封じ');
  add(gs.hotMilkRestriction, 'limit', 'ホットミルク');
  add(gs.isDamianActive, 'danger', 'ダミアン');
  add(gs.deathSentenceTarget, 'danger', `死の宣告 ${gs.players.find(p => p.id === gs.deathSentenceTarget)?.name}`);
  add(gs.endCountdownValue !== null, 'danger', `終焉 あと${gs.endCountdownValue}`);
  add(gs.teleforceCountdown !== null, 'danger', `テレフォース あと${gs.teleforceCountdown}`);
  add(gs.guillotineClockCount !== null, 'danger', `ギロチン あと${gs.guillotineClockCount}`);
  return labels;
}
