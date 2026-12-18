import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));

// Keep the same metre grid as the extract. The viewer flips Y once for display.
export function overlay(root, study, { check = false } = {}) {
  const dir = realpathSync(study);
  const path = relative(join(root, 'review'), dir);
  if (!path || path.split(sep).includes('..') || isAbsolute(path)) throw Error('Use a study under review/.');
  const ids = [];
  for (const key of ['houses', 'objects']) {
    const file = join(dir, key + '.json');
    if (!existsSync(file)) continue;
    for (const item of read(file)[key]) {
      if (item.kind === 'scene') continue;
      if (!/^[ho]\d{3,8}$/.test(item.id) || typeof item.id !== 'string' || ids.includes(item.id))
        throw Error('Invalid candidate ID.');
      ids.push(item.id);
    }
  }
  if (!ids.length) throw Error('No candidates.');
  const raw = readFileSync(join(root, 'kaplan-2km.json'));
  const hash = createHash('sha256').update(raw);
  const extension = join(root, 'world/kaplan-west.json');
  let map = JSON.parse(raw);
  const original = hash.copy().digest('hex');
  if (existsSync(extension)) {
    hash.update(readFileSync(extension));
    const generated = join(root, 'world/generated');
    if (read(join(generated, 'summary.json')).combined_sha256 !== hash.copy().digest('hex'))
      throw Error('Run npm run map to update the placement map.');
    map = read(join(generated, 'placement.json'));
  }
  const sha256 = hash.digest('hex');
  const roads = map.roads.map(({ id, name, points, width_m }) => ({ id, name, points, width_m }));
  const buildings = map.buildings.map(({ id, footprint, center }) => ({ id, footprint, center }));
  const file = join(dir, 'placements.json');
  const saved = existsSync(file) ? read(file) : { version: 1, sha256, matches: {} };
  const { version, matches } = saved;
  if (!matches || typeof matches !== 'object' || Array.isArray(matches)) throw Error('Review the proposed matches.');
  const state = { version, sha256: saved.sha256, matches: {} };
  if (state.sha256 === original) state.sha256 = sha256; // The original IDs and metre grid are unchanged.
  if (state.sha256 !== sha256 || state.version !== 1) throw Error('Review map version.');
  const features = new Set([...roads, ...buildings].map((item) => item.id));
  const { min_x, max_x, min_y, max_y } = map.bounds_m;
  let confirmed = 0;
  for (const [id, match] of Object.entries(matches)) {
    if (!Array.isArray(match?.point) || match.point.length !== 2) throw Error('Review the proposed matches.');
    const { feature, point, status } = match;
    const [x, y] = point;
    if (!ids.includes(id) || !features.has(feature) ||
        !['candidate', 'confirmed'].includes(status) ||
        !Number.isFinite(x) || !Number.isFinite(y) || x < min_x || x > max_x || y < min_y || y > max_y)
      throw Error('Review the proposed matches.');
    state.matches[id] = { feature, point, status };
    if (status === 'confirmed') confirmed++;
  }
  const placed = Object.keys(matches).length;
  const counts = { candidates: ids.length, placed, proposed: placed - confirmed, confirmed, unplaced: ids.length - placed };
  if (check) return counts;
  // Only reference anonymous local renders, never the source photos or clip paths.
  const record = join(dir, 'checkpoint.json');
  const checkpoint = existsSync(record) ? read(record) : {};
  const previews = {};
  for (const id of ids) {
    const refined = checkpoint.buildings?.find((b) => b.id === id)?.renders?.day?.study;
    const image = refined ? refined + '.png' : checkpoint.previews?.[id];
    if (!image || !/^generated-assets\/[a-zA-Z0-9_/-]+\.png$/.test(image) || !image.includes('/' + id + '/')) continue;
    const path = join(root, image);
    if (existsSync(path)) previews[id] = relative(dir, path).split(sep).join('/');
  }
  const data = { ids, roads, buildings, bounds: map.bounds_m, state, previews };
  const html = readFileSync(new URL('./map.html', import.meta.url), 'utf8');
  const out = join(dir, 'placement.html');
  writeFileSync(out, html.replace('/*DATA*/', () => JSON.stringify(data).replaceAll('<', '\\u003c')));
  return counts;
}

if (import.meta.main) {
  try {
    const root = fileURLToPath(new URL('../../../../', import.meta.url));
    const { values, positionals } = parseArgs({ options: { check: { type: 'boolean' } }, allowPositionals: true });
    if (positionals.length !== 1) throw Error();
    console.log(JSON.stringify(overlay(root, resolve(positionals[0]), values)));
  } catch (error) {
    const known = ['Use a study under review/.', 'Invalid candidate ID.', 'No candidates.',
      'Run npm run map to update the placement map.', 'Review map version.', 'Review the proposed matches.'];
    console.error(known.includes(error.message) ? error.message :
      'Check the local review directory, recipe JSON and generated map. Usage: place.mjs review/study [--check]');
    process.exitCode = 1;
  }
}
