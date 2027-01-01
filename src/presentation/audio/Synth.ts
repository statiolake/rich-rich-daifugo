interface ToneOptions {
  frequency: number;
  /** 鳴り終わりの高さ。省略すると変わらない */
  endFrequency?: number;
  type?: OscillatorType;
  at: number;
  attack?: number;
  duration: number;
  volume: number;
  /** この高さより上を削る */
  lowpass?: number;
}

interface NoiseOptions {
  at: number;
  attack?: number;
  duration: number;
  volume: number;
  filter: BiquadFilterType;
  frequency: number;
  endFrequency?: number;
  q?: number;
}

/** 音源ファイルを使わずに、波形から音を作る */
export class Synth {
  private noiseBuffer: AudioBuffer;

  constructor(private context: BaseAudioContext, private output: AudioNode) {
    this.noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }

  tone({ frequency, endFrequency, type = 'sine', at, attack = .004, duration, volume, lowpass }: ToneOptions): void {
    const oscillator = this.context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, at);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, at + duration);
    const envelope = this.envelope(at, attack, duration, volume);
    if (lowpass) {
      const filter = this.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      oscillator.connect(filter).connect(envelope);
    } else {
      oscillator.connect(envelope);
    }
    oscillator.start(at);
    oscillator.stop(at + duration + .05);
  }

  noise({ at, attack = .002, duration, volume, filter: type, frequency, endFrequency, q = .8 }: NoiseOptions): void {
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(frequency, at);
    if (endFrequency) filter.frequency.exponentialRampToValueAtTime(endFrequency, at + duration);
    source.connect(filter).connect(this.envelope(at, attack, duration, volume));
    source.start(at, Math.random());
    source.stop(at + duration + .05);
  }

  /** 倍音の重なった、弦をはじくような音 */
  pluck(frequency: number, at: number, duration: number, volume: number): void {
    this.tone({ frequency, type: 'triangle', at, duration, volume });
    this.tone({ frequency: frequency * 2, at, duration: duration * .5, volume: volume * .4 });
    this.tone({ frequency: frequency * 3.01, at, duration: duration * .22, volume: volume * .2 });
  }

  private envelope(at: number, attack: number, duration: number, volume: number): GainNode {
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, at + Math.max(duration, attack + .01));
    gain.connect(this.output);
    return gain;
  }
}
