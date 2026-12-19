// PNG output with no dependencies: a small PNG encoder, nearest-neighbour grid
// scaling, and a contact-sheet composer with a built-in 5 x 7 bitmap font.
import zlib from 'node:zlib';
import { hex } from './geom.mjs';

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (buf) => {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

export function encodePNG(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// Pixel grid -> PNG, nearest neighbour, so the grid stays exact.
export function gridPNG(grid, size) {
  const n = grid.length, k = size / n, rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [r, g, b] = hex(grid[Math.floor(y / k)][Math.floor(x / k)]);
    const i = (y * size + x) * 4;
    rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = 255;
  }
  return encodePNG(size, size, rgba);
}

// ---------------------------------------------------------------- contact sheet
const FONT = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110', D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '01110 00100 00100 00100 00100 00100 01110', J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 10101 01010', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00010 00100 01000 11111', 3: '11110 00001 00001 01110 00001 00001 11110',
  4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100',
  ' ': '00000 00000 00000 00000 00000 00000 00000', '.': '00000 00000 00000 00000 00000 01100 01100',
  ',': '00000 00000 00000 00000 01100 00100 01000', ':': '00000 01100 01100 00000 01100 01100 00000',
  "'": '00100 00100 01000 00000 00000 00000 00000', '-': '00000 00000 00000 11111 00000 00000 00000',
  '+': '00000 00100 00100 11111 00100 00100 00000', '&': '01100 10010 10100 01000 10101 10010 01101',
  '/': '00001 00010 00010 00100 01000 01000 10000', '(': '00010 00100 01000 01000 01000 00100 00010',
  ')': '01000 00100 00010 00010 00010 00100 01000', '?': '01110 10001 00001 00010 00100 00000 00100',
};

class Canvas {
  constructor(w, h, bg) {
    this.w = w; this.h = h; this.px = Buffer.alloc(w * h * 4);
    this.rect(0, 0, w, h, bg);
  }
  rect(x, y, w, h, col) {
    const [r, g, b] = hex(col);
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) {
      const o = (j * this.w + i) * 4;
      this.px[o] = r; this.px[o + 1] = g; this.px[o + 2] = b; this.px[o + 3] = 255;
    }
  }
  grid(grid, x, y, size) {
    const k = size / grid.length;
    grid.forEach((row, gy) => row.forEach((c, gx) => this.rect(x + Math.round(gx * k), y + Math.round(gy * k), Math.round((gx + 1) * k) - Math.round(gx * k), Math.round((gy + 1) * k) - Math.round(gy * k), c)));
  }
  text(s, x, y, col, scale = 2) {
    for (const ch of String(s).toUpperCase()) {
      const g = (FONT[ch] || FONT['?']).split(' ');
      g.forEach((row, j) => [...row].forEach((bit, i) => { if (bit === '1') this.rect(x + i * scale, y + j * scale, scale, scale, col); }));
      x += 6 * scale;
    }
  }
  png() { return encodePNG(this.w, this.h, this.px); }
}

function wrap(s, n) {
  const lines = [];
  let line = '';
  for (const w of String(s).split(/\s+/).filter(Boolean)) {
    if (line && (line + ' ' + w).length > n) { lines.push(line); line = w; } else line = line ? line + ' ' + w : w;
  }
  if (line) lines.push(line);
  return lines;
}

// rows: [{ title, lines: [..], cells: [{ grid, caption }] }], headers: column titles
export function sheetPNG(rows, headers = []) {
  const PAD = 28, LABEL = 280, ICON = 256, GAP = 24, SMALL = 64, TINY = 32;
  const cols = Math.max(...rows.map((r) => r.cells.length));
  const cellH = ICON + 12 + SMALL + 16 + 18;
  const head = headers.length ? 34 : 0;
  const W = PAD * 2 + LABEL + cols * (ICON + GAP) - GAP;
  const H = PAD * 2 + head + rows.length * (cellH + GAP) - GAP;
  const c = new Canvas(W, H, '#16171A');
  headers.forEach((t, i) => c.text(t, PAD + LABEL + i * (ICON + GAP), PAD, '#F1EEE8'));
  rows.forEach((r, ri) => {
    const y0 = PAD + head + ri * (cellH + GAP);
    c.text(r.title, PAD, y0 + 8, '#F1EEE8', 2);
    let ly = y0 + 36;
    for (const l of r.lines || []) for (const w of wrap(l, 21)) { c.text(w, PAD, ly, '#9E9A91', 2); ly += 20; }
    r.cells.forEach((cell, ci) => {
      const x0 = PAD + LABEL + ci * (ICON + GAP);
      c.grid(cell.grid, x0, y0, ICON);
      const sy = y0 + ICON + 12;
      c.grid(cell.grid, x0, sy, SMALL);
      c.grid(cell.grid, x0 + SMALL + 8, sy + SMALL - TINY, TINY);
      const lx = x0 + SMALL + 8 + TINY + 16;
      c.rect(lx, sy, SMALL + TINY + 24, SMALL, '#F4F2EE');
      c.grid(cell.grid, lx + 8, sy, SMALL);
      c.grid(cell.grid, lx + 8 + SMALL + 8, sy + SMALL - TINY, TINY);
      if (cell.caption) c.text(cell.caption, x0, sy + SMALL + 10, '#8D897F', 1);
    });
  });
  return c.png();
}
