/**
 * Original funk loop. One groove; only the tempo changes while driving.
 * A bar has sixteen sixteenths: a note, "-" to hold it, or "." for silence.
 */

import { bass as playBass, clav, hat, kick, snare } from './timbre';

type ChordName = 'Dm' | 'G' | 'C' | 'A';

interface Bar {
  chord: ChordName;
  melody: string;
  /** Bass intervals from the chord root, keyed by sixteenth. */
  bass: Record<number, number>;
  kick: number[];
  stab: number[];
  snare: number[];
  /** Quiet snare taps between the backbeats. */
  ghost: number[];
}

const bar = (
  chord: ChordName,
  melody: string,
  bass: Record<number, number>,
  kick: number[],
  stab: number[],
  snare: number[],
  ghost: number[] = [],
): Bar => ({ chord, melody, bass, kick, stab, snare, ghost });

/**
 * Dm – G – C – A, twice. Bass, drums and short offbeat stabs carry the groove.
 * The clav line stays sparse. Every pitched note belongs to the named triad.
 */
const LOOP: Bar[] = [
  bar(
    'Dm',
    'D5 . . . . F5 . . A4 . . . . . D5 .',
    { 0: 0, 3: 0, 6: 12, 8: 0, 10: 7, 14: 3 },
    [0, 7, 10],
    [2, 6, 11, 14],
    [4, 12],
    [7, 15],
  ),
  bar(
    'G',
    '. . B4 . . . D5 . . . G4 . . . B4 .',
    { 0: 0, 2: 0, 4: 7, 7: 12, 8: 0, 11: 4, 13: 7 },
    [0, 6, 8, 11],
    [3, 6, 10, 14],
    [4, 12],
    [2, 9],
  ),
  bar(
    'C',
    'E5 . . . G4 . . . . C5 . . E5 . . .',
    { 0: 0, 3: 7, 6: 12, 8: 0, 9: 0, 12: 4, 15: 7 },
    [0, 8, 10, 14],
    [2, 7, 10, 13],
    [4, 12],
    [6, 11],
  ),
  bar(
    'A',
    '. C#5 . . . . E5 . . A4 . . . . C#5 .',
    { 0: 0, 3: 12, 6: 4, 8: 0, 10: 7, 12: 12, 14: 4 },
    [0, 6, 9, 10],
    [1, 6, 10, 15],
    [4, 12],
    [7],
  ),
  bar(
    'Dm',
    'A4 . . . D5 . . . . . F5 . A4 . . .',
    { 0: 0, 3: 7, 4: 12, 8: 0, 11: 3, 13: 12, 14: 7 },
    [0, 4, 8, 10],
    [2, 5, 10, 14],
    [4, 12],
    [15],
  ),
  bar(
    'G',
    'D5 . . . . B4 . . G4 . . . . . D5 .',
    { 0: 0, 3: 12, 6: 7, 8: 0, 10: 4, 12: 7, 15: 12 },
    [0, 6, 8],
    [2, 6, 9, 14],
    [4, 12],
    [10, 15],
  ),
  bar(
    'C',
    '. . G4 . . E5 . . C5 . . . G4 . . .',
    { 0: 0, 2: 12, 6: 7, 8: 0, 11: 4, 14: 7 },
    [0, 3, 8, 11],
    [3, 6, 10, 13],
    [4, 12],
    [7, 14],
  ),
  bar(
    'A',
    'E5 . . . C#5 . . . A4 . . . E5 . . .',
    { 0: 0, 3: 12, 6: 7, 8: 0, 10: 4, 12: 12, 14: 7, 15: 12 },
    [0, 6, 8, 10, 14],
    [2, 6, 11, 14],
    [4, 12, 15],
    [9],
  ),
];

interface Song {
  bars: Bar[];
  tempo: [number, number];
  volume: number;
  fadeIn: number;
}

