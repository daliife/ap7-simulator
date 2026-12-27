import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PALETTE = {
  sky: 0xa9def5,
  haze: 0xe3f2dc,
  sea: 0x3fb0d8,
  sand: 0xf3dfa6,
  ground: 0xbccf73,
  asphalt: 0x5c6175,
  shoulder: 0x6c7186,
  paint: 0xfffaf0,
  concrete: 0xe6ddcc,
  steel: 0xc3ccd6,
  dark: 0x2b2f3d,
  glass: 0x35506b,
  signBlue: 0x0b57a4,
  tail: 0xf0412e,
  indicator: 0xff8a00,
  car: 0xff4a36,
  pine: 0x6dbb5a,
  pineDark: 0x4a9a55,
  trunk: 0x96694a,
  farHill: 0x86c5c4,
  nearHill: 0x8fbd7c,
};

/** One material for everything with per-vertex colours keeps the number of draw calls low. */
export const paintedMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });

/** Flat facets by default; `smooth` keeps the soft edges of a rounded shape. */
export const paint = (geometry: THREE.BufferGeometry, color: number, smooth = false): THREE.BufferGeometry => {
  const result = geometry.index ? geometry.toNonIndexed() : geometry;
  const c = new THREE.Color(color);
  const count = result.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
  result.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (!smooth) result.computeVertexNormals();
  return result;
};

/** A coloured box given by its size and the position of its centre. */
export const box = (
  [w, h, l]: [number, number, number],
  [x, y, z]: [number, number, number],
  color: number,
): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, l).translate(x, y, z), color);

/** Like `box`, with the soft edges of a toy. */
export const softBox = (
  [w, h, l]: [number, number, number],
  [x, y, z]: [number, number, number],
  color: number,
  radius = 0.2,
): THREE.BufferGeometry =>
  paint(new RoundedBoxGeometry(w, h, l, 2, radius).translate(x, y, z), color, true);

export const wheel = (radius: number, width: number, x: number, z: number): THREE.BufferGeometry =>
  paint(
    new THREE.CylinderGeometry(radius, radius, width, 14).rotateZ(Math.PI / 2).translate(x, radius, z),
    PALETTE.dark,
  );

export const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
};

export const canvasTexture = (
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) draw(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

/** Draws text at the largest size that fits, breaking it over at most `maxLines` lines. */
export const fitText = (
  context: CanvasRenderingContext2D,
  text: string,
  [x, y, width, height]: [number, number, number, number],
  maxLines = 1,
): void => {
  const words = text.split(' ');
  let best = { size: 0, lines: [text] };
  for (let count = 1; count <= Math.min(maxLines, words.length); count++) {
    const lines = splitEvenly(words, count);
    context.font = '900 100px Overpass, sans-serif';
    const widest = Math.max(...lines.map((line) => context.measureText(line).width));
    const size = Math.min((width / widest) * 100, height / (count * 1.1));
    if (size > best.size) best = { size, lines };
  }
  context.font = `900 ${best.size}px Overpass, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const lineHeight = best.size * 1.1;
  best.lines.forEach((line, i) => {
    const offset = (i - (best.lines.length - 1) / 2) * lineHeight;
    context.fillText(line, x + width / 2, y + height / 2 + offset + best.size * 0.05);
  });
};

const splitEvenly = (words: string[], count: number): string[] => {
  const target = words.join(' ').length / count;
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && lines.length < count - 1 && next.length > target + word.length / 2) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  return [...lines, line];
};
