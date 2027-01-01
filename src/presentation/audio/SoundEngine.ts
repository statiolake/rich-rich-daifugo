import { CutInMotion } from '../cutin/CutInAct';
import { Music, MusicMood } from './Music';
import { Synth } from './Synth';

export type SoundName =
  | 'deal' | 'throw' | 'land' | 'sweep' | 'select' | 'click' | 'pass' | 'turn' | 'hit' | 'jackpot' | 'grand'
  | 'finish' | 'fanfare' | CutInMotion;

/** 効果音と BGM。ブラウザの決まりで、最初に画面を操作するまでは鳴らない */
export class SoundEngine {
  private context: AudioContext | null = null;
  private effects: Synth | null = null;
  private effectGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private music: Music | null = null;
  private musicMood: MusicMood = 'title';
  private isMusicOn = true;
  private isEffectOn = true;

  /** 画面の操作を受けた処理の中で呼ぶ。何度呼んでもよい */
  unlock(): void {
    if (this.context) return;
    const context = new AudioContext();
    this.context = context;

    // 重なって鳴っても音が割れないようにする
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 8;
    limiter.connect(context.destination);
    const reverb = context.createConvolver();
    reverb.buffer = createHallImpulse(context);
    const wet = context.createGain();
    wet.gain.value = .32;
    reverb.connect(wet).connect(limiter);

    const createBus = (): GainNode => {
      const bus = context.createGain();
      bus.connect(limiter);
      bus.connect(reverb);
      return bus;
    };
    this.effectGain = createBus();
    this.musicGain = createBus();
    this.effects = new Synth(context, this.effectGain);
    this.music = new Music(context, this.musicGain);
    this.music.setMood(this.musicMood);
    this.applyVolume();

    document.addEventListener('visibilitychange', () => {
      void (document.hidden ? context.suspend() : context.resume());
    });
  }

  configure({ isMusicOn, isEffectOn }: { isMusicOn: boolean; isEffectOn: boolean }): void {
    this.isMusicOn = isMusicOn;
    this.isEffectOn = isEffectOn;
    this.applyVolume();
  }

  setMusicMood(mood: MusicMood): void {
    this.musicMood = mood;
    this.music?.setMood(mood);
  }

