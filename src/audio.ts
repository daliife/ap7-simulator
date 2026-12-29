import { Music } from './music';
import { bass, clav, hiss, hornTone, kick, snare } from './timbre';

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
  private sting: GainNode | null = null;
  /** Sound effects share the music low-pass, so the kit stays in one colour. */
  private sfx: AudioNode | null = null;

  constructor(private muted: boolean) {}

  /** Browsers only allow sound after a tap, so call this from a tap or click handler. */
  unlock(): void {
    if (!this.context) {
      if (typeof AudioContext === 'undefined') return;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.context.destination);
      const colour = this.context.createBiquadFilter();
      colour.type = 'lowpass';
      colour.frequency.value = 5200;
      colour.Q.value = 0.4;
      colour.connect(this.master);
      this.sfx = colour;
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
    this.stopSting();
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
    this.stopSting();
  }

  /** A soft, low hum under the rush of tyres and wind. */
  private startEngine(): void {
    const { context, sfx, noise } = this;
    if (!context || !sfx || !noise || this.engine) return;
    const now = context.currentTime;
    const output = context.createGain();
    output.gain.value = 0;
    output.gain.setTargetAtTime(1, now, 0.5);
    output.connect(sfx);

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
    const { context, sfx, noise } = this;
    if (!context || !sfx || !noise) return;
    hiss(context, sfx, noise, context.currentTime, 0.18, 0.09, 1200, 'bandpass');
  }

  crash(): void {
    const { context, sfx, noise } = this;
    if (!context || !sfx || !noise) return;
    const now = context.currentTime;
    kick(context, sfx, now, 0.28);
    snare(context, sfx, noise, now, 0.22, 0.12);
    bass(context, sfx, 55, now, 0.28, 0.16);
  }

  /**
   * Original game-over sting in the style of old console losses: a short
   * descending phrase and a held last note. Played with the result screen.
   * Not a quote of any existing tune.
   */
  gameOver(): void {
    const { context, sfx } = this;
    if (!context || !sfx) return;
    this.stopSting();
    this.sting = context.createGain();
    this.sting.connect(sfx);
    const start = context.currentTime + 0.04;
    // F5 D5 A4 F4, then a held D4 over a low D. Frequencies in Hz.
    const notes: [number, number, number][] = [
      [698.46, 0, 0.11],
      [587.33, 0.13, 0.11],
      [440.0, 0.28, 0.13],
      [349.23, 0.44, 0.15],
      [293.66, 0.64, 0.62],
    ];
    for (const [frequency, at, duration] of notes) {
      clav(context, this.sting, frequency, start + at, duration, duration > 0.3 ? 0.07 : 0.08);
    }
    bass(context, this.sting, 146.83, start + 0.64, 0.62, 0.09);
  }

  /** A two-tone truck horn, filtered like the bass. */
  horn(): void {
    const { context, sfx } = this;
    if (!context || !sfx) return;
    const now = context.currentTime;
    hornTone(context, sfx, 185, now, 0.42, 0.07);
    hornTone(context, sfx, 233, now, 0.42, 0.06);
  }

  private stopSting(): void {
    const { sting, context } = this;
    if (!sting || !context) return;
    sting.gain.setTargetAtTime(0, context.currentTime, 0.03);
    this.sting = null;
  }

  private createNoise(context: AudioContext): AudioBuffer {
    // Long enough that the loop in the road noise cannot be heard repeating.
    const buffer = context.createBuffer(1, context.sampleRate * 5, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
}
