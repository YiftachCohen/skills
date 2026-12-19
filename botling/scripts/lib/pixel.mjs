// Pixel: a true 32 x 32 grid with a small fixed palette. The body is sampled from
// the model's parts; the face, glasses and keys are placed by hand, pixel by pixel.
import { f, hash, flatten, apply, pointInPolys, distToPolyline, mix } from './geom.mjs';
import { SKINS, HAIRCOL } from './model.mjs';

function identity(m) {
  const [skin, skinShade] = SKINS[m.spec.skin];
  const hair = HAIRCOL[m.spec.hairCol];
  return { skin, skinShade, hair };
}

// the 'pixel' salt is part of every icon's palette pick; changing it changes existing icons
const palIndex = (m, n) => (hash('pixel|' + m.spec.name.toLowerCase()) + m.spec.palSeed - 1) % n;

const SVG = (body, defs = '', extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="512" height="512"${extra}><defs>${defs}</defs>${body}</svg>`;

function tilePolys(m, L) {
  return flatten(L.d, 12).map((sp) => ({ pts: L.space === 'head' ? sp.pts.map((p) => apply(m.head, p)) : sp.pts, closed: sp.closed }));
}

const PIXEL = [
  { bg: '#141821', bg2: '#1B2130', cloth: '#3E5C76', cloth2: '#C9D1D9', accent: '#E07A3F' },
  { bg: '#1A1416', bg2: '#23191D', cloth: '#5A3E52', cloth2: '#D8CFC4', accent: '#4FB3A2' },
  { bg: '#121A16', bg2: '#17231C', cloth: '#3F5E46', cloth2: '#D6D0BE', accent: '#E3B341' },
  { bg: '#17161C', bg2: '#1F1E27', cloth: '#2E2E38', cloth2: '#C8C3BA', accent: '#D9534F' },
];
export const GRID = 32;

export function pixelGrid(m) {
  const P = PIXEL[palIndex(m, PIXEL.length)];
  const I = identity(m);
  const C = {
    bg: P.bg, skin: I.skin, skinShade: I.skinShade, neck: I.skin, stubble: mix(I.skin, I.hair, 0.4),
    hair: I.hair, hairHi: mix(I.hair, '#FFFFFF', 0.22),
    cloth: P.cloth, clothShade: mix(P.cloth, '#000000', 0.35), cloth2: P.cloth2,
    eye: '#101014', brow: mix(I.hair, '#000000', 0.35), mouth: mix(I.skinShade, '#2A1410', 0.45), nose: I.skinShade,
    metal: m.glasses ? '#3A3D48' : '#D7DCE2', lensPx: mix(I.skin, '#D8E6F5', 0.55), key: '#E3C064', knit: mix(P.cloth, '#8A857C', 0.4), knitShade: mix(P.cloth, '#000000', 0.15), lens: null, accent: P.accent, accentShade: mix(P.accent, '#000000', 0.3), cord: mix(P.accent, P.cloth, 0.45), dark: '#22232A', pencil: '#E3B341',
  };
  const W = { metal: 3, accent: 2, cord: 3, dark: 2, pencil: 3, hairHi: 0.6 };
  const handDrawn = new Set(['eye', 'brow', 'mouth', 'nose']);
  const layers = m.layers.filter((L) => L.mat !== 'lens' && !L.glasses && !L.key && !handDrawn.has(L.part)).map((L) => ({ L, polys: tilePolys(m, L) }));
  const cell = 200 / GRID;
  const grid = [];
  for (let gy = 0; gy < GRID; gy++) {
    const row = [];
    for (let gx = 0; gx < GRID; gx++) {
      const votes = {};
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
        const x = (gx + (sx + 0.5) / 4) * cell, y = (gy + (sy + 0.5) / 4) * cell;
        let hit = 'bg';
        for (let i = layers.length - 1; i >= 0; i--) {
          const { L, polys } = layers[i];
          const inside = L.stroke
            ? polys.some((sp) => distToPolyline(x, y, L.closed ? [...sp.pts, sp.pts[0]] : sp.pts) <= L.stroke / 2 + 0.6)
            : pointInPolys(x, y, polys.map((sp) => sp.pts), false);
          if (inside) { hit = L.mat; break; }
        }
        votes[hit] = (votes[hit] || 0) + (W[hit] ?? 1);
      }
      row.push(Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0]);
    }
    grid.push(row);
  }
  // the face is placed by hand, pixel by pixel, so sampling never smears it
  const set = (x, y, k) => { if (y >= 0 && y < GRID && x >= 0 && x < GRID) grid[y][x] = k; };
  const eyes = m.eyes.map(([ex, ey]) => [Math.floor(ex / cell), Math.round(ey / cell)]);
  if (eyes[1][0] - eyes[0][0] < 4) eyes[1][0] = eyes[0][0] + 4;
  const brow = m.spec.brow;
  eyes.forEach(([cx, cy], i) => {
    const outer = i === 0 ? -1 : 1;
    const by = cy - (m.glasses ? 4 : 3);
    const lift = brow === 'wry' && (m.spec.pose.wry === -1 ? i === 0 : i === 1) ? 1 : 0;
    set(cx, by - lift, 'brow'); set(cx + outer, by - lift, 'brow');
    if (brow !== 'soft') set(cx - outer, by - lift, 'brow');
  });
  if (m.glasses) {
    // half-rim frames: a top bar and two short sides, so they read as glasses and not a visor
    eyes.forEach(([cx, cy]) => {
      for (let x = cx - 1; x <= cx + 1; x++) set(x, cy - 2, 'metal');
      for (const x of [cx - 1, cx + 1]) { set(x, cy - 1, 'lensPx'); set(x, cy, 'lensPx'); }
      if (m.glasses === 'round') { set(cx - 1, cy - 2, 'lensPx'); set(cx + 1, cy - 2, 'lensPx'); set(cx, cy - 2, 'metal'); }
    });
    for (let x = eyes[0][0] + 2; x <= eyes[1][0] - 2; x++) set(x, eyes[0][1] - 2, 'metal');
  }
  eyes.forEach(([cx, cy]) => { set(cx, cy - 1, 'eye'); set(cx, cy, 'eye'); });
  if (m.spec.details.includes('key-cord')) {
    const line = (x0, y0, x1, y1) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= n; i++) set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 'cord');
    };
    const k = (v) => Math.floor(v / cell);
    line(k(86), k(150), k(99), k(174)); line(k(114), k(150), k(101), k(174));
    const kx = k(100), ky = k(178);
    [[-1, 0], [0, -1], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dy]) => set(kx + dx, ky + dy, 'key'));
    set(kx, ky, 'cloth'); set(kx, ky + 2, 'key'); set(kx, ky + 3, 'key'); set(kx + 1, ky + 3, 'key');
  }
  const [mxp, myp] = [Math.floor(m.pts.mouth[0] / cell), Math.round(m.pts.mouth[1] / cell)];
  set(mxp - 1, myp, 'mouth'); set(mxp, myp, 'mouth'); set(mxp + 1, myp, 'mouth');
  set(Math.floor(m.pts.nose[0] / cell), Math.floor(m.pts.nose[1] / cell), 'skinShade');
  // one-pixel rim of shade on the side away from the light
  const out = grid.map((row) => row.map((k) => C[k] || P.bg));
  const s = m.shade;
  for (let gy = 0; gy < GRID; gy++) for (let gx = 0; gx < GRID; gx++) {
    const k = grid[gy][gx];
    const nb = grid[gy][gx + s];
    if ((k === 'skin' || k === 'hair' || k === 'cloth') && (nb === 'bg' || nb === undefined)) {
      out[gy][gx] = k === 'skin' ? C.skinShade : mix(C[k], '#000000', 0.3);
    }
  }
  // background: two flat tones split by a hard diagonal, and a dark keyline round the figure
  const fig = (x, y) => grid[y] && grid[y][x] && grid[y][x] !== 'bg';
  for (let gy = 0; gy < GRID; gy++) for (let gx = 0; gx < GRID; gx++) {
    if (grid[gy][gx] !== 'bg') continue;
    const near = fig(gx - 1, gy) || fig(gx + 1, gy) || fig(gx, gy - 1) || fig(gx, gy + 1);
    out[gy][gx] = near ? mix(P.bg, '#000000', 0.55) : (s === 1 ? gx + gy < 30 : (GRID - 1 - gx) + gy < 30) ? P.bg2 : P.bg;
  }
  return out;
}

export function renderSVG(m) {
  const g = pixelGrid(m);
  const cell = 200 / GRID;
  let body = '';
  for (let y = 0; y < GRID; y++) {
    let x = 0;
    while (x < GRID) {
      let e = x;
      while (e + 1 < GRID && g[y][e + 1] === g[y][x]) e++;
      body += `<rect x="${f(x * cell)}" y="${f(y * cell)}" width="${f((e - x + 1) * cell)}" height="${f(cell)}" fill="${g[y][x]}"/>`;
      x = e + 1;
    }
  }
  return SVG(body, '', ' shape-rendering="crispEdges"');
}
