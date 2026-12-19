// The botling as abstract parts: who they are (identity, from the name), how they
// sit (pose seed), what they carry (accessory seed). pixel.mjs turns these parts into the grid.
import { hash, rng, pick, ellipse, rrect, mat, apply, f } from './geom.mjs';

export const ARCHETYPES = {
  exec: {
    about: 'runs things: executive assistant, CEO, director, strategy',
    keywords: ['chief', 'ceo', 'founder', 'executive', 'director', 'strategy', 'operations lead', 'coo', 'priorit', 'roadmap', 'board'],
    clothing: ['knit', 'turtleneck', 'jacket', 'shirt'],
    details: [['glasses-thin', 'pen-ear'], ['glasses-thin'], ['pen-ear', 'pendant']],
    brow: 'level',
  },
  ops: {
    about: 'keeps machines and access safe: infra, security, sysadmin, SRE',
    keywords: ['infra', 'security', 'machine', 'server', 'devops', 'sre', 'install', 'network', 'reliab', 'sysadmin', 'admin', 'backup', 'uptime', 'on-call', 'access', 'firewall'],
    clothing: ['zip', 'tee', 'knit'],
    details: [['key-cord', 'earpiece'], ['key-cord'], ['earpiece', 'glasses-thin']],
    brow: 'firm',
  },
  lead: {
    about: 'leads a creative team: producer, studio head, creative director',
    keywords: ['game', 'studio', 'producer', 'music', 'video', 'film', 'creative', 'art direct', 'brand', 'animation', 'audio', 'podcast', 'media'],
    clothing: ['jacket', 'tee', 'hoodie'],
    details: [['headphones-neck'], ['headphones-neck', 'beanie'], ['beanie', 'pendant']],
    brow: 'wry',
  },
  engineer: {
    about: 'writes and reviews code: engineer, tech lead, build and release',
    keywords: ['code', 'engineer', 'develop', 'ios', 'swift', 'build', 'pull request', ' pr', 'review', 'tech lead', 'program', 'frontend', 'backend', 'release', 'ci', 'bug'],
    clothing: ['hoodie', 'tee', 'zip'],
    details: [['glasses-round'], ['glasses-thin', 'earpiece'], ['pencil-ear']],
    brow: 'level',
  },
  research: {
    about: 'finds things out: researcher, analyst, data, experiments',
    keywords: ['research', 'analy', 'data', 'science', 'experiment', 'study', 'paper', 'insight', 'metric', 'survey'],
    clothing: ['shirt', 'knit'],
    details: [['glasses-round', 'pencil-ear'], ['glasses-round'], ['pencil-ear', 'scarf']],
    brow: 'soft',
  },
  writer: {
    about: 'talks to people: writer, comms, marketing, support, community',
    keywords: ['writ', 'content', 'marketing', 'comms', 'social', 'support', 'community', 'editor', 'copy', 'newsletter', 'customer', 'email'],
    clothing: ['knit', 'shirt', 'turtleneck'],
    details: [['scarf'], ['scarf', 'glasses-round'], ['pen-ear']],
    brow: 'soft',
  },
  keeper: {
    about: 'cleans up and maintains: janitor, archivist, cleanup, migrations',
    keywords: ['clean', 'tidy', 'prune', 'reaper', 'archive', 'maint', 'janitor', 'migrat', 'housekeep', 'dead code', 'stale'],
    clothing: ['zip', 'tee'],
    details: [['beanie', 'key-cord'], ['key-cord'], ['beanie']],
    brow: 'firm',
  },
  generalist: {
    about: 'anything else',
    keywords: [],
    clothing: ['tee', 'knit', 'shirt', 'zip'],
    details: [['pendant'], ['glasses-thin'], ['earpiece']],
    brow: 'level',
  },
};

export const DETAILS = ['glasses-thin', 'glasses-round', 'pen-ear', 'pencil-ear', 'earpiece', 'key-cord', 'headphones-neck', 'beanie', 'pendant', 'scarf'];
export const CLOTHING = ['tee', 'knit', 'turtleneck', 'shirt', 'jacket', 'hoodie', 'zip'];
export const HAIR = ['crop', 'sidepart', 'swept', 'buzz', 'curly', 'bun', 'long'];

export function inferArchetype(text) {
  const t = ' ' + String(text || '').toLowerCase() + ' ';
  let best = 'generalist', score = 0;
  for (const [key, a] of Object.entries(ARCHETYPES)) {
    const s = a.keywords.reduce((n, k) => n + (t.includes(k) ? 1 : 0), 0);
    if (s > score) { best = key; score = s; }
  }
  return best;
}

