import type { Announcement } from '../game/announcer';
import { formatKm, formatPercent, LANGUAGES, type Language, type Messages } from '../i18n';
import { emojiBar } from '../share';

export type ScreenName = 'menu' | 'paused' | 'over' | null;

export interface UiActions {
  play: () => void;
  pause: () => void;
  resume: () => void;
  menu: () => void;
  share: () => void;
  toggleMute: () => void;
  setLanguage: (language: Language) => void;
}

export interface Result {
  distance: number;
  best: number;
  passed: number;
  /** From 0 to 1. */
  leftLaneShare: number;
  isBest: boolean;
  hitCar: boolean;
  joke: number;
}

const ICONS = {
  pause: '<path d="M8 5v14M16 5v14"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  muted: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',
  play: '<path class="solid" d="M8 5.5v13l10.500-6.500z"/>',
  retry: '<path d="M19 12a7 7 0 1 1-2.200-5.100M19 3.500v4.500h-4.500"/>',
  share: '<path d="M12 15V4M7.500 8L12 3.500 16.500 8M5 13v6.500h14V13"/>',
  home: '<path d="M4 11.500L12 4.500l8 7M6.500 10v9.500h11V10"/>',
  truck: '<path class="solid" d="M2.500 6h11.500v10H2.500zM15.500 9h3.500l2.500 3.500V16h-6z"/><circle class="solid" cx="7" cy="17.500" r="2.300"/><circle class="solid" cx="17.500" cy="17.500" r="2.300"/>',
  cup: '<path d="M5 10h11v5.500a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 11.500h1.500a2.200 2.200 0 0 1 0 4.500H16M8.500 3.500c-1 1.200 1 2 0 3.300M12.500 3.500c-1 1.200 1 2 0 3.300"/>',
};

/** The player's car from above, for the instructions and the result. */
const CAR = `<svg class="car" viewBox="0 0 24 36" aria-hidden="true">
  <path fill="#2b2f3d" d="M1 7h22v7H1zM1 23h22v7H1z"/>
  <rect x="3" y="1" width="18" height="34" rx="6" fill="#ff4a36"/>
  <rect x="5.500" y="10" width="13" height="18" rx="4" fill="#35506b"/>
  <rect x="6.500" y="14" width="11" height="10" rx="2" fill="#ff4a36"/>
  <rect x="8" y="15.500" width="8" height="4" rx="1" fill="#ffc82e"/>
</svg>`;

const icon = (name: keyof typeof ICONS): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

/**
 * Phones and tablets. `pointer: coarse` alone misses some iPhones, especially with
 * "Request Desktop Website". A laptop with a touchscreen still has a fine pointer.
 */
export const usesTouch = (): boolean => {
  if (window.matchMedia('(pointer: coarse)').matches) return true;
  return navigator.maxTouchPoints > 0 && !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
};

/** All text and buttons are HTML on top of the canvas: sharp, translatable and accessible. */
export class Ui {
  private readonly root: HTMLElement;
  private language: Language = 'ca';
  private muted = false;
  private best = 0;
  private result: Result | null = null;
  private signTimer = 0;
  private toastTimer = 0;

