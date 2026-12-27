/**
 * An original tune for an old console: two pulse waves, a triangle bass and noise drums.
 * A bar has eight tokens, one per eighth note: a note, "-" to hold it, or "." for silence.
 */

type ChordName = 'C' | 'Em' | 'F' | 'G' | 'Am';

interface Bar {
  chord: ChordName;
  /** Chord for the second half of the bar, if it changes. */
  then?: ChordName;
  melody: string;
}

interface Section {
  bars: Bar[];
  /** Calm and light sections drop the kick and snare, lively ones add fast arpeggios. */
  mood: 'steady' | 'lively' | 'light' | 'calm';
}

const bar = (chord: ChordName, melody: string, then?: ChordName): Bar => ({ chord, melody, then });

const cruise: Section = {
  mood: 'steady',
  bars: [
    bar('C', 'E5 - G5 - E5 D5 C5 -'),
    bar('Am', 'A4 - C5 - E5 - D5 C5'),
    bar('F', 'F5 - E5 D5 C5 - A4 -'),
    bar('G', 'B4 - D5 - G5 - - .'),
    bar('C', 'E5 - G5 - C6 B5 G5 -'),
    bar('Am', 'A5 - E5 - C5 - D5 E5'),
    bar('F', 'F5 - A5 G5 F5 - D5 -'),
    bar('G', 'E5 D5 B4 D5 C5 - - .', 'C'),
  ],
};

const overtake: Section = {
  mood: 'lively',
  bars: [
    bar('F', 'A5 - . A5 G5 - F5 -'),
    bar('G', 'G5 - . G5 F5 - D5 -'),
    bar('Em', 'E5 - . E5 G5 - B5 -'),
    bar('Am', 'A5 - - G5 E5 - C5 -'),
    bar('F', 'F5 . F5 . A5 - G5 F5'),
    bar('G', 'G5 . G5 . B5 - A5 G5'),
    bar('C', 'C6 - G5 - E5 - G5 -'),
    bar('G', 'D5 - E5 - F5 - G5 -'),
  ],
};

const serviceArea: Section = {
  mood: 'calm',
  bars: [
    bar('Am', 'C5 - - - B4 - A4 -'),
    bar('F', 'A4 - - - C5 - - -'),
    bar('C', 'G4 - - - C5 - D5 -'),
    bar('G', 'D5 - - - B4 - - .'),
    bar('Am', 'C5 - - - D5 - E5 -'),
    bar('F', 'F5 - - - E5 - C5 -'),
    bar('C', 'E5 - - - D5 - C5 -'),
    bar('G', 'D5 - - - . . G5 -'),
  ],
};

/** For the start screen: unhurried, the holiday has not gone wrong yet. */
const packing: Section = {
  mood: 'light',
  bars: [
    bar('C', 'G4 - C5 - E5 - D5 C5'),
    bar('Am', 'A4 - - C5 B4 - A4 -'),
    bar('F', 'A4 - C5 - F5 - E5 D5'),
    bar('G', 'D5 - - - B4 - - .'),
    bar('C', 'G4 - C5 - E5 - G5 -'),
    bar('Am', 'E5 - D5 C5 A4 - C5 -'),
    bar('F', 'D5 - C5 A4 C5 - D5 -'),
    bar('G', 'D5 - B4 D5 C5 - - .', 'C'),
  ],
};

const seaView: Section = {
  mood: 'calm',
  bars: [
    bar('F', 'C5 - - - A4 - C5 -'),
    bar('G', 'D5 - - - B4 - D5 -'),
    bar('Em', 'E5 - - - D5 - B4 -'),
    bar('Am', 'C5 - - - A4 - - .'),
    bar('F', 'A4 - C5 - F5 - - -'),
    bar('G', 'G5 - F5 - D5 - - -'),
    bar('C', 'E5 - - D5 C5 - G4 -'),
    bar('G', 'D5 - - - . . . .'),
  ],
};