// skin tones (base, shade) and natural hair colours, picked from the name
export const SKINS = [
  ['#F0D2BC', '#D9AE93'], ['#E3B38E', '#C68F6A'], ['#C78B62', '#A86E48'], ['#9C6644', '#7E4D31'], ['#6E4632', '#563322'],
];
export const HAIRCOL = ['#1D1918', '#3A2A20', '#5A3A24', '#86593A', '#A39787', '#2A2B33'];

export function resolve(opts) {
  const name = opts.name || 'Bot';
  const archetype = opts.archetype && ARCHETYPES[opts.archetype] ? opts.archetype : inferArchetype(`${name} ${opts.role || ''}`);
  const A = ARCHETYPES[archetype];
  const seed = Number(opts.seed || 1);
  const poseSeed = Number(opts.pose || seed);
  const accSeed = Number(opts.accessory || seed);
  const palSeed = Number(opts.palette || seed);
  const id = rng(hash('id|' + name.toLowerCase()));
  id(); id();
  let hair = opts.hair || pick(id, HAIR);
  const skin = Math.floor(id() * SKINS.length);
  const hairCol = Math.floor(id() * HAIRCOL.length);
  const clothing = opts.clothing || pick(id, A.clothing);
  const facial = ['crop', 'buzz', 'swept', 'curly'].includes(hair) && id() < 0.4 ? pick(id, ['stubble', 'beard']) : 'none';
  const details = opts.details ? String(opts.details).split(',').map((s) => s.trim()).filter((d) => DETAILS.includes(d)).slice(0, 2)
    : A.details[(accSeed - 1) % A.details.length];
  if (details.includes('beanie') && (hair === 'bun' || hair === 'swept')) hair = 'crop';
  const p = rng(hash(`pose|${name.toLowerCase()}|${poseSeed}`));
  p();
  // each new pose seed flips the tilt, so a pose variation always reads as one
  const side = (hash(name.toLowerCase()) + poseSeed) % 2 ? 1 : -1;
  const pose = {
    tilt: side * (4 + p() * 5),
    gaze: (p() - 0.5) * 3.2,
    dx: -side * (2 + p() * 3),
    light: p() < 0.7 ? side : -side, // -1: light from the left, so shade falls on the right
    wry: p() < 0.5 ? -1 : 1,
    mouth: (p() - 0.5) * 2,
  };
  return { name, role: opts.role || '', archetype, details, clothing, hair, facial, skin, hairCol, brow: opts.brow || A.brow, pose, seed, poseSeed, accSeed, palSeed };
}

const FACE = 'M -38 -6 C -38 -38 -20 -50 0 -50 C 20 -50 38 -38 38 -6 C 38 18 30 34 16 42 C 8 46 -8 46 -16 42 C -30 34 -38 18 -38 -6 Z';

// mirror x in a path string built from absolute coordinates
function mx(d, s) {
  if (s === 1) return d;
  let i = 0;
  return d.replace(/-?\d*\.?\d+/g, (n) => (i++ % 2 === 0 ? f(-parseFloat(n)) : n));
}

