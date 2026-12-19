#!/usr/bin/env node
// botling: deterministic pixel-art avatar icons for Orca bots. Node only: no npm
// installs, no browser, no network.
//
//   node botling.mjs make  --name "Code Reviewer" --role "reviews pull requests" [--seed 1] --out <dir>
//   node botling.mjs vary  --name ... --seed 1 --out <dir>
//   node botling.mjs sheet --bot "Name|role" [--bot ...] --out sheet.png
//   node botling.mjs archetypes | check
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { resolve, buildModel, ARCHETYPES, DETAILS, CLOTHING, HAIR } from './lib/model.mjs';
import { pixelGrid, renderSVG } from './lib/pixel.mjs';
import { gridPNG, sheetPNG } from './lib/raster.mjs';

function args(argv) {
  const o = { _: [], bot: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { o._.push(a); continue; }
    const k = a.slice(2), v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    if (k === 'bot') o.bot.push(v); else o[k] = v;
  }
  return o;
}

function seedTag(spec) {
  const { poseSeed: p, accSeed: a, palSeed: c } = spec;
  return p === a && a === c ? `s${p}` : `p${p}-a${a}-c${c}`;
}

function draw(o) {
  const spec = resolve(o);
  const model = buildModel(spec);
  return { spec, grid: pixelGrid(model), svg: renderSVG(model) };
}

function make(o) {
  const { spec, grid, svg } = draw(o);
  const out = path.resolve(String(o.out || 'botling'));
  fs.mkdirSync(out, { recursive: true });
  const base = path.join(out, `botling-${seedTag(spec)}`);
  const files = { svg: base + '.svg', png512: base + '-512.png', png128: base + '-128.png' };
  fs.writeFileSync(files.svg, svg + '\n');
  fs.writeFileSync(files.png512, gridPNG(grid, 512));
  fs.writeFileSync(files.png128, gridPNG(grid, 128));
  const { pose, ...rest } = spec;
  const record = { ...rest, tilt: Math.round(pose.tilt * 10) / 10, files };
  return { spec, grid, files, record };
}

function writeRecord(out, record) {
  const p = path.join(path.resolve(String(out || 'botling')), 'botling.json');
  let prev = [];
  try { prev = JSON.parse(fs.readFileSync(p, 'utf8')); if (!Array.isArray(prev)) prev = []; } catch { /* new */ }
  prev = prev.filter((r) => r.files.svg !== record.files.svg);
  prev.push(record);
  fs.writeFileSync(p, JSON.stringify(prev, null, 2) + '\n');
}

function writeSheet(rows, headers, out) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, sheetPNG(rows, headers));
  return out;
}

function parseBot(s) {
  const [name, ...role] = String(s).split('|');
  return { name: name.trim(), role: role.join('|').trim() };
}

const SAMPLE = [
  { name: 'Code Reviewer', role: 'Reviews pull requests and keeps the build green' },
  { name: 'Support Agent', role: 'Answers customer questions and triages tickets' },
  { name: 'Data Analyst', role: 'Turns product data into weekly insights' },
];

// Reference icons: any change to how Pixel draws a given name and seed fails here.
const PINNED = {
  'Code Reviewer': 'f0aae1bd26f85399',
  'Support Agent': '1820a149569efafd',
  'Data Analyst': '6a538f5070e1fd00',
};
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