interface Song {
  sections: Section[];
  /** Beats per minute at the start, and at full speed. */
  tempo: [number, number];
  volume: number;
  /** Seconds to fade in. */
  fadeIn: number;
}

export const SONGS = {
  menu: { sections: [packing, packing, seaView], tempo: [104, 104], volume: 0.8, fadeIn: 0.3 },
  drive: {
    sections: [cruise, cruise, overtake, cruise, serviceArea, overtake],
    tempo: [120, 138],
    volume: 1,
    fadeIn: 0,
  },
} satisfies Record<string, Song>;

export type SongName = keyof typeof SONGS;

/** Chord notes as MIDI numbers, and the bass note below them. */
const CHORDS: Record<ChordName, { notes: [number, number, number]; bass: number }> = {
  C: { notes: [64, 67, 72], bass: 48 },
  Em: { notes: [64, 67, 71], bass: 52 },
  F: { notes: [65, 69, 72], bass: 53 },
  G: { notes: [62, 67, 71], bass: 43 },
  Am: { notes: [64, 69, 72], bass: 45 },
};

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "A4" becomes 69. */
export const parseNote = (token: string): number => {
  const match = /^([A-G])(\d)$/.exec(token);
  if (!match) throw new Error(`Unknown note ${token}`);
  return SEMITONES[match[1]] + (Number(match[2]) + 1) * 12;
};

const toFrequency = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

const STEPS_PER_BAR = 16;
/** Notes are planned this far ahead, so a slow frame never causes a gap. */
const LOOKAHEAD = 0.25;
const VOLUME = { lead: 0.05, chords: 0.017, bass: 0.075, kick: 0.11, snare: 0.035, hat: 0.012 };

const readBars = ({ sections }: Song) =>
  sections.flatMap(({ bars, mood }) => bars.map((b) => ({ ...b, mood, tokens: b.melody.split(' ') })));

const BARS = { menu: readBars(SONGS.menu), drive: readBars(SONGS.drive) };

export class Music {
  private readonly lead: PeriodicWave;
  private readonly soft: PeriodicWave;
  private output: GainNode | null = null;
  private timer = 0;
  private step = 0;
  private nextTime = 0;
  private song: SongName = 'menu';
  private tempo = 0;

  constructor(
    private readonly context: AudioContext,
    private readonly destination: AudioNode,
    private readonly noise: AudioBuffer,
  ) {
    this.lead = this.pulse(0.25);
    this.soft = this.pulse(0.5);
  }