export const SONGS = {
  menu: { bars: LOOP, tempo: [96, 96], volume: 0.82, fadeIn: 0.3 },
  drive: { bars: LOOP, tempo: [108, 132], volume: 1, fadeIn: 0 },
} satisfies Record<string, Song>;

export type SongName = keyof typeof SONGS;

/** Stab voicings and bass roots. Pitch classes match the chord name. */
export const CHORDS: Record<ChordName, { stab: [number, number, number]; bass: number }> = {
  Dm: { stab: [65, 69, 74], bass: 50 },
  G: { stab: [67, 71, 74], bass: 43 },
  C: { stab: [64, 67, 72], bass: 48 },
  A: { stab: [69, 73, 76], bass: 45 },
};

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "A4" becomes 69, "C#5" becomes 73. */
export const parseNote = (token: string): number => {
  const match = /^([A-G])([#b]?)(\d)$/.exec(token);
  if (!match) throw new Error(`Unknown note ${token}`);
  const accidental = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
  return SEMITONES[match[1]] + accidental + (Number(match[3]) + 1) * 12;
};

const toFrequency = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

const STEPS_PER_BAR = 16;
const LOOKAHEAD = 0.25;
const VOLUME = { clav: 0.038, stab: 0.028, bass: 0.11, kick: 0.16, snare: 0.05, ghost: 0.016, hat: 0.012 };

const BARS = { menu: SONGS.menu.bars, drive: SONGS.drive.bars };
const TOKENS = {
  menu: BARS.menu.map(({ melody }) => melody.split(' ')),
  drive: BARS.drive.map(({ melody }) => melody.split(' ')),
};

export class Music {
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
  ) {}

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
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 5200;
    filter.Q.value = 0.4;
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

  /** `level` runs from 0 to 1 as the car speeds up. Only the tempo follows it. */
  setSpeed(level: number): void {
    const [slow, fast] = SONGS[this.song].tempo;
    this.tempo = slow + (fast - slow) * level;
  }

  private schedule(until = this.context.currentTime + LOOKAHEAD): void {
    this.nextTime = Math.max(this.nextTime, this.context.currentTime);
    while (this.nextTime < until) {
      const length = 60 / this.tempo / 4;
      this.playStep(this.nextTime, length);
      this.nextTime += length;
      this.step = (this.step + 1) % (BARS[this.song].length * STEPS_PER_BAR);
    }
  }

  private playStep(time: number, length: number): void {
    const barIndex = Math.floor(this.step / STEPS_PER_BAR);
    const current = BARS[this.song][barIndex];
    const tokens = TOKENS[this.song][barIndex];
    const step = this.step % STEPS_PER_BAR;
    const { stab, bass } = CHORDS[current.chord];

    if (/^[A-G]/.test(tokens[step])) {
      let held = 1;
      while (tokens[step + held] === '-') held++;
      clav(
        this.context,
        this.output!,
        toFrequency(parseNote(tokens[step])),
        time,
        Math.min(0.16, held * length * 0.7),
        VOLUME.clav,
      );
    }

    if (current.stab.includes(step)) {
      for (const note of stab) clav(this.context, this.output!, toFrequency(note), time, 0.07, VOLUME.stab);
    }

    const interval = current.bass[step];
    if (interval !== undefined) {
      playBass(this.context, this.output!, toFrequency(bass + interval), time, length * 0.92, VOLUME.bass);
    }

    this.drums(time, step, current);
  }

  private drums(time: number, step: number, current: Bar): void {
    const output = this.output;
    if (!output) return;
    if (current.kick.includes(step)) kick(this.context, output, time, VOLUME.kick);
    if (current.snare.includes(step)) snare(this.context, output, this.noise, time, 0.12, VOLUME.snare);
    if (current.ghost.includes(step)) snare(this.context, output, this.noise, time, 0.05, VOLUME.ghost);
    const open = step === 14 && current.chord === 'A';
    hat(this.context, output, this.noise, time, open ? 0.08 : 0.025, VOLUME.hat * (step % 4 === 0 ? 1.3 : 0.7), open);
  }
}
