import { fitText } from './shapes';

type Draw = (context: CanvasRenderingContext2D) => void;

export interface Brand {
  name: string;
  trailer: number;
  cab: number;
  ink: string;
  /** Draws the logo in a 100 x 100 square, inside a light round badge. */
  logo: Draw;
}

const DARK = '#23303c';

const disc = (c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
};

const oval = (c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
};

const block = (
  c: CanvasRenderingContext2D,
  [x, y, w, h]: [number, number, number, number],
  color: string,
  radius = 0,
) => {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, radius);
  c.fill();
};

const line = (c: CanvasRenderingContext2D, points: [number, number][], width: number, color: string) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
  c.stroke();
};

const snail: Draw = (c) => {
  // Speed lines, for a snail
  for (const [y, x] of [[38, 12], [50, 7], [62, 12]]) line(c, [[x, y], [x + 11, y]], 4, '#e2572b');
  block(c, [24, 66, 58, 12], '#e8b04b', 6);
  line(c, [[76, 70], [80, 44]], 11, '#e8b04b');
  line(c, [[78, 42], [73, 28]], 3.5, '#e8b04b');
  line(c, [[82, 42], [88, 29]], 3.5, '#e8b04b');
  disc(c, 73, 27, 4, DARK);
  disc(c, 88, 28, 4, DARK);
  disc(c, 47, 48, 24, '#b5532f');
  c.strokeStyle = '#ffe2b8';
  c.lineWidth = 5;
  c.beginPath();
  for (let a = 0; a < Math.PI * 4.4; a += 0.2) {
    const r = 2 + a * 1.25;
    c.lineTo(47 + Math.cos(a) * r, 48 + Math.sin(a) * r);
  }
  c.stroke();
};

const turtle: Draw = (c) => {
  // The rocket has not helped so far
  c.fillStyle = '#ff9d2e';
  c.beginPath();
  c.moveTo(22, 44);
  c.lineTo(3, 52);
  c.lineTo(13, 55);
  c.lineTo(5, 64);
  c.lineTo(22, 62);
  c.fill();
  block(c, [18, 44, 16, 18], '#d8392c', 3);
  oval(c, 84, 56, 11, 9, '#7dbb5e');
  disc(c, 87, 53, 2.8, DARK);
  line(c, [[84, 60], [91, 59]], 2.2, DARK);
  block(c, [33, 64, 13, 16], '#7dbb5e', 5);
  block(c, [61, 64, 13, 16], '#7dbb5e', 5);
  c.fillStyle = '#2f7a4d';
  c.beginPath();
  c.arc(53, 66, 27, Math.PI, 0);
  c.fill();
  for (const [x, y] of [[41, 57], [53, 49], [65, 57]]) disc(c, x, y, 5, '#a5d07f');
};

const sleepingMoon: Draw = (c) => {
  disc(c, 44, 56, 30, '#f2bd3a');
  disc(c, 58, 46, 25, '#fff9ea');
  line(c, [[21, 57], [26, 61], [31, 58]], 3, DARK);
  c.fillStyle = '#3f5ba9';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const [size, x, y] of [[22, 55, 56], [29, 68, 39], [37, 82, 20]]) {
    c.font = `900 ${size}px Overpass, sans-serif`;
    c.fillText('Z', x - 3, y + 6);
  }
};

const cork: Draw = (c) => {
  c.fillStyle = '#d6a267';
  c.beginPath();
  c.moveTo(27, 24);
  c.lineTo(73, 24);
  c.lineTo(67, 82);
  c.lineTo(33, 82);
  c.fill();
  oval(c, 50, 24, 23, 8, '#ecc48f');
  for (const [x, y] of [[38, 68], [61, 71], [58, 39], [35, 42]]) oval(c, x, y, 3.4, 2, '#a8743f');
  disc(c, 42, 50, 3.6, DARK);
  disc(c, 58, 50, 3.6, DARK);
  line(c, [[42, 63], [50, 59], [58, 63]], 3.5, DARK);
};

const speedLimit: Draw = (c) => {
  disc(c, 50, 50, 41, '#d8392c');
  disc(c, 50, 50, 31, '#ffffff');
  c.fillStyle = DARK;
  fitText(c, '90', [25, 26, 50, 48]);
};