  /** Starts a song from the beginning, unless it is already playing. */
  start(song: SongName): void {
    if (this.output && this.song === song) return;
    this.stop();
    const { context } = this;
    const { volume, fadeIn } = SONGS[song];
    this.song = song;
    this.setSpeed(0);
    this.output = context.createGain();
    this.output.gain.value = fadeIn > 0 ? 0 : volume;
    if (fadeIn > 0) this.output.gain.setTargetAtTime(volume, context.currentTime, fadeIn);
    // Takes the edge off the pulse waves on small speakers.
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 5200;
    this.output.connect(filter).connect(this.destination);
    this.step = 0;
    this.nextTime = context.currentTime + 0.1;
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 60);
  }

  stop(): void {
    const { output, context } = this;
    if (!output) return;
    clearInterval(this.timer);
    output.gain.setTargetAtTime(0, context.currentTime, 0.04);
    this.output = null;
  }

  /** `level` runs from 0 to 1 as the car speeds up. */
  setSpeed(level: number): void {
    const [slow, fast] = SONGS[this.song].tempo;
    this.tempo = slow + (fast - slow) * level;
  }

  private schedule(until = this.context.currentTime + LOOKAHEAD): void {
    // After a long hiccup, carry on from now instead of rushing to catch up.
    this.nextTime = Math.max(this.nextTime, this.context.currentTime);
    while (this.nextTime < until) {
      const length = 60 / this.tempo / 4;
      this.playStep(this.nextTime, length);
      this.nextTime += length;
      this.step = (this.step + 1) % (BARS[this.song].length * STEPS_PER_BAR);
    }
  }

  private playStep(time: number, length: number): void {
    const { chord, then, tokens, mood } = BARS[this.song][Math.floor(this.step / STEPS_PER_BAR)];
    const step = this.step % STEPS_PER_BAR;
    const { notes, bass } = CHORDS[then && step >= 8 ? then : chord];
    const isEighth = step % 2 === 0;
    const eighth = step / 2;

    if (isEighth && /^[A-G]/.test(tokens[eighth])) {
      let held = 1;
      while (tokens[eighth + held] === '-') held++;
      this.tone(this.lead, parseNote(tokens[eighth]), time, held * length * 2 * 0.92, VOLUME.lead);
    }

    if (mood === 'lively') {
      const arpeggio = [notes[0], notes[1], notes[2], notes[1]];
      this.tone(this.soft, arpeggio[step % 4], time, length * 0.8, VOLUME.chords);
    } else if (step % 4 === 2) {
      // Short chords between the beats give the tune its bounce.
      const duration = mood === 'calm' ? length * 1.8 : length * 1.1;
      for (const note of notes) this.tone(this.soft, note, time, duration, VOLUME.chords * 0.8);
    }

    // Root, octave, fifth, octave
    const bassLine: Record<number, number> = mood === 'calm' ? { 0: 0, 8: 7 } : { 0: 0, 4: 12, 6: 0, 8: 7, 12: 12, 14: 7 };
    const interval = bassLine[step];
    if (interval !== undefined) {
      this.tone('triangle', bass + interval, time, length * (mood === 'calm' ? 6 : 1.8), VOLUME.bass);
    }

    if (mood === 'steady' || mood === 'lively') {
      if (step === 0 || step === 8 || step === 10) this.kick(time);
      if (step === 4 || step === 12) this.hiss(time, 0.11, VOLUME.snare, 1400);
    }
    if (step % 4 === 2) this.hiss(time, 0.035, VOLUME.hat, 6000);
  }

  private tone(
    wave: PeriodicWave | 'triangle',
    midi: number,
    time: number,
    duration: number,
    volume: number,
  ): void {
    const oscillator = this.context.createOscillator();
    if (wave instanceof PeriodicWave) oscillator.setPeriodicWave(wave);
    else oscillator.type = 'triangle';
    oscillator.frequency.value = toFrequency(midi);
    const gain = this.envelope(time, duration, volume, 0.55);
    oscillator.connect(gain);
    oscillator.start(time);
    oscillator.stop(time + duration + 0.02);
  }

  private kick(time: number): void {
    const oscillator = this.context.createOscillator();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(170, time);
    oscillator.frequency.exponentialRampToValueAtTime(48, time + 0.1);
    oscillator.connect(this.envelope(time, 0.12, VOLUME.kick, 0.3));
    oscillator.start(time);
    oscillator.stop(time + 0.14);
  }

  private hiss(time: number, duration: number, volume: number, from: number): void {
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = from;
    source.connect(filter).connect(this.envelope(time, duration, volume, 0.2));
    source.start(time, Math.random() * 4);
    source.stop(time + duration + 0.02);
  }

  /** A quick attack, then a slow fade to `sustain`, without clicks at either end. */
  private envelope(time: number, duration: number, volume: number, sustain: number): GainNode {
    const gain = this.context.createGain();
    // Silent from the very first sample, or rounding can let a loud click through.
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.006);
    gain.gain.linearRampToValueAtTime(volume * sustain, time + duration * 0.85);
    gain.gain.linearRampToValueAtTime(0, time + duration);
    if (this.output) gain.connect(this.output);
    return gain;
  }

  /** The hollow sound of old consoles. `duty` is the share of the wave that is high. */
  private pulse(duty: number): PeriodicWave {
    const harmonics = 24;
    const real = new Float32Array(harmonics);
    for (let n = 1; n < harmonics; n++) real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
    return this.context.createPeriodicWave(real, new Float32Array(harmonics));
  }
}