function hairParts(style, r) {
  const back = [], front = [], hi = [];
  if (style === 'crop') {
    front.push('M -41 -2 C -44 -40 -24 -60 2 -59 C 28 -58 45 -40 41 -2 L 37 -4 C 36 -22 30 -32 18 -34 C 6 -37 -10 -36 -22 -32 C -32 -28 -36 -18 -37 -4 Z');
    hi.push('M -22 -46 Q -2 -55 20 -48');
  } else if (style === 'sidepart') {
    front.push('M -41 0 C -46 -42 -22 -62 4 -61 C 32 -60 47 -42 41 0 L 37 -2 C 36 -22 30 -34 16 -38 C 0 -41 -16 -36 -26 -30 C -32 -24 -36 -14 -37 -2 Z');
    hi.push('M -24 -34 C -16 -48 6 -52 30 -42');
  } else if (style === 'swept') {
    front.push('M -40 -4 C -42 -48 -16 -66 8 -64 C 34 -62 46 -44 40 -4 L 37 -6 C 34 -30 20 -41 0 -41 C -20 -41 -34 -30 -37 -6 Z');
    hi.push('M -26 -46 Q 0 -60 26 -48', 'M -20 -52 Q 2 -62 22 -54');
  } else if (style === 'buzz') {
    front.push('M -39 -8 C -40 -40 -20 -54 0 -54 C 20 -54 40 -40 39 -8 L 37 -10 C 34 -30 20 -39 0 -39 C -20 -39 -34 -30 -37 -10 Z');
  } else if (style === 'curly') {
    // a compact cap of large lobes, so it reads as curls and not as a ring of beads
    let d = 'M -40 -4 C -44 -42 -24 -60 2 -59 C 28 -58 44 -42 40 -4 L 37 -6 C 36 -24 30 -32 18 -35 C 6 -38 -10 -37 -22 -33 C -32 -28 -36 -18 -37 -6 Z';
    const lobes = [[-36, -20, 10], [-34, -38, 12], [-20, -52, 13], [0, -57, 13], [20, -52, 13], [34, -38, 12], [37, -20, 10]];
    for (const [x, y, rr] of lobes) d += ' ' + ellipse(x + (r() - 0.5) * 2, y + (r() - 0.5) * 2, rr, rr * 0.92);
    front.push(d);
  } else if (style === 'bun') {
    back.push(ellipse(4, -60, 15, 13));
    front.push('M -40 -4 C -42 -48 -16 -64 6 -62 C 32 -60 46 -44 40 -4 L 37 -6 C 34 -30 20 -41 0 -41 C -20 -41 -34 -30 -37 -6 Z');
    hi.push('M -24 -48 Q 0 -58 24 -48');
  } else if (style === 'long') {
    back.push('M -45 -6 C -50 -54 50 -54 45 -6 L 48 58 C 30 64 -30 64 -48 58 Z');
    front.push('M -42 18 C -48 -42 -22 -62 4 -61 C 32 -60 48 -42 42 18 L 37 8 C 36 -20 30 -34 16 -38 C 0 -41 -16 -36 -26 -30 C -34 -22 -38 -8 -37 8 Z');
    hi.push('M -26 -32 C -16 -48 6 -52 30 -42');
  }
  return { back, front, hi };
}

const NECKLINE = {
  crew: 'C 90 155 110 155 116 146',
  v: 'L 100 176 L 116 146',
  flat: 'L 116 146',
};

function torso(neck) {
  return `M -8 206 C -6 176 16 158 56 150 C 68 148 78 147 84 146 ${NECKLINE[neck]} C 122 147 132 148 144 150 C 184 158 206 176 208 206 Z`;
}

