const PREFIX = 'ap7-simulator:';

/** Storage can be blocked, for example in private browsing. The game then just forgets. */
const read = (key: string): string | null => {
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string): void => {
  try {
    localStorage.setItem(PREFIX + key, value);
  } catch {
    // Nothing useful to do.
  }
};

export const storage = {
  /** Best distance in metres. */
  get best(): number {
    const value = Number(read('best'));
    return Number.isFinite(value) && value > 0 ? value : 0;
  },
  set best(metres: number) {
    write('best', String(metres));
  },
  get muted(): boolean {
    return read('muted') === '1';
  },
  set muted(muted: boolean) {
    write('muted', muted ? '1' : '0');
  },
  get language(): string | null {
    return read('language');
  },
  set language(language: string) {
    write('language', language);
  },
};
