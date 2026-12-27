import { describe, expect, it } from 'vitest';
import { detectLanguage, formatKm, LANGUAGES } from '../src/i18n';

describe('languages', () => {
  it('follows the browser language and falls back to Catalan', () => {
    expect(detectLanguage(['es-ES', 'en'])).toBe('es');
    expect(detectLanguage(['fr-FR', 'en-GB'])).toBe('en');
    expect(detectLanguage(['de'])).toBe('ca');
    expect(detectLanguage([])).toBe('ca');
  });

  it('offers the same signs and jokes in every language', () => {
    const all = Object.values(LANGUAGES).map(({ messages }) => messages);
    for (const messages of all) {
      expect(messages.signs).toHaveLength(all[0].signs.length);
      expect(messages.crashes).toHaveLength(all[0].crashes.length);
      expect(messages.carCrashes).toHaveLength(all[0].carCrashes.length);
    }
  });

  it('formats distances for the language, never rounding up', () => {
    expect(formatKm(1239, 'en')).toBe('1.23');
    expect(formatKm(1239, 'ca')).toBe('1,23');
  });
});