  constructor(root: HTMLElement, actions: UiActions) {
    this.root = root;
    root.innerHTML = `
      <div class="hud" data-part="hud" hidden>
        <div class="score-bar">
          <p class="distance"><span data-value="distance">0.00</span> km</p>
          <p class="trucks" data-part="trucks">${icon('truck')}<span data-value="trucks">0</span></p>
        </div>
        <p class="milestone" data-part="sign" hidden></p>
        <p class="hint" data-part="hint" data-how-to hidden></p>
        <p class="countdown" data-part="countdown" role="status" hidden></p>
      </div>

      <div class="corner">
        <button class="round" data-action="toggleMute" data-part="mute"></button>
        <button class="round" data-action="pause" data-part="pause" hidden>${icon('pause')}</button>
      </div>

      <main class="screen" data-screen="menu" hidden>
        <div class="languages" role="group" data-part="languages"></div>
        <header class="road-sign title">
          <h1><span class="route">AP-7</span> Simulator</h1>
          <p data-text="tagline"></p>
          <p class="sticker" data-part="menu-best"></p>
        </header>
        <div class="actions">
          <div class="how-to">
            <div class="lanes" data-part="lanes" aria-hidden="true"><kbd data-key="left"></kbd>${CAR}<kbd data-key="right"></kbd></div>
            <p data-how-to></p>
          </div>
          <button class="primary" data-action="play">${icon('play')}<span data-text="play"></span></button>
        </div>
      </main>

      <section class="screen" data-screen="paused" hidden>
        <header class="road-sign rest">${icon('cup')}<h2 data-text="paused"></h2></header>
        <div class="actions">
          <button class="primary" data-action="resume">${icon('play')}<span data-text="resume"></span></button>
          <button class="secondary" data-action="menu">${icon('home')}<span data-text="quit"></span></button>
        </div>
      </section>

      <section class="screen" data-screen="over" hidden>
        <div class="result">
          <p class="joke" data-part="joke"></p>
          <div class="road-sign">
            <p class="sticker" data-part="new-best" data-text="newBest"></p>
            <p class="score"><span data-value="result"></span> km</p>
            <dl>
              <div><dt data-text="best"></dt><dd data-value="best"></dd></div>
              <div><dt data-text="passed"></dt><dd data-value="passed"></dd></div>
            </dl>
            <div class="left-lane">
              <div class="lane-bar" data-part="lane-bar" aria-hidden="true">${CAR}</div>
              <p><strong data-value="left-lane"></strong> <span data-text="leftLane"></span></p>
            </div>
          </div>
        </div>
        <div class="actions">
          <button class="primary" data-action="play">${icon('retry')}<span data-text="retry"></span></button>
          <div class="row">
            <button class="secondary" data-action="share">${icon('share')}<span data-part="share" role="status"></span></button>
            <button class="secondary" data-action="menu">${icon('home')}<span data-text="menu"></span></button>
          </div>
        </div>
      </section>`;

    const languages = this.part('languages');
    for (const [code, { name }] of Object.entries(LANGUAGES)) {
      const button = document.createElement('button');
      button.textContent = code.toUpperCase();
      button.setAttribute('aria-label', name);
      button.lang = code;
      button.dataset.language = code;
      button.addEventListener('click', () => actions.setLanguage(code as Language));
      languages.append(button);
    }
    for (const button of root.querySelectorAll<HTMLElement>('[data-action]')) {
      const action = button.dataset.action as Exclude<keyof UiActions, 'setLanguage'>;
      button.addEventListener('click', () => actions[action]());
    }

    // Enter and Space start the main action, unless a button already has the focus.
    window.addEventListener('keydown', (event) => {
      if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
      if (document.activeElement instanceof HTMLButtonElement) return;
      const primary = root.querySelector<HTMLElement>('[data-screen]:not([hidden]) .primary');
      if (!primary) return;
      event.preventDefault();
      primary.click();
    });

    window.matchMedia('(pointer: coarse)').addEventListener('change', () => {
      this.touchControls = usesTouch();
      this.renderHowTo();
    });
    window.addEventListener('pointerdown', (event) => {
      this.touchControls = event.pointerType !== 'mouse';
      this.renderHowTo();
    });
    window.addEventListener('keydown', (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      this.touchControls = false;
      this.renderHowTo();
    });
  }

  /** Last input wins: a tap on a laptop still shows swipe, a key on a tablet shows keys. */
  private touchControls = usesTouch();

  private get messages(): Messages {
    return LANGUAGES[this.language].messages;
  }

  setLanguage(language: Language): void {
    this.language = language;
    document.documentElement.lang = language;
    this.renderTexts();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.renderTexts();
  }

  setBest(best: number): void {
    this.best = best;
    this.renderTexts();
  }