export function buildModel(spec) {
  const L = [];
  const { pose } = spec;
  const r = rng(hash('hair|' + spec.name.toLowerCase()));
  const head = mat(100 + pose.dx, 92, pose.tilt, 1.1);
  const s = pose.light === -1 ? 1 : -1; // side the shade falls on
  const H = (part, d, m, x = {}) => L.push({ part, space: 'head', d, mat: m, ...x });
  const B = (part, d, m, x = {}) => L.push({ part, space: 'body', d, mat: m, ...x });
  const has = (k) => spec.details.includes(k);
  const hair = hairParts(spec.hair, r);
  const g = pose.gaze;
  const nx = 100 + pose.dx * 0.6;

  hair.back.forEach((d) => H('hair', d, 'hair'));
  if (spec.clothing === 'hoodie') B('cloth', 'M 64 152 C 62 118 138 118 136 152 Z', 'clothShade');
  if (has('headphones-neck')) B('acc', 'M 74 152 C 74 126 126 126 126 152', 'dark', { stroke: 5 });
  B('neck', `M ${f(nx - 14)} 100 L ${f(nx + 14)} 100 L ${f(nx + 16)} 160 L ${f(nx - 16)} 160 Z`, 'skin');
  H('neck', 'M -14 36 C -10 54 10 54 14 36 Z', 'skinShade');

  // clothing
  const c = spec.clothing;
  const neck = { tee: 'crew', knit: 'crew', hoodie: 'crew', shirt: 'v', jacket: 'v', turtleneck: 'flat', zip: 'flat' }[c];
  B('cloth', torso(neck), 'cloth');
  B('cloth', s === 1 ? 'M 150 152 C 186 162 206 178 208 206 L 162 206 C 164 184 160 166 150 152 Z'
    : 'M 50 152 C 14 162 -6 178 -8 206 L 38 206 C 36 184 40 166 50 152 Z', 'clothShade');
  if (c === 'tee') B('cloth', 'M 84 146 C 90 155 110 155 116 146', 'clothShade', { stroke: 3 });
  if (c === 'knit') {
    B('cloth', 'M 84 146 C 90 155 110 155 116 146', 'clothShade', { stroke: 6 });
    B('cloth', 'M 82 145 C 89 158 111 158 118 145', 'cloth2', { stroke: 1.2 });
  }
  if (c === 'turtleneck') {
    B('cloth', 'M 84 122 C 92 127 108 127 116 122 L 119 152 L 81 152 Z', 'cloth');
    B('cloth', 'M 85 131 C 94 135 106 135 115 131', 'clothShade', { stroke: 1.8 });
    B('cloth', 'M 84 140 C 94 144 106 144 116 140', 'clothShade', { stroke: 1.8 });
  }
  if (c === 'shirt') {
    B('cloth', 'M 84 144 L 100 172 L 88 170 L 74 156 Z', 'cloth2');
    B('cloth', 'M 116 144 L 100 172 L 112 170 L 126 156 Z', 'cloth2');
  }
  if (c === 'jacket') {
    B('cloth', 'M 84 146 C 90 154 110 154 116 146 L 100 194 Z', 'cloth2');
    B('cloth', 'M 84 146 L 97 202', 'clothShade', { stroke: 2.4 });
    B('cloth', 'M 116 146 L 103 202', 'clothShade', { stroke: 2.4 });
  }
  if (c === 'hoodie') {
    B('cloth', 'M 74 150 C 82 162 118 162 126 150', 'clothShade', { stroke: 4 });
    B('cloth', 'M 93 157 L 91 184', 'cloth2', { stroke: 2.4 });
    B('cloth', 'M 107 157 L 109 184', 'cloth2', { stroke: 2.4 });
  }
  if (c === 'zip') {
    B('cloth', 'M 83 126 L 117 126 L 121 152 L 79 152 Z', 'cloth');
    B('cloth', 'M 81 140 C 92 146 108 146 119 140', 'clothShade', { stroke: 1.6 });
    B('cloth', 'M 100 128 L 100 206', 'metal', { stroke: 1.6 });
    B('acc', rrect(98, 140, 4, 9, 1.5), 'metal');
  }

  // body accessories
  if (has('pendant')) {
    B('acc', 'M 85 147 C 88 165 112 165 115 147', 'metal', { stroke: 1.3 });
    B('acc', ellipse(100, 166, 3.6, 3.6), 'metal');
  }
  if (has('key-cord')) {
    B('acc', 'M 86 147 C 88 162 94 172 99 176', 'cord', { stroke: 1.8, key: true });
    B('acc', 'M 114 147 C 112 162 106 172 101 176', 'cord', { stroke: 1.8, key: true });
    B('acc', ellipse(100, 180, 4.4, 4.4), 'metal', { stroke: 2.2, closed: true, key: true });
    B('acc', 'M 98.4 184 L 101.6 184 L 101.6 199 L 98.4 199 Z', 'metal', { key: true });
    B('acc', 'M 101.6 191 L 104.6 191 L 104.6 194 L 101.6 194 Z M 101.6 196 L 103.8 196 L 103.8 198.4 L 101.6 198.4 Z', 'metal', { key: true });
  }
  if (has('scarf')) {
    B('acc', 'M 110 150 L 126 146 L 134 206 L 116 206 Z', 'accentShade');
    B('acc', 'M 79 136 C 79 128 121 128 121 136 C 123 150 112 160 100 160 C 88 160 77 150 79 136 Z', 'accent');
    B('acc', 'M 82 142 C 90 153 110 153 118 142', 'accentShade', { stroke: 2 });
  }
  if (has('headphones-neck')) {
    for (const x of [72, 128]) {
      B('acc', ellipse(x, 154, 10, 13), 'dark');
      B('acc', ellipse(x, 154, 6, 8.5), 'accent', { stroke: 2, closed: true });
    }
  }

  // head
  const pen = has('pen-ear') || has('pencil-ear');
  const ex = (x) => 38 * x;
  [-1, 1].forEach((x) => {
    H('ear', ellipse(ex(x), -2, 6.5, 10), 'skin');
    H('ear', ellipse(ex(x) + x * 0.5, -1, 3, 5.5), 'skinShade');
  });
  H('face', FACE, 'skin');
  H('face', mx('M 18 -48 C 44 -30 42 18 16 42 C 10 45 6 46 3 46 C 22 30 28 -6 18 -48 Z', s), 'skinShade');
  if (spec.facial === 'stubble') H('beard', 'M -36 4 C -34 30 -20 46 0 46 C 20 46 34 30 36 4 C 32 22 22 31 0 31 C -22 31 -32 22 -36 4 Z', 'stubble');
  if (spec.facial === 'beard') {
    H('beard', 'M -37 0 C -36 30 -20 49 0 49 C 20 49 36 30 37 0 C 33 22 22 31 0 31 C -22 31 -33 22 -37 0 Z', 'hair');
  }
  hair.front.forEach((d) => H('hair', d, 'hair'));
  hair.hi.forEach((d) => H('hair', d, 'hairHi', { stroke: 2 }));

  // face language: pill eyes, brows that carry the attitude, a nose and a calm mouth
  const eyes = [-1, 1].map((x) => [14 * x + g, -3]);
  eyes.forEach(([x, y]) => H('eye', rrect(x - 3.6, y - 7, 7.2, 14, 3.6), 'eye'));
  const brows = {
    level: ['M -23 -17 Q -15 -19.5 -7 -17.5', 'M 7 -17.5 Q 15 -19.5 23 -17'],
    firm: ['M -23 -17.5 L -7 -16.5', 'M 7 -16.5 L 23 -17.5'],
    soft: ['M -22 -16 Q -15 -20 -7 -17', 'M 7 -17 Q 15 -20 22 -16'],
    wry: ['M -23 -17 Q -15 -19.5 -7 -17.5', 'M 7 -17.5 Q 15 -19.5 23 -17'],
  }[spec.brow] || [];
  if (spec.brow === 'wry') {
    const i = pose.wry === -1 ? 0 : 1;
    brows[i] = i === 0 ? 'M -23 -19 Q -15 -24 -7 -20' : 'M 7 -20 Q 15 -24 23 -19';
  }
  brows.forEach((d) => H('brow', d, 'brow', { stroke: 3.2 }));
  H('nose', 'M 1 4 Q 4.5 12 0.5 14', 'nose', { stroke: 2 });
  const m = pose.mouth;
  H('mouth', `M -7 ${f(25 + m * 0.6)} Q 0 26.5 8 ${f(24 - m * 0.6)}`, 'mouth', { stroke: 2.4 });

  // head accessories
  if (pen) {
    const m2 = has('pen-ear') ? 'accent' : 'pencil';
    H('acc', 'M 22 -27 L 49 -13', m2, { stroke: 4.4, cap: 'butt' });
    H('acc', 'M 49 -13 L 54 -10.5', has('pen-ear') ? 'metal' : 'skinShade', { stroke: 2.4 });
    H('ear', ellipse(38, -2, 6.5, 10), 'skin');
    H('ear', ellipse(38.5, -1, 3, 5.5), 'skinShade');
  }
  if (has('earpiece')) {
    H('acc', ellipse(-40.5, 0, 3.8, 5), 'accent');
    H('acc', 'M -40 4 L -38.5 13', 'dark', { stroke: 2.6 });
  }
  if (has('glasses-thin') || has('glasses-round')) {
    const round = has('glasses-round');
    eyes.forEach(([x, y]) => {
      const d = round ? ellipse(x, y, 10, 10) : rrect(x - 10.5, y - 8, 21, 15, 3.5);
      H('acc', d, 'lens', { glasses: true });
      H('acc', d, 'metal', { stroke: 1.9, closed: true, glasses: true });
    });
    H('acc', `M ${f(-4 + g)} -5 Q ${f(g)} -7 ${f(4 + g)} -5`, 'metal', { stroke: 1.9, glasses: true });
    H('acc', `M ${f(24.5 + g)} -6 L 37 -8`, 'metal', { stroke: 1.9, glasses: true });
    H('acc', `M ${f(-24.5 + g)} -6 L -37 -8`, 'metal', { stroke: 1.9, glasses: true });
  }
  if (has('beanie')) {
    // a slouchy knit cap in a muted colour, ribbed cuff, so it never reads as a hard hat
    H('acc', 'M -42 -16 C -46 -54 -26 -72 2 -74 C 30 -75 48 -56 42 -16 Z', 'knit');
    H('acc', 'M -43.5 -26 C -22 -40 22 -40 43.5 -26 L 43 -11 C 22 -25 -22 -25 -43 -11 Z', 'knitShade');
    for (let x = -36; x <= 36; x += 6) {
      const y0 = -28 - 8 * (1 - (x / 44) ** 2), y1 = y0 + 13;
      H('acc', `M ${x} ${f(y0 + 1.5)} L ${x} ${f(y1 - 1.5)}`, 'knit', { stroke: 1.2, rib: true });
    }
  }

  const eyesTile = eyes.map((e) => apply(head, e));
  const pts = { mouth: apply(head, [0.5, 25.5]), nose: apply(head, [3, 11]), ears: [-1, 1].map((x) => apply(head, [38 * x, -2])) };
  const glasses = has('glasses-round') ? 'round' : has('glasses-thin') ? 'thin' : null;
  return { spec, layers: L, head, eyes: eyesTile, pts, glasses, headCenter: apply(head, [0, 0]), shade: s };
}
