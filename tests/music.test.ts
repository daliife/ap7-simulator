import { describe, expect, it } from 'vitest';
import { CHORDS, parseNote, SONGS } from '../src/music';

const TRIADS: Record<string, number[]> = {
  Dm: [2, 5, 9],
  G: [2, 7, 11],
  C: [0, 4, 7],
  A: [1, 4, 9],
};

const pitchClasses = (notes: number[]) => [...new Set(notes.map((note) => note % 12))].sort((a, b) => a - b);

describe('the songs', () => {
  it('reads note names', () => {
    expect(parseNote('A4')).toBe(69);
    expect(parseNote('C5')).toBe(72);
    expect(parseNote('F#5')).toBe(78);
    expect(parseNote('C#5')).toBe(73);
    expect(parseNote('Bb4')).toBe(70);
    expect(() => parseNote('H2')).toThrow();
  });

  it('has complete bars with playable notes', () => {
    for (const { bars } of Object.values(SONGS)) {
      expect(bars).toHaveLength(8);
      for (const { melody } of bars) {
        const tokens = melody.split(' ');
        expect(tokens, melody).toHaveLength(16);
        for (const token of tokens) {
          if (token !== '-' && token !== '.') expect(parseNote(token)).toBeGreaterThan(50);
        }
      }
    }
  });

  it('uses one four-chord loop, and only the driving tempo changes', () => {
    const chords = [...new Set(SONGS.drive.bars.map(({ chord }) => chord))];
    expect(chords).toEqual(['Dm', 'G', 'C', 'A']);
    expect(SONGS.menu.bars).toEqual(SONGS.drive.bars);
    expect(SONGS.menu.tempo[0]).toBe(SONGS.menu.tempo[1]);
    expect(SONGS.drive.tempo[1]).toBeGreaterThan(SONGS.drive.tempo[0]);
  });

  it('plays only the notes of the named chord in each bar', () => {
    for (const { chord, melody, bass } of SONGS.drive.bars) {
      const triad = TRIADS[chord];
      const { stab, bass: root } = CHORDS[chord];
      expect(pitchClasses(stab), `${chord} stab`).toEqual(triad);

      const melodyNotes = melody
        .split(' ')
        .filter((token) => token !== '.' && token !== '-')
        .map(parseNote);
      expect(melodyNotes.length, `${chord} melody`).toBeGreaterThan(0);
      for (const note of melodyNotes) {
        expect(triad, `${chord} melody ${note}`).toContain(note % 12);
      }

      const bassNotes = Object.values(bass).map((interval) => root + interval);
      for (const note of bassNotes) {
        expect(triad, `${chord} bass ${note}`).toContain(note % 12);
      }
    }
  });

  it('gives each bar its own rhythm', () => {
    const pockets = SONGS.drive.bars.map(({ kick, stab, bass }) =>
      JSON.stringify({ kick, stab, bass }),
    );
    expect(new Set(pockets).size).toBe(pockets.length);
  });
});
