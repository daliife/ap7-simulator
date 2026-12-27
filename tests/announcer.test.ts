import { describe, expect, it } from 'vitest';
import { Announcer, type Announcement } from '../src/game/announcer';

/** Drives at 50 m/s, passing just over one truck per second. */
const drive = (seconds: number): { time: number; message: Announcement }[] => {
  const announcer = new Announcer();
  const shown: { time: number; message: Announcement }[] = [];
  for (let time = 0; time <= seconds; time += 0.1) {
    const message = announcer.update(time, time * 50, Math.floor(time * 1.25));
    if (message) shown.push({ time, message });
  }
  return shown;
};

describe('messages during a run', () => {
  it('stays quiet until the first kilometre', () => {
    const [first] = drive(25);
    expect(first.message).toEqual({ type: 'km', value: 1 });
    expect(first.time).toBeCloseTo(20, 0);
  });

  it('announces every milestone once, in order', () => {
    const messages = drive(210).map(({ message }) => message);
    const values = (type: 'km' | 'trucks') =>
      messages.flatMap((m) => (m.type === type ? [m.value] : []));
    expect(values('km')).toEqual([1, 2, 3, 5, 10]);
    expect(values('trucks')).toEqual([50, 100, 250]);
  });

  it('leaves time to read each message', () => {
    const shown = drive(300);
    for (let i = 1; i < shown.length; i++) {
      expect(shown[i].time - shown[i - 1].time).toBeGreaterThan(5.9);
    }
  });

  it('shows kilometre milestones on time, even at top speed and with a truck milestone just before', () => {
    const announcer = new Announcer();
    for (let time = 0; time < 160; time += 0.1) {
      const km = (time * 66) / 1000;
      const message = announcer.update(time, km * 1000, km > 2.95 ? 50 : 0);
      if (message?.type === 'km') expect(km - message.value).toBeLessThan(0.02);
    }
  });
});