function check() {
  const problems = [];
  const expect = { 'Code Reviewer': 'engineer', 'Support Agent': 'writer', 'Data Analyst': 'research' };
  let n = 0;
  for (const b of SAMPLE) {
    const a = resolve(b).archetype;
    if (a !== expect[b.name]) problems.push(`${b.name}: archetype ${a}, expected ${expect[b.name]}`);
    const one = draw({ ...b, seed: 1 }).svg;
    if (one !== draw({ ...b, seed: 1 }).svg) problems.push(`${b.name}: same seed gave different SVG`);
    if (sha(one) !== PINNED[b.name]) problems.push(`${b.name}: seed 1 no longer matches its reference icon (${sha(one)})`);
    if (/NaN|undefined|Infinity/.test(one)) problems.push(`${b.name}: bad number in SVG`);
    if (!one.startsWith('<svg') || !one.endsWith('</svg>')) problems.push(`${b.name}: not an SVG`);
    for (const k of ['pose', 'accessory', 'palette']) {
      if (draw({ ...b, seed: 1, [k]: 2 }).svg === one) problems.push(`${b.name}: ${k} seed 2 changed nothing`);
    }
    n += 5;
  }
  for (const [i, d] of DETAILS.entries()) for (const [j, c] of CLOTHING.entries()) {
    const h = HAIR[(i + j) % HAIR.length];
    if (/NaN|undefined/.test(draw({ name: `t-${d}-${c}-${h}`, details: d, clothing: c, hair: h }).svg)) problems.push(`${d}/${c}/${h} bad number`);
    n++;
  }
  console.log(problems.length ? problems.join('\n') : `ok: ${n} renders, deterministic, reference icons unchanged, seeds vary`);
  process.exit(problems.length ? 1 : 0);
}

function main() {
  const o = args(process.argv.slice(2));
  const cmd = o._[0];
  if (cmd === 'archetypes') {
    for (const [k, v] of Object.entries(ARCHETYPES)) console.log(`${k}: ${v.about}; details ${v.details.map((d) => d.join('+')).join(' | ')}`);
    console.log(`all details: ${DETAILS.join(', ')}\nclothing: ${CLOTHING.join(', ')}\nhair: ${HAIR.join(', ')}`);
    return;
  }
  if (cmd === 'make') {
    if (!o.name) throw new Error('make needs --name');
    const r = make(o);
    writeRecord(o.out, r.record);
    console.log(JSON.stringify(r.record, null, 2));
    return;
  }
  if (cmd === 'vary') {
    if (!o.name) throw new Error('vary needs --name');
    const s = Number(o.seed || 1);
    const baseSeeds = { pose: Number(o.pose || s), accessory: Number(o.accessory || s), palette: Number(o.palette || s) };
    const base = make({ ...o, ...baseSeeds });
    writeRecord(o.out, base.record);
    const cells = [{ grid: base.grid, caption: path.basename(base.files.svg) }];
    const made = [];
    for (const k of ['pose', 'accessory', 'palette']) {
      const r = make({ ...o, ...baseSeeds, [k]: baseSeeds[k] + 1 });
      writeRecord(o.out, r.record);
      made.push({ change: k, ...r.record.files, details: r.spec.details });
      cells.push({ grid: r.grid, caption: path.basename(r.files.svg) });
    }
    const sheet = writeSheet([{ title: o.name, lines: [o.role || ''], cells }], ['Current', 'Pose', 'Accessory', 'Palette'],
      path.join(path.resolve(String(o.out || 'botling')), 'variations.png'));
    console.log(JSON.stringify({ current: base.files, variations: made, sheet }, null, 2));
    return;
  }
  if (cmd === 'sheet') {
    const bots = o.bot.length ? o.bot.map(parseBot) : SAMPLE;
    const rows = bots.map((b) => {
      const { spec, grid } = draw({ ...b, seed: o.seed || 1 });
      return { title: b.name, lines: [b.role, `${spec.details.join(' + ')}, ${spec.clothing}`], cells: [{ grid }] };
    });
    console.log(writeSheet(rows, [], path.resolve(String(o.out || 'botling-sheet.png'))));
    return;
  }
  if (cmd === 'check') return check();
  console.log('usage: botling.mjs archetypes | make | vary | sheet | check   (see SKILL.md)');
  process.exit(cmd ? 1 : 0);
}

try { main(); } catch (e) { console.error('botling: ' + e.message); process.exit(1); }
