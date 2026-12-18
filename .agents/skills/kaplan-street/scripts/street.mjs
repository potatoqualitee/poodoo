import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { batch } from '../../../../tools/houses/batch.mjs';
import { renderObjects, validateObjects } from './objects.mjs';

const photos = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.heic', '.tif', '.tiff', '.bmp']);
const videos = new Set(['.mov', '.mp4', '.webm', '.mkv', '.m4v', '.avi', '.mts', '.gif']);
const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 20);
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const posix = (path) => path.split(sep).join('/');
class StudyError extends Error {}
function requireStudy(condition, message) {
  if (!condition) throw new StudyError(message);
}

// Keep source paths in memory. Associate the same input with its own private
// study across invocations, including a different spelling of the same path.
function inventory(input, root) {
  const files = new Map();
  function visit(path) {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) return;
    if (stat.isDirectory()) {
      if ([join(root, 'review', 'streets'), join(root, 'generated-assets'), join(root, 'approved-assets')].includes(path)) return;
      for (const name of readdirSync(path).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })))
        if (!name.startsWith('.')) visit(join(path, name));
      return;
    }
    const ext = extname(path).toLowerCase();
    if (!stat.isFile() || (!photos.has(ext) && !videos.has(ext))) return;
    const key = hash(JSON.stringify([relative(input, path), stat.size, stat.mtimeMs]));
    files.set(key, { path, kind: photos.has(ext) ? 'photo' : 'video' });
  }
  visit(input);
  requireStudy(files.size, 'No supported local photos or videos found.');
  return files;
}

function openStudy(root, target, { status, check, continue: continuing }) {
  requireStudy(target && existsSync(target) && !lstatSync(target).isSymbolicLink(), 'Select a local file or folder.');
  const input = realpathSync(target);
  const dir = join(root, 'review', 'streets', hash(input));
  const record = join(dir, 'checkpoint.json');
  requireStudy(!(continuing || status || check) || existsSync(record),
    'No checkpoint for this input. Check the original file or folder.');
  const state = existsSync(record) ? read(record) : { version: 1, phase: 'sample', sources: [], views: {} };
  requireStudy(state.version === 1 && ['sample', 'review', 'full', 'complete'].includes(state.phase),
    'Check the private checkpoint version and phase.');
  requireStudy(Array.isArray(state.sources) && state.sources.every((s) =>
    typeof s?.id === 'string' && /^m\d+$/.test(s.id) && ['photo', 'video'].includes(s.kind) &&
    Number.isFinite(s.next) && s.next >= 0 && typeof s.done === 'boolean'),
    'Check the private checkpoint sources and cursor.');
  // Looking up a study for placement or checking recipes must never inventory new media.
  if (status || check) return { dir, state };
  const files = inventory(input, root);
  const existing = new Set(state.sources.map((s) => s.key));
  requireStudy([...existing].every((key) => files.has(key)),
    'A source changed or disappeared. Preserve the existing review and reconcile the source list before resuming.');
  for (const [key, file] of files) {
    if (existing.has(key)) continue;
    const id = 'm' + String(state.sources.length + 1).padStart(3, '0');
    state.sources.push({ id, key, kind: file.kind, next: 0, done: false });
    if (state.phase === 'complete') state.phase = 'review';
  }
  mkdirSync(dir, { recursive: true });
  function save() {
    writeFileSync(record + '.tmp', JSON.stringify(state, null, 2) + '\n');
    renameSync(record + '.tmp', record);
  }
  if (existing.size !== state.sources.length) save();
  return { dir, state, files, save };
}