const longClock: Draw = (c) => {
  disc(c, 50, 54, 35, '#3a7ca5');
  disc(c, 50, 54, 27, '#ffffff');
  block(c, [44, 8, 12, 10], '#3a7ca5', 3);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    disc(c, 50 + Math.cos(a) * 22, 54 + Math.sin(a) * 22, 1.8, DARK);
  }
  line(c, [[50, 54], [50, 37]], 4.5, DARK);
  line(c, [[50, 54], [63, 61]], 4.5, '#d8392c');
};

const weight: Draw = (c) => {
  c.strokeStyle = DARK;
  c.lineWidth = 8;
  c.beginPath();
  c.arc(50, 28, 12, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = DARK;
  c.beginPath();
  c.moveTo(31, 36);
  c.lineTo(69, 36);
  c.lineTo(84, 82);
  c.lineTo(16, 82);
  c.fill();
  c.fillStyle = '#ffd23c';
  fitText(c, '40 T', [28, 46, 44, 30]);
};

const tomorrow: Draw = (c) => {
  block(c, [19, 22, 62, 60], '#ffffff', 7);
  block(c, [19, 22, 62, 19], '#d8392c', 7);
  block(c, [32, 13, 6, 16], DARK, 3);
  block(c, [62, 13, 6, 16], DARK, 3);
  c.fillStyle = DARK;
  fitText(c, '+1', [28, 43, 44, 36]);
};

/** Invented hauliers with honest names. All of them are in the middle of overtaking another. */
export const BRANDS: Brand[] = [
  // "Snail express"
  { name: 'CARGOL EXPRÉS', trailer: 0xfffaf0, cab: 0xff7038, ink: '#b5532f', logo: snail },
  // "Turbo turtle"
  { name: 'TORTUGA TURBO', trailer: 0x35a873, cab: 0x237a54, ink: '#ffffff', logo: turtle },
  // "Trans-siesta"
  { name: 'TRANS MIGDIADA', trailer: 0x4468cc, cab: 0xf2bd3a, ink: '#ffffff', logo: sleepingMoon },
  // "Tap" is both a cork and a traffic jam
  { name: 'TAP I FILLS', trailer: 0xf6cf8e, cab: 0x9a5c34, ink: '#6b3f22', logo: cork },
  // "Exactly 90"
  { name: '90 JUSTOS', trailer: 0xcbd5e0, cab: 0x4a5560, ink: '#23303c', logo: speedLimit },
  // "Just a little moment"
  { name: 'UN MOMENTET', trailer: 0x1f9ca6, cab: 0xf4f1ea, ink: '#ffffff', logo: longClock },
  // "Plom" is both lead and a bore
  { name: 'PLOM LOGÍSTICA', trailer: 0x7d62cc, cab: 0x553f9c, ink: '#ffffff', logo: weight },
  // "It arrives tomorrow"
  { name: 'DEMÀ ARRIBA', trailer: 0xffb3a0, cab: 0x2f7fd6, ink: '#8a2f22', logo: tomorrow },
];

/** Each brand gets one row of the shared texture: rear doors, logo, and the name for the roof. */
export const ATLAS = { row: 192, width: 1536, rear: 192, logo: 192 };

const drawLogo = (c: CanvasRenderingContext2D, logo: Draw, x: number, y: number, size: number) => {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  disc(c, 50, 50, 50, '#fff9ea');
  // The logo keeps a little distance from the edge of its badge.
  c.translate(9, 9);
  c.scale(0.82, 0.82);
  logo(c);
  c.restore();
};

export const drawBrands: Draw = (c) => {
  BRANDS.forEach(({ name, ink, logo }, i) => {
    const y = i * ATLAS.row;
    drawLogo(c, logo, 38, y + 4, 116);
    c.fillStyle = ink;
    fitText(c, name, [6, y + 124, ATLAS.rear - 12, 64], 2);
    drawLogo(c, logo, ATLAS.rear + 6, y + 6, ATLAS.logo - 12);
    c.fillStyle = ink;
    const start = ATLAS.rear + ATLAS.logo + 16;
    fitText(c, name, [start, y + 34, ATLAS.width - start - 16, 138]);
  });
};
