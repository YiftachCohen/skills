// Geometry helpers: seeded randomness, path building, flattening, transforms.
// Paths use absolute M, L, C, Q, Z only, so the parser below can flatten them.

export const f = (n) => String(Math.round(n * 100) / 100);

export function hash(str) {
  let h = 2166136261 >>> 0;
  for (const ch of String(str)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];

const K = 0.5523;
export function ellipse(cx, cy, rx, ry) {
  return `M ${f(cx - rx)} ${f(cy)} C ${f(cx - rx)} ${f(cy - ry * K)} ${f(cx - rx * K)} ${f(cy - ry)} ${f(cx)} ${f(cy - ry)} ` +
    `C ${f(cx + rx * K)} ${f(cy - ry)} ${f(cx + rx)} ${f(cy - ry * K)} ${f(cx + rx)} ${f(cy)} ` +
    `C ${f(cx + rx)} ${f(cy + ry * K)} ${f(cx + rx * K)} ${f(cy + ry)} ${f(cx)} ${f(cy + ry)} ` +
    `C ${f(cx - rx * K)} ${f(cy + ry)} ${f(cx - rx)} ${f(cy + ry * K)} ${f(cx - rx)} ${f(cy)} Z`;
}

export function rrect(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  const k = r * (1 - K);
  return `M ${f(x + r)} ${f(y)} L ${f(x + w - r)} ${f(y)} C ${f(x + w - k)} ${f(y)} ${f(x + w)} ${f(y + k)} ${f(x + w)} ${f(y + r)} ` +
    `L ${f(x + w)} ${f(y + h - r)} C ${f(x + w)} ${f(y + h - k)} ${f(x + w - k)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)} ` +
    `L ${f(x + r)} ${f(y + h)} C ${f(x + k)} ${f(y + h)} ${f(x)} ${f(y + h - k)} ${f(x)} ${f(y + h - r)} ` +
    `L ${f(x)} ${f(y + r)} C ${f(x)} ${f(y + k)} ${f(x + k)} ${f(y)} ${f(x + r)} ${f(y)} Z`;
}

// Flatten a path string into subpaths of [x, y] points.
export function flatten(d, steps = 10) {
  const tok = d.match(/[MLCQZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) || [];
  const subs = [];
  let cur = null, i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0;
  const num = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    if (/[MLCQZ]/i.test(tok[i])) cmd = tok[i++].toUpperCase();
    if (cmd === 'M') {
      x = num(); y = num(); sx = x; sy = y;
      cur = { pts: [[x, y]], closed: false }; subs.push(cur); cmd = 'L';
    } else if (cmd === 'L') {
      x = num(); y = num(); cur.pts.push([x, y]);
    } else if (cmd === 'C') {
      const x1 = num(), y1 = num(), x2 = num(), y2 = num(), x3 = num(), y3 = num();
      for (let s = 1; s <= steps; s++) {
        const t = s / steps, u = 1 - t;
        cur.pts.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
          u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
      }
      x = x3; y = y3;
    } else if (cmd === 'Q') {
      const x1 = num(), y1 = num(), x2 = num(), y2 = num();
      for (let s = 1; s <= steps; s++) {
        const t = s / steps, u = 1 - t;
        cur.pts.push([u * u * x + 2 * u * t * x1 + t * t * x2, u * u * y + 2 * u * t * y1 + t * t * y2]);
      }
      x = x2; y = y2;
    } else if (cmd === 'Z') {
      cur.closed = true; x = sx; y = sy;
    } else {
      i++;
    }
  }
  return subs;
}

// 2D affine as [a, b, c, d, e, f] (SVG matrix order).
export function mat(tx, ty, deg = 0, s = 1) {
  const a = (deg * Math.PI) / 180;
  return [Math.cos(a) * s, Math.sin(a) * s, -Math.sin(a) * s, Math.cos(a) * s, tx, ty];
}
export const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

export function pointInPolys(x, y, polys, evenodd) {
  let wind = 0, cross = 0;
  for (const pts of polys) {
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y)) {
        const xc = ((xj - xi) * (y - yi)) / (yj - yi) + xi;
        if (x < xc) { cross++; wind += yj > yi ? 1 : -1; }
      }
    }
  }
  return evenodd ? cross % 2 === 1 : wind !== 0;
}

export function distToPolyline(x, y, pts) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const toHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));
