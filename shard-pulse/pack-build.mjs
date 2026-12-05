// Build the four SHARD PULSE packs from this folder.
//   node pack-build.mjs
// Outputs dist-y8, dist-cg-basic, dist-itch, and dist-lab.

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACK_PRESETS } from './pack.js';

const root = dirname(fileURLToPath(import.meta.url));
const FILES = [
  'main.js',
  'sim.js',
  'skills.js',
  'renderer.js',
  'audio.js',
  'style.css',
  'sdk.js',
  'pack.js',
  'rewards.js',
];

const TARGETS = [
  { dir: 'dist-y8', preset: PACK_PRESETS.y8 },
  { dir: 'dist-cg-basic', preset: PACK_PRESETS.cgBasic },
  { dir: 'dist-itch', preset: PACK_PRESETS.itch },
  { dir: 'dist-lab', preset: PACK_PRESETS.lab },
];

function packHtml(html, preset) {
  let next = html.replace(
    '<script type="module" src="./main.js"></script>',
    '<script src="./pack-config.js"></script>\n  <script type="module" src="./main.js"></script>',
  );
  if (!preset.SHOW_LAB_LINK) {
    next = next.replace(/\s*<a id="back-lobby"[\s\S]*?<\/a>/, '');
  }
  return next;
}

async function buildOne(target) {
  const dest = join(root, target.dir);
  await rm(dest, { recursive: true, force: true });
  await mkdir(dest, { recursive: true });
  const html = await readFile(join(root, 'index.html'), 'utf8');
  await writeFile(join(dest, 'index.html'), packHtml(html, target.preset));
  await writeFile(
    join(dest, 'pack-config.js'),
    `window.__SHARD_PULSE_PACK__ = ${JSON.stringify(target.preset, null, 2)};\n`,
  );
  for (const file of FILES) {
    await writeFile(join(dest, file), await readFile(join(root, file)));
  }
}

function assertClean(dir, text) {
  const banned = ['PokiSDK', 'Poki', '碎片', 'DEMO COMPLETE', 'zh-CN'];
  for (const word of banned) {
    if (text.includes(word)) {
      throw new Error(`${dir} contains forbidden text: ${word}`);
    }
  }
}

async function verify(target) {
  const dest = join(root, target.dir);
  const html = await readFile(join(dest, 'index.html'), 'utf8');
  const sdk = await readFile(join(dest, 'sdk.js'), 'utf8');
  const config = await readFile(join(dest, 'pack-config.js'), 'utf8');
  assertClean(target.dir, `${html}\n${sdk}\n${config}`);
  if (!target.preset.SHOW_LAB_LINK && html.includes('id="back-lobby"')) {
    throw new Error(`${target.dir} still has the lab back link`);
  }
  if (target.preset.SHOW_LAB_LINK && !html.includes('id="back-lobby"')) {
    throw new Error(`${target.dir} is missing the lab back link`);
  }
  if (!html.includes('pack-config.js')) throw new Error(`${target.dir} is missing pack-config.js`);
  if (target.preset.PLATFORM !== 'lab' && config.includes('"INSTANT_GRANT": true')) {
    throw new Error(`${target.dir} must not instant-grant`);
  }
}

for (const target of TARGETS) {
  await buildOne(target);
  await verify(target);
  console.log(`built ${target.dir} (${target.preset.PLATFORM})`);
}