function media({ dir, state, files, save }, args) {
  const source = state.sources.find((s) => s.id === args.source);
  requireStudy(source && /^m\d+$/.test(source.id), 'Select a source ID from the checkpoint.');
  const file = files.get(source.key);
  const video = file.kind === 'video';
  if (args.advance !== undefined) {
    requireStudy(['sample', 'full'].includes(state.phase), 'This study is paused or complete.');
    if (args.advance === 'done') source.done = true;
    else {
      const next = Number(args.advance);
      requireStudy(video && !source.done && Number.isFinite(next) && next > source.next, 'Check the next timestamp.');
      source.next = next;
    }
    save();
    return {};
  }
  const sheet = video && args.at === undefined && !args.save && !args.crop;
  const seconds = Number(args.at ?? args.from ?? source.next);
  requireStudy(Number.isFinite(seconds) && seconds >= 0 && (video || seconds === 0), 'Check the frame time.');
  if (args.crop !== undefined)
    requireStudy(/^\d+:\d+:\d+:\d+$/.test(args.crop), 'Use width:height:x:y in source pixels.');
  if (args.save !== undefined)
    requireStudy(/^p\d{3,8}$/.test(args.save) && !Object.hasOwn(state.views, args.save), 'Use an unused p ID.');

  const options = { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 };
  const local = ['-v', 'error', '-protocol_whitelist', 'file'];
  const filters = [];
  if (args.crop) filters.push('crop=' + args.crop);
  if (sheet) filters.push('fps=2:start_time=0:round=up', 'scale=384:216:force_original_aspect_ratio=decrease',
    'pad=384:216:(ow-iw)/2:(oh-ih)/2', 'tile=3x3');
  const command = ['-nostdin', ...local];
  if (video) command.push('-ss', String(seconds));
  if (sheet) command.push('-t', '4.5');
  command.push('-i', file.path, '-map', '0:v:0', '-an', '-sn', '-dn', '-map_metadata', '-1');
  if (filters.length) command.push('-vf', filters.join(','));
  command.push('-frames:v', '1', '-c:v', 'png', '-f', 'image2pipe', 'pipe:1');
  let png;
  try {
    if (video && source.duration === undefined) {
      const duration = Number(execFileSync('ffprobe', [...local, '-show_entries', 'format=duration',
        '-of', 'default=nw=1:nk=1', file.path], options).toString().trim());
      if (Number.isFinite(duration) && duration > 0) source.duration = duration;
    }
    png = execFileSync('ffmpeg', command, options);
  } catch (error) {
    throw new StudyError(error.code === 'ENOENT' ? 'Install FFmpeg and ffprobe locally.' :
      'Cannot decode this view. Check the source, crop and time.');
  }
  requireStudy(png.length, 'No frame at this time. Check for the end of the clip.');
  const name = args.save || (sheet ? 'sheet' : 'frame');
  writeFileSync(join(dir, name + '.png'), png, { flag: args.save ? 'wx' : 'w' });
  if (args.save) state.views[name] = { source: source.id, seconds, crop: args.crop };
  save();
  return { image: name + '.png', source: source.id, seconds, duration: source.duration, step: sheet ? 0.5 : undefined };
}

