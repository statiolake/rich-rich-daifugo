import { Music, MusicMood } from './Music';
import { Synth } from './Synth';

export type SoundName =
  | 'deal' | 'throw' | 'land' | 'sweep' | 'select' | 'click' | 'pass' | 'turn' | 'callout' | 'grand' | 'finish' | 'fanfare';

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

  /** @param weight 音の迫力（0〜1）。意味があるのは land だけ */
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
      case 'callout':
        synth.noise({ at, attack: .04, duration: .3, volume: .12, filter: 'bandpass', frequency: 900, endFrequency: 5200, q: 1.2 });
        arpeggio([587, 880, 1175], .045, .5, .09);
        break;
      case 'grand': {
        synth.noise({ at, attack: .26, duration: .3, volume: .2, filter: 'bandpass', frequency: 400, endFrequency: 6000, q: 1.5 });
        const impactAt = at + .3;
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