  show(name: ScreenName): void {
    for (const screen of this.root.querySelectorAll<HTMLElement>('[data-screen]')) {
      screen.hidden = screen.dataset.screen !== name;
    }
    const playing = name === null;
    this.part('hud').hidden = !playing;
    this.part('pause').hidden = !playing;
    if (!playing) this.part('sign').hidden = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  showResult(result: Result): void {
    this.result = result;
    this.renderTexts();
    this.show('over');
  }

  setDistance(metres: number): void {
    const text = formatKm(metres, this.language);
    const element = this.value('distance');
    if (element.textContent !== text) element.textContent = text;
  }

  /** The truck counter hops every time it goes up. */
  setPassed(trucks: number): void {
    const element = this.value('trucks');
    const text = String(trucks);
    if (element.textContent === text) return;
    element.textContent = text;
    if (trucks === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.part('trucks').animate(
      [{ transform: 'none' }, { transform: 'translateY(-4px) scale(1.18) rotate(-4deg)' }, { transform: 'none' }],
      { duration: 260, easing: 'ease-out' },
    );
  }

  setHint(visible: boolean): void {
    this.part('hint').hidden = !visible;
  }

  setCountdown(seconds: number | null): void {
    const element = this.part('countdown');
    element.hidden = seconds === null;
    const text = String(seconds ?? '');
    if (element.textContent === text) return;
    // A new element replays the pop animation for each number.
    const number = document.createElement('span');
    number.textContent = text;
    element.replaceChildren(number);
  }

  /** Shows a milestone on a blue road sign. */
  announce(message: Announcement): void {
    const { messages } = this;
    const isKm = message.type === 'km';
    const title = document.createElement('strong');
    title.textContent = `${message.value} ${isKm ? 'km' : messages.truckUnit}`;
    const text = isKm ? messages.kmMilestones[message.value] : messages.truckMilestones[message.value];
    const sign = this.part('sign');
    sign.replaceChildren(title, text);
    sign.hidden = false;
    clearTimeout(this.signTimer);
    this.signTimer = window.setTimeout(() => (sign.hidden = true), 4500);
  }

  hideSign(): void {
    clearTimeout(this.signTimer);
    this.part('sign').hidden = true;
  }

  /** A joke for a message board above the road. */
  gantryText(index: number): string {
    const { signs } = this.messages;
    return signs[index % signs.length];
  }

  /** Shows a short confirmation on the share button itself. */
  confirmShare(result: 'copied' | 'failed'): void {
    const button = this.part('share');
    button.textContent = result === 'copied' ? this.messages.copied : this.messages.shareFailed;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (button.textContent = this.messages.share), 2000);
  }

  /** The result as a short message with emojis, ready for a chat. */
  shareText(): string {
    const { messages, language, result } = this;
    if (!result) return 'AP-7 Simulator';
    return [
      result.isBest ? `🏆 AP-7 Simulator · ${messages.newBest}` : '💥 AP-7 Simulator',
      messages.shareText(formatKm(result.distance, language), result.passed),
      `${emojiBar(result.leftLaneShare)} ${formatPercent(result.leftLaneShare, language)} ${messages.leftLane}`,
      messages.shareChallenge,
    ].join('\n');
  }

  showFatal(): void {
    this.root.innerHTML = '';
    const message = document.createElement('p');
    message.className = 'fatal';
    message.textContent = this.messages.noWebgl;
    this.root.append(message);
  }

  private renderTexts(): void {
    const { messages, language, result } = this;
    for (const element of this.root.querySelectorAll<HTMLElement>('[data-text]')) {
      const text = messages[element.dataset.text as keyof Messages];
      if (typeof text === 'string') element.textContent = text;
    }
    this.renderHowTo();
    for (const button of this.root.querySelectorAll<HTMLElement>('[data-language]')) {
      button.setAttribute('aria-pressed', String(button.dataset.language === language));
    }
    this.part('languages').setAttribute('aria-label', messages.language);
    this.part('share').textContent = messages.share;
    this.part('pause').setAttribute('aria-label', messages.pause);

    const mute = this.part('mute');
    mute.innerHTML = icon(this.muted ? 'muted' : 'sound');
    mute.setAttribute('aria-label', this.muted ? messages.unmute : messages.mute);

    const menuBest = this.part('menu-best');
    menuBest.hidden = this.best === 0;
    menuBest.textContent = `${messages.best} ${formatKm(this.best, language)} km`;

    if (result) {
      const jokes = result.hitCar ? messages.carCrashes : messages.crashes;
      this.part('joke').textContent = jokes[result.joke % jokes.length];
      this.part('new-best').hidden = !result.isBest;
      this.value('result').textContent = formatKm(result.distance, language);
      this.value('best').textContent = `${formatKm(result.best, language)} km`;
      this.value('passed').textContent = String(result.passed);
      this.part('lane-bar').style.setProperty('--share', String(result.leftLaneShare));
      this.value('left-lane').textContent = formatPercent(result.leftLaneShare, language);
    }
  }

  private renderHowTo(): void {
    const { messages } = this;
    const touch = this.touchControls;
    for (const element of this.root.querySelectorAll<HTMLElement>('[data-how-to]')) {
      element.textContent = touch ? messages.howToTouch : messages.howToKeys;
    }
    this.part('lanes').classList.toggle('touch', touch);
    for (const key of this.root.querySelectorAll<HTMLElement>('[data-key]')) {
      const isLeft = key.dataset.key === 'left';
      key.innerHTML = `<svg viewBox="0 0 24 24"><path d="${isLeft ? 'M14.5 5.500L8 12l6.500 6.500' : 'M9.500 5.500L16 12l-6.500 6.500'}"/></svg>`;
    }
  }

  private part(name: string): HTMLElement {
    return this.find(`[data-part="${name}"]`);
  }

  private value(name: string): HTMLElement {
    return this.find(`[data-value="${name}"]`);
  }

  private find(selector: string): HTMLElement {
    const element = this.root.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`Missing UI element ${selector}`);
    return element;
  }
}
