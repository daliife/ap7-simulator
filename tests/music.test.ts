import { describe, expect, it } from 'vitest';
import { parseNote, SONGS } from '../src/music';

describe('the songs', () => {
  it('reads note names', () => {
    expect(parseNote('A4')).toBe(69);
    expect(parseNote('C5')).toBe(72);
    expect(() => parseNote('H2')).toThrow();
  });

  it('has complete bars with playable notes', () => {
    for (const { bars } of Object.values(SONGS).flatMap((song) => song.sections)) {
      expect(bars).toHaveLength(8);
      for (const { melody } of bars) {
        const tokens = melody.split(' ');
        expect(tokens, melody).toHaveLength(8);
        for (const token of tokens) {
          if (token !== '-' && token !== '.') expect(parseNote(token)).toBeGreaterThan(50);
        }
      }
    }
  });

  it('lets the driving tune leave the holiday behind', () => {
    const { sections, loopFrom, tempo } = SONGS.drive;
    expect(loopFrom).toBeGreaterThan(0);
    expect(loopFrom).toBeLessThan(sections.reduce((sum, { bars }) => sum + bars.length, 0));
    expect(tempo[1]).toBeGreaterThan(tempo[0]);
  });
});
