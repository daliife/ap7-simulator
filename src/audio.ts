import { Music } from './music';

/** The engine plays all the time, so it stays well below the music and every other sound. */
const ENGINE_VOLUME = 0.022;
const ROAD_VOLUME = 0.032;

interface Engine {
  hum: OscillatorNode[];
  road: BiquadFilterNode;
  roadGain: GainNode;
  output: GainNode;
  sources: AudioScheduledSourceNode[];
}

/** Every sound is generated, so there is nothing to download. */
export class Audio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private engine: Engine | null = null;
  private music: Music | null = null;
  private noise: AudioBuffer | null = null;

  constructor(private muted: boolean) {}

  /** Browsers only allow sound after a tap, so call this from a tap or click handler. */
  unlock(): void {
    if (!this.context) {
      if (typeof AudioContext === 'undefined') return;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.context.destination);
      this.noise = this.createNoise(this.context);
      this.music = new Music(this.context, this.master, this.noise);
    }
    void this.context.resume().catch(() => {});
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 1, this.context.currentTime, 0.02);
    }
  }

  /** Stops all sound until the next `unlock`. */
  suspend(): void {
    void this.context?.suspend().catch(() => {});
  }

  /** Does nothing until sound is unlocked. */
  startMenuMusic(): void {
    this.music?.start('menu');
  }

  /** Engine and music, from the start of a run. */
  startDriving(): void {
    this.startEngine();
    this.music?.start('drive');
  }

  /** `level` runs from 0 to 1 as the car speeds up. */
  setSpeed(level: number): void {
    this.setEngineSpeed(level);
    this.music?.setSpeed(level);
  }

  stopDriving(): void {
    this.stopEngine();
    this.music?.stop();
  }

  /** A soft, low hum under the rush of tyres and wind. */
  private startEngine(): void {
    const { context, master, noise } = this;
    if (!context || !master || !noise || this.engine) return;
    const now = context.currentTime;
    const output = context.createGain();
    output.gain.value = 0;
    output.gain.setTargetAtTime(1, now, 0.5);
    output.connect(master);

    const humGain = context.createGain();
    humGain.gain.value = ENGINE_VOLUME;
    humGain.connect(output);
    // Two almost equal, rounded tones: warm, without the buzz of a sawtooth.
    const hum = [0, 1].map(() => {
      const oscillator = context.createOscillator();
      oscillator.type = 'triangle';
      oscillator.connect(humGain);
      return oscillator;
    });

    const road = context.createBiquadFilter();
    road.type = 'lowpass';
    road.Q.value = 0.2;
    const roadGain = context.createGain();
    const wind = context.createBufferSource();
    wind.buffer = noise;
    wind.loop = true;
    wind.connect(road).connect(roadGain).connect(output);

    // Slow swells keep the sound from becoming a flat drone.
    const swell = context.createOscillator();
    swell.frequency.value = 0.11;
    const swellDepth = context.createGain();
    swellDepth.gain.value = ROAD_VOLUME * 0.3;
    swell.connect(swellDepth).connect(roadGain.gain);

    const sources = [...hum, wind, swell];
    for (const source of sources) source.start(now);
    this.engine = { hum, road, roadGain, output, sources };
    this.setEngineSpeed(0);
  }

  private setEngineSpeed(level: number): void {
    const { context, engine } = this;
    if (!context || !engine) return;
    const now = context.currentTime;
    const frequency = 58 + level * 24;
    engine.hum[0].frequency.setTargetAtTime(frequency, now, 0.3);
    engine.hum[1].frequency.setTargetAtTime(frequency * 1.006, now, 0.3);
    engine.road.frequency.setTargetAtTime(320 + level * 220, now, 0.3);
    engine.roadGain.gain.setTargetAtTime(ROAD_VOLUME * (0.7 + level * 0.3), now, 0.3);
  }

  private stopEngine(): void {
    const { context, engine } = this;
    if (!context || !engine) return;
    engine.output.gain.setTargetAtTime(0, context.currentTime, 0.05);
    for (const source of engine.sources) source.stop(context.currentTime + 0.4);
    this.engine = null;
  }

  whoosh(): void {
    this.playNoise({ type: 'bandpass', from: 500, to: 1500, volume: 0.16, duration: 0.2 });
  }

  crash(): void {
    this.playNoise({ type: 'lowpass', from: 3200, to: 120, volume: 0.75, duration: 0.7 });
    this.playTone('sine', 130, 38, 0.6, 0.45);
  }

  /** A two-tone truck horn. */
  horn(): void {
    const duration = 0.45;
    for (const frequency of [185, 233]) this.playTone('sawtooth', frequency, frequency * 0.99, 0.09, duration);
  }

  private playTone(type: OscillatorType, from: number, to: number, volume: number, duration: number): void {
    const { context, master } = this;
    if (!context || !master) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + duration);
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.03);
    gain.gain.setValueAtTime(volume, now + duration * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(master);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  private playNoise(options: {
    type: BiquadFilterType;
    from: number;
    to: number;
    volume: number;
    duration: number;
  }): void {
    const { context, master, noise } = this;
    if (!context || !master || !noise) return;
    const { type, from, to, volume, duration } = options;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + duration);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(gain).connect(master);
    source.start(now);
    source.stop(now + duration);
  }

  private createNoise(context: AudioContext): AudioBuffer {
    // Long enough that the loop in the road noise cannot be heard repeating.
    const buffer = context.createBuffer(1, context.sampleRate * 5, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
}
