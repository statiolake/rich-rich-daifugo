import { Synth } from './Synth';

/** 曲の激しさ。場面に合わせて途中からでも切り替わる */
export type MusicMood = 'title' | 'table' | 'storm' | 'triumph';

interface Arrangement {
  bpm: number;
  hasDrums: boolean;
  isDriving: boolean;
  /** 半音単位の移調 */
  transpose: number;
}

const ARRANGEMENTS: Record<MusicMood, Arrangement> = {
  title: { bpm: 84, hasDrums: false, isDriving: false, transpose: 0 },
  table: { bpm: 102, hasDrums: true, isDriving: false, transpose: 0 },
  storm: { bpm: 142, hasDrums: true, isDriving: true, transpose: 2 },
  triumph: { bpm: 112, hasDrums: true, isDriving: false, transpose: 3 },
};

const STEPS_PER_BAR = 16;
/** 何秒先まで予約しておくか。画面の処理が詰まっても途切れない長さにする */
const LOOKAHEAD_SECONDS = .5;

/** 1小節ごとの和音（MIDI の音の高さ）。イ短調の8小節 */
const CHORDS: readonly (readonly number[])[] = [
  [45, 60, 64, 67, 71], [41, 60, 64, 65, 69], [38, 60, 65, 69, 72], [40, 59, 62, 68, 71],
  [45, 60, 64, 69, 71], [43, 59, 62, 67, 71], [41, 57, 60, 65, 69], [40, 56, 62, 64, 71],
];

/** 8小節の旋律。[小節, 16分音符の位置, 高さ, 長さ] */
const MELODY: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 76, 6], [0, 6, 74, 2], [0, 8, 72, 4], [0, 12, 69, 4],
  [1, 0, 72, 10], [1, 12, 74, 4],
  [2, 0, 77, 6], [2, 6, 76, 2], [2, 8, 74, 4], [2, 12, 72, 4],
  [3, 0, 71, 8], [3, 8, 68, 4], [3, 12, 71, 4],
  [4, 0, 72, 6], [4, 6, 74, 2], [4, 8, 76, 8],
  [5, 0, 79, 6], [5, 6, 76, 2], [5, 8, 74, 8],
  [6, 0, 72, 4], [6, 4, 74, 4], [6, 8, 76, 4], [6, 12, 77, 4],
  [7, 0, 76, 8], [7, 8, 74, 4], [7, 12, 71, 4],
];

const toFrequency = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** 短い予約を繰り返して鳴らし続ける BGM */
export class Music {
  private synth: Synth;
  private mood: MusicMood = 'title';
  private step = 0;
  private nextStepAt = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private context: AudioContext, output: AudioNode) {
    this.synth = new Synth(context, output);
  }

  setMood(mood: MusicMood): void {
    this.mood = mood;
  }

  start(): void {
    if (this.timer !== null) return;
    this.nextStepAt = this.context.currentTime + .1;
    this.timer = setInterval(() => this.schedule(), 120);
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  private schedule(): void {
    // 裏に回っている間に過ぎた分は、まとめて鳴らさずに飛ばす
    this.nextStepAt = Math.max(this.nextStepAt, this.context.currentTime);
    while (this.nextStepAt < this.context.currentTime + LOOKAHEAD_SECONDS) {
      const arrangement = ARRANGEMENTS[this.mood];
      const stepSeconds = 60 / arrangement.bpm / 4;
      this.playStep(arrangement, this.nextStepAt, stepSeconds);
      this.nextStepAt += stepSeconds;
      this.step = (this.step + 1) % (STEPS_PER_BAR * CHORDS.length * 2);
    }
  }

  private playStep({ hasDrums, isDriving, transpose }: Arrangement, at: number, stepSeconds: number): void {
    const bar = Math.floor(this.step / STEPS_PER_BAR) % CHORDS.length;
    const isSecondHalf = this.step >= STEPS_PER_BAR * CHORDS.length;
    const beat = this.step % STEPS_PER_BAR;
    const chord = CHORDS[bar].map(note => toFrequency(note + transpose));

    if (beat === 0) {
      for (const frequency of chord.slice(1)) {
        this.synth.tone({
          frequency, type: 'sawtooth', at, attack: stepSeconds * 4, duration: stepSeconds * 17, volume: .016, lowpass: isDriving ? 1500 : 800,
        });
      }
    }

    const isBassHit = isDriving ? beat % 2 === 0 : [0, 6, 8, 14].includes(beat);
    if (isBassHit) {
      const octave = isDriving ? (beat % 4 === 2 ? 2 : 1) : beat === 14 ? 1.5 : 1;
      this.synth.tone({
        frequency: chord[0] * octave, type: isDriving ? 'sawtooth' : 'triangle', at, duration: stepSeconds * (isDriving ? 1.8 : 4),
        volume: isDriving ? .09 : .16, lowpass: 600,
      });
    }

    if (beat % 2 === 0) {
      const order = [1, 3, 2, 4, 3, 2, 4, 3];
      this.synth.pluck(chord[order[beat / 2]] * (isDriving ? 2 : 1), at, stepSeconds * 5, .03);
    }

    // 1周目は伴奏だけ、2周目に旋律が入る
    if (isSecondHalf || isDriving) {
      for (const [, , note, length] of MELODY.filter(([b, s]) => b === bar && s === beat)) {
        this.synth.pluck(toFrequency(note + transpose), at, stepSeconds * length * 1.5, .085);
      }
    }
    if (hasDrums) this.playDrums(beat, at, isDriving);
  }

  private playDrums(beat: number, at: number, isDriving: boolean): void {
    if (isDriving ? beat % 4 === 0 : beat === 0 || beat === 10) {
      this.synth.tone({ frequency: 130, endFrequency: 42, at, duration: .24, volume: .3 });
    }
    if (beat === 4 || beat === 12) {
      this.synth.noise({ at, duration: .14, volume: .06, filter: 'bandpass', frequency: 1900 });
      this.synth.tone({ frequency: 210, endFrequency: 150, at, duration: .09, volume: .06 });
    }
    if (beat % 2 === 0 || isDriving) {
      this.synth.noise({ at, duration: beat % 4 === 2 ? .09 : .035, volume: .022, filter: 'highpass', frequency: 7500 });
    }
    // 和太鼓
    if (isDriving && [0, 3, 6, 11, 14].includes(beat)) {
      this.synth.tone({ frequency: 92, endFrequency: 58, at, duration: .4, volume: .22 });
    }
  }
}