async function render(root, { dir, state, save }, checkOnly) {
  const collections = ['houses', 'objects'].filter((key) => existsSync(join(dir, key + '.json')));
  requireStudy(collections.length, 'Create houses.json or objects.json in the study directory.');
  const load = (key) => {
    if (!collections.includes(key)) return [];
    const data = read(join(dir, key + '.json'));
    requireStudy(data.version === 1 && Array.isArray(data[key]), 'Check ' + key + '.json in the study directory.');
    return data[key];
  };
  const houses = load('houses');
  const objects = load('objects');
  validateObjects(objects, houses);
  const candidates = [...houses, ...objects];
  const placed = new Set(objects.flatMap((item) => (item.place ?? []).map(([id]) => id)));
  const count = candidates.filter((item) => item.kind !== 'scene' &&
    !(item.kind === 'street-sign' && placed.has(item.id))).length;
  if (['sample', 'review'].includes(state.phase))
    requireStudy(count <= 3, 'The sample is limited to three distinct subjects. Save the rest for continuation.');
  const sources = new Set(state.sources.map((s) => s.id));
  for (const item of candidates) {
    requireStudy(Array.isArray(item.refs) && item.refs.length, 'Each candidate needs a saved reference ID.');
    for (const id of item.refs) {
      requireStudy(typeof id === 'string' && /^p\d{3,8}$/.test(id) && Object.hasOwn(state.views, id) &&
        existsSync(join(dir, id + '.png')) && lstatSync(join(dir, id + '.png')).isFile(),
        'Each candidate needs a saved reference ID.');
      const view = state.views[id];
      requireStudy(sources.has(view?.source) && Number.isFinite(view.seconds) && view.seconds >= 0,
        'Check the saved view provenance.');
    }
  }
  if (checkOnly) {
    if (houses.length) await batch(root, { version: 1, houses }, 'day', { checkOnly: true });
    return { subjects: count, scenes: objects.filter((item) => item.kind === 'scene').length };
  }
  const times = ['dawn', 'day', 'evening', 'night'];
  const galleries = [];
  if (houses.length) {
    for (const time of times) galleries.push(await batch(root, { version: 1, houses }, time));
  }
  const active = houses.filter((h) => galleries.every((g) => g.revisions[h.id]));
  const files = objects.length ? await renderObjects(root, objects, active, times) : new Map();
  for (const { id } of active) {
    const bases = galleries.map((g) => join(root, 'generated-assets', 'houses-v01', g.revisions[id], 'house'));
    files.set(id, { bases });
  }
  const scenes = objects.filter((item) => item.kind === 'scene' && files.has(item.id)).length;
  state.previews = Object.fromEntries([...files].map(([id, file]) =>
    [id, posix(relative(root, file.bases[times.indexOf('day')] + '.png'))]));
  writeGallery(dir, state, collections, candidates, files, galleries, times);
  const done = state.sources.every((s) => s.done);
  if (state.phase === 'sample' && (done || count === 3)) state.phase = 'review';
  if (state.phase === 'full' && done) state.phase = 'complete';
  save();
  return { gallery: 'index.html', candidates: files.size - scenes, scenes, skipped: candidates.length - files.size };
}

