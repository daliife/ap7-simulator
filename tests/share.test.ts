import { describe, expect, it } from 'vitest';
import { emojiBar } from '../src/share';

describe('the shared result', () => {
  it('draws the left-lane share as ten squares', () => {
    expect(emojiBar(0)).toBe('⬛'.repeat(10));
    expect(emojiBar(0.64)).toBe('🟨'.repeat(6) + '⬛'.repeat(4));
    expect(emojiBar(1)).toBe('🟨'.repeat(10));
  });
});