  /** @param weight land では音の迫力（0〜1）、hit では何連鎖目か（0から）。ほかでは意味がない */
  play(name: SoundName, weight = 0): void {
    if (!this.context || !this.effects || !this.isEffectOn || this.context.state !== 'running') return;
    const synth = this.effects;
    const at = this.context.currentTime + .005;
    const arpeggio = (notes: number[], step: number, duration: number, volume: number) =>
      notes.forEach((frequency, i) => synth.pluck(frequency, at + i * step, duration, volume));

    switch (name) {
      case 'deal':
        synth.noise({ at, duration: .07, volume: .07, filter: 'bandpass', frequency: 3200 + Math.random() * 900, endFrequency: 1500 });
        break;
      case 'throw':
        synth.noise({ at, attack: .05, duration: .26, volume: .1, filter: 'bandpass', frequency: 700, endFrequency: 3400, q: 1.4 });
        break;
      case 'land':
        synth.noise({ at, duration: .09, volume: .24 + weight * .2, filter: 'lowpass', frequency: 3600, endFrequency: 500 });
        synth.tone({ frequency: 190 - weight * 70, endFrequency: 55, at, duration: .16 + weight * .22, volume: .24 + weight * .26 });
        break;
      case 'sweep':
        synth.noise({ at, attack: .12, duration: .42, volume: .11, filter: 'bandpass', frequency: 2600, endFrequency: 500, q: .9 });
        break;
      case 'select':
        synth.pluck(1046, at, .12, .06);
        break;
      case 'click':
        synth.pluck(660, at, .14, .08);
        synth.pluck(990, at + .04, .16, .06);
        break;
      case 'pass':
        synth.tone({ frequency: 330, endFrequency: 210, type: 'triangle', at, duration: .18, volume: .09 });
        break;
      case 'turn':
        arpeggio([784, 1175, 1568], .07, .7, .08);
        break;
      case 'hit': {
        // 連鎖が伸びるほど、音階を上っていく
        const scale = [0, 2, 4, 7, 9];
        const semitones = Math.min(weight, 12);
        const frequency = 523 * 2 ** ((scale[semitones % 5] + 12 * Math.floor(semitones / 5)) / 12);
        synth.tone({ frequency: 170, endFrequency: 45, at, duration: .22, volume: .42 });
        synth.noise({ at, duration: .1, volume: .2, filter: 'lowpass', frequency: 4200, endFrequency: 400 });
        arpeggio([frequency, frequency * 1.5], .03, .42, .12);
        break;
      }
      case 'slash':
        synth.noise({ at: at + .08, attack: .01, duration: .2, volume: .22, filter: 'highpass', frequency: 2400, endFrequency: 7800 });
        synth.tone({ frequency: 3100, endFrequency: 2500, type: 'triangle', at: at + .1, duration: .5, volume: .05 });
        break;
      case 'flip':
        synth.noise({ at, attack: .14, duration: .34, volume: .16, filter: 'bandpass', frequency: 300, endFrequency: 2600, q: 1.3 });
        synth.tone({ frequency: 130, endFrequency: 420, type: 'triangle', at, duration: .32, volume: .14 });
        break;
      case 'bind':
        for (const delay of [.06, .12, .18, .26]) {
          synth.noise({ at: at + delay, duration: .05, volume: .15, filter: 'bandpass', frequency: 4600, q: 4 });
          synth.tone({ frequency: 1900, endFrequency: 1500, type: 'square', at: at + delay, duration: .05, volume: .025 });
        }
        break;
      case 'drive':
        // 2つの高さで鳴る警笛
        for (const [delay, frequency] of [[0, 740], [.13, 587], [.26, 740]]) {
          synth.tone({ frequency, type: 'square', at: at + delay, duration: .13, volume: .05, lowpass: 2400 });
        }
        synth.noise({ at, attack: .18, duration: .42, volume: .12, filter: 'lowpass', frequency: 500, endFrequency: 1800 });
        break;
      case 'drop':
        synth.tone({ frequency: 1700, endFrequency: 320, at, duration: .2, volume: .1 });
        synth.tone({ frequency: 110, endFrequency: 38, at: at + .19, duration: .5, volume: .5 });
        synth.noise({ at: at + .19, duration: .25, volume: .2, filter: 'lowpass', frequency: 1800, endFrequency: 150 });
        break;
      case 'rise':
        synth.tone({ frequency: 160, endFrequency: 640, type: 'sawtooth', at, duration: .34, volume: .07, lowpass: 1800 });
        break;
      case 'spin':
        for (const [i, delay] of [0, .09, .18, .27, .36].entries()) {
          synth.noise({ at: at + delay, attack: .03, duration: .09, volume: .14 - i * .02, filter: 'bandpass', frequency: 1400, endFrequency: 600, q: 2 });
        }
        break;
      case 'rain':
        arpeggio([1568, 1976, 2349, 1760, 2637, 2093], .05, .16, .05);
        break;
      case 'pop':
        synth.tone({ frequency: 260, endFrequency: 1100, at, duration: .1, volume: .16 });
        break;
      case 'jackpot':
        synth.tone({ frequency: 110, endFrequency: 36, at, duration: .7, volume: .6 });
        synth.noise({ at, duration: .5, volume: .25, filter: 'lowpass', frequency: 5000, endFrequency: 300 });
        // 当たりを知らせる鐘の連打と、払い出される金貨
        arpeggio(Array.from({ length: 14 }, (_, i) => i % 2 ? 1319 : 1047), .055, .16, .08);
        arpeggio(Array.from({ length: 18 }, (_, i) => 2200 + (i * 617) % 1500), .045, .1, .035);
        for (const frequency of [262, 330, 392, 523]) {
          synth.tone({ frequency, type: 'sawtooth', at, duration: .8, volume: .05, lowpass: 2800 });
        }
        break;
      case 'grand': {
        const impactAt = at + .05;
        synth.tone({ frequency: 120, endFrequency: 30, at: impactAt, duration: 1.3, volume: .85 });
        synth.noise({ at: impactAt, duration: .9, volume: .42, filter: 'lowpass', frequency: 5200, endFrequency: 120 });
        for (const frequency of [110, 164.8, 220, 277.2, 440]) {
          synth.tone({ frequency, type: 'sawtooth', at: impactAt, duration: 1.5, volume: .07, lowpass: 2600 });
        }
        break;
      }
      case 'finish':
        arpeggio([523, 659, 784, 1046], .08, .9, .11);
        break;
      case 'fanfare':
        for (const [delay, chord, duration] of [
          [0, [392, 523, 659], .18], [.16, [392, 523, 659], .18], [.32, [392, 523, 659], .18],
          [.48, [523, 659, 784], .5], [.9, [440, 587, 740], .45], [1.3, [587, 740, 880, 1175], 2],
        ] as const) {
          for (const frequency of chord) {
            synth.tone({ frequency, type: 'sawtooth', at: at + delay, attack: .015, duration, volume: .07, lowpass: 3200 });
          }
        }
        break;
    }
  }

  private applyVolume(): void {
    if (!this.context) return;
    // 予約済みの音も、切り替えた時点で止まるように音量で消す
    this.musicGain!.gain.setTargetAtTime(this.isMusicOn ? .55 : 0, this.context.currentTime, .1);
    this.effectGain!.gain.setTargetAtTime(this.isEffectOn ? .9 : 0, this.context.currentTime, .1);
    if (this.isMusicOn) this.music!.start();
    else this.music!.stop();
  }
}

/** 広い部屋の残響 */
function createHallImpulse(context: BaseAudioContext): AudioBuffer {
  const length = context.sampleRate * 2;
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3.2;
  }
  return buffer;
}

export const soundEngine = new SoundEngine();
