/**
 * Shared voices for the music and the sound effects, so every cue belongs
 * to the same funk kit: filtered saw clav, round bass, sine kick, noise snare.
 */

export const pluck = (
  context: AudioContext,
  destination: AudioNode,
  time: number,
  duration: number,
  volume: number,
): GainNode => {
  const gain = context.createGain();
  gain.gain.value = 0;
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(volume, time + 0.004);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume * 0.22), time + duration * 0.55);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  gain.connect(destination);
  return gain;
};

/** Short filtered pluck, closer to a clav or muted guitar than a pulse wave. */
export const clav = (
  context: AudioContext,
  destination: AudioNode,
  frequency: number,
  time: number,
  duration: number,
  volume: number,
): void => {
  const oscillator = context.createOscillator();
  oscillator.type = 'sawtooth';
  oscillator.frequency.setValueAtTime(frequency, time);
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1800, time);
  filter.frequency.exponentialRampToValueAtTime(900, time + duration);
  filter.Q.value = 0.9;
  oscillator.connect(filter).connect(pluck(context, destination, time, duration, volume));
  oscillator.start(time);
  oscillator.stop(time + duration + 0.03);
};

/** Round funk bass: a saw through a closing low-pass, with a sine underneath. */
export const bass = (
  context: AudioContext,
  destination: AudioNode,
  frequency: number,
  time: number,
  duration: number,
  volume: number,
): void => {
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 1.1;
  filter.frequency.setValueAtTime(980, time);
  filter.frequency.exponentialRampToValueAtTime(240, time + Math.min(0.14, duration));
  const saw = context.createOscillator();
  saw.type = 'sawtooth';
  saw.frequency.setValueAtTime(frequency, time);
  const sine = context.createOscillator();
  sine.type = 'sine';
  sine.frequency.setValueAtTime(frequency, time);
  const sineGain = context.createGain();
  sineGain.gain.value = 0.7;
  const body = pluck(context, destination, time, duration, volume);
  saw.connect(filter).connect(body);
  sine.connect(sineGain).connect(body);
  saw.start(time);
  sine.start(time);
  saw.stop(time + duration + 0.03);
  sine.stop(time + duration + 0.03);
};

export const kick = (
  context: AudioContext,
  destination: AudioNode,
  time: number,
  volume: number,
): void => {
  const oscillator = context.createOscillator();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(132, time);
  oscillator.frequency.exponentialRampToValueAtTime(42, time + 0.1);
  oscillator.connect(pluck(context, destination, time, 0.16, volume));
  oscillator.start(time);
  oscillator.stop(time + 0.18);
};

export const hiss = (
  context: AudioContext,
  destination: AudioNode,
  noise: AudioBuffer,
  time: number,
  duration: number,
  volume: number,
  frequency: number,
  type: BiquadFilterType,
): void => {
  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  if (type === 'bandpass') filter.Q.value = 0.8;
  source.connect(filter).connect(pluck(context, destination, time, duration, volume));
  source.start(time, Math.random() * 4);
  source.stop(time + duration + 0.02);
};

export const snare = (
  context: AudioContext,
  destination: AudioNode,
  noise: AudioBuffer,
  time: number,
  duration: number,
  volume: number,
): void => {
  hiss(context, destination, noise, time, duration, volume, 1400, 'bandpass');
  const body = context.createOscillator();
  body.type = 'triangle';
  body.frequency.setValueAtTime(190, time);
  body.frequency.exponentialRampToValueAtTime(120, time + duration);
  body.connect(pluck(context, destination, time, duration * 0.7, volume * 0.55));
  body.start(time);
  body.stop(time + duration + 0.02);
};

export const hat = (
  context: AudioContext,
  destination: AudioNode,
  noise: AudioBuffer,
  time: number,
  duration: number,
  volume: number,
  open: boolean,
): void => {
  hiss(context, destination, noise, time, duration, volume, open ? 5200 : 7600, 'highpass');
};

/** A held two-tone horn, filtered like the bass so it sits with the groove. */
export const hornTone = (
  context: AudioContext,
  destination: AudioNode,
  frequency: number,
  time: number,
  duration: number,
  volume: number,
): void => {
  const oscillator = context.createOscillator();
  oscillator.type = 'sawtooth';
  oscillator.frequency.setValueAtTime(frequency, time);
  oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.99, time + duration);
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 1.1;
  filter.frequency.setValueAtTime(1400, time);
  filter.frequency.exponentialRampToValueAtTime(700, time + duration);
  const gain = context.createGain();
  gain.gain.value = 0;
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(volume, time + 0.02);
  gain.gain.setValueAtTime(volume, time + duration * 0.65);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  oscillator.connect(filter).connect(gain).connect(destination);
  oscillator.start(time);
  oscillator.stop(time + duration + 0.03);
};