export function writeGallery(dir, state, collections, candidates, files, galleries, times) {
  const link = (path) => posix(relative(dir, path));
  const streets = galleries.map(({ index }, i) => index ? `<a href="${link(index)}">${times[i]}</a>` : '');
  const rows = [], scenes = [];
  for (const { id, refs, kind = 'house' } of candidates) {
    if (!files.has(id)) continue;
    const { bases, unsigned } = files.get(id);
    const views = refs.map((ref) => {
      const { source, seconds } = state.views[ref];
      requireStudy(/^m\d+$/.test(source) && Number.isFinite(seconds), 'Check the saved view provenance.');
      return `<a href="${ref}.png"><img src="${ref}.png" alt="${ref}">${source} · ${seconds}s</a>`;
    });
    const sprites = bases.map((path, i) => {
      function image(file, css) {
        const base = link(file);
        return `<div class="${css}"><a href="${base}.png"><img src="${base}.png" alt="${id} ${times[i]}"></a>
          <a href="${base}.png">PNG</a> · <a href="${base}.svg">SVG</a></div>`;
      }
      const art = image(path, unsigned ? 'signed' : 'sprite') + (unsigned ? image(unsigned[i], 'plain') : '');
      return kind === 'scene' ? `<figure><figcaption>${times[i]}</figcaption>${art}</figure>` : `<td>${art}</td>`;
    });
    if (kind === 'scene') scenes.push(`<section><h2>Street study · ${id}</h2><aside>${views.join('')}</aside>
      <div class="scenes">${sprites.join('')}</div></section>`);
    else rows.push(`<tr><th>${id} · ${kind}${views.join('')}</th>${sprites.join('')}</tr>`);
  }
  const toggle = [...files.values()].some((file) => file.unsigned)
    ? '<label><input id="signs" type="checkbox" checked> Street signs</label>' : '';
  const downloads = collections.map((key) => `<a href="${key}.json" download>${key} JSON</a>`);
  writeFileSync(join(dir, 'index.html'), `<!doctype html><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>Street review</title>
    <style>body{font:15px system-ui;background:#faf6eb;color:#22283f;margin:2vw}
    h1{font:700 32px Georgia,serif;margin:0}nav,aside,.scenes{display:flex;gap:14px;flex-wrap:wrap;margin:1.2em 0}
    nav a,figcaption{text-transform:capitalize}th a,td a{font-size:13px;font-weight:500}
    img{display:block;margin:8px auto}th img,aside img{max-width:230px;max-height:160px}
    td img,figure img{image-rendering:pixelated}figure{margin:0;text-align:center}figcaption,label{font-weight:bold}
    .signed,body:has(#signs:checked) .plain{display:none}body:has(#signs:checked) .signed{display:block}
    table{width:100%;min-width:860px}th,td{padding:8px;text-align:center;border-bottom:1px solid #ccc}
    thead th{position:sticky;top:0;background:#faf6eb}a{color:#205845}
    td:last-child{background:#242c4d;color:#bbb}td:last-child a{color:white}</style>
    <h1>${state.example ? 'Fictional corner' : 'Street review'}</h1><p>${rows.length} pending · Lighting is illustrative</p>
    <nav>${toggle}${streets.some(Boolean) ? 'House comparisons ' + streets.join(' ') : ''}${downloads.join(' ')}</nav>
    ${scenes.join('')}
    <table><thead><tr><th>${state.example ? 'Object' : 'Reference'}</th><th>Dawn</th><th>Day</th>
    <th>Evening</th><th>Night</th></tr></thead><tbody>${rows.join('')}</tbody></table>`);
}

export async function run(root, argv) {
  const { positionals, values } = parseArgs({ args: argv, allowPositionals: true, options: {
    source: { type: 'string' }, at: { type: 'string' }, from: { type: 'string' }, save: { type: 'string' },
    crop: { type: 'string' }, advance: { type: 'string' }, render: { type: 'boolean' }, continue: { type: 'boolean' },
    status: { type: 'boolean' }, check: { type: 'boolean' },
  } });
  requireStudy(positionals.length === 1, 'Supply one local media file or folder.');
  const options = Object.keys(values);
  if (values.status || values.check || values.continue || values.render)
    requireStudy(options.length === 1, 'Choose one action per call.');
  else if (options.length) {
    requireStudy(values.source, 'Supply --source with media options.');
    if (values.advance !== undefined) requireStudy(options.length === 2, 'Use --advance separately from frame options.');
    if (values.from !== undefined) requireStudy(options.length === 2, 'Use --from alone with --source to revisit a sheet.');
  }
  const study = openStudy(root, positionals[0], values);
  const { state, dir, save } = study;
  if (values.continue && state.phase === 'review') {
    state.phase = 'full';
    save();
  }
  const result = values.render || values.check ? await render(root, study, values.check) : values.source ? media(study, values) : {};
  const next = state.sources.find((s) => !s.done);
  return { study: posix(relative(root, dir)), phase: state.phase, sources: state.sources.length,
    next: next && { id: next.id, kind: next.kind, seconds: next.next }, ...result };
}

if (import.meta.main) {
  try {
    const root = fileURLToPath(new URL('../../../../', import.meta.url));
    console.log(JSON.stringify(await run(root, process.argv.slice(2))));
  } catch (error) {
    const recipe = error.message.match(/House \d+ has an invalid [^\n]+|A candidate file differs[^\n]+/);
    console.error(error instanceof StudyError || /^Street object /.test(error.message) ? error.message : recipe?.[0] ??
      'Street study failed. Check local paths, private study files, recipes and the offline browser setup.');
    process.exitCode = 1;
  }
}
