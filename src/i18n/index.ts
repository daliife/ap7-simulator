import type { KmMilestone, TruckMilestone } from '../game/announcer';
import { ca } from './ca';
import { en } from './en';
import { es } from './es';

export interface Messages {
  tagline: string;
  play: string;
  howToTouch: string;
  howToKeys: string;
  best: string;
  passed: string;
  /** Follows a percentage. */
  leftLane: string;
  pause: string;
  paused: string;
  resume: string;
  quit: string;
  retry: string;
  share: string;
  copied: string;
  shareFailed: string;
  menu: string;
  newBest: string;
  mute: string;
  unmute: string;
  language: string;
  noWebgl: string;
  shareText: (km: string, trucks: number) => string;
  /** Ends the shared message. */
  shareChallenge: string;
  /** Jokes for the message boards above the motorway. */
  signs: string[];
  truckUnit: string;
  kmMilestones: Record<KmMilestone, string>;
  truckMilestones: Record<TruckMilestone, string>;
  /** Shown after hitting a truck. */
  crashes: string[];
  /** Shown after hitting a car in the left lane. */
  carCrashes: string[];
}

export const LANGUAGES = {
  ca: { name: 'Català', messages: ca },
  es: { name: 'Castellano', messages: es },
  en: { name: 'English', messages: en },
} as const;

export type Language = keyof typeof LANGUAGES;

export const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && Object.hasOwn(LANGUAGES, value);

/** The first supported browser language, or Catalan. */
export const detectLanguage = (preferred: readonly string[]): Language => {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (isLanguage(base)) return base;
  }
  return 'ca';
};

export const formatKm = (metres: number, language: Language): string =>
  new Intl.NumberFormat(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    Math.floor(metres / 10) / 100,
  );

export const formatPercent = (share: number, language: Language): string =>
  new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 }).format(share);
