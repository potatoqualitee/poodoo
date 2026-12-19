import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const review = process.argv.includes('--review');
const server = await createServer({ server: { port: 5193, strictPort: false } });
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e));
  await page.goto(server.resolvedUrls.local[0]);
  await page.getByText('Explore map', { exact: true }).click();
  await page.getByText('Walk Holy Rosary', { exact: true }).click();
  const { counts, placed, origin, geometry, hasDraft } = await page.evaluate(async () => {
    const { estimates, stones, roadsideCross } = await import('/src/cemetery.ts');
    const { walkable, walkingGrid: grid } = await import('/src/route.ts');
    const [west, north] = grid.origin_northwest_m;
    const px = 16 / grid.cell_metres;
    const at = (col, row) => (row * 8 + 4) * width + col * 8 + 4;
    if (!walkable(grid.spawn[0]+.5, grid.spawn[1]+.5)) throw Error('Blocked start');

    // Flood at the same two-pixel spacing as tap-to-walk.
    const width = grid.width * 8, size = width * grid.height * 8;
    const queue = new Int32Array(size), seen = new Int8Array(size);
    queue[0] = at(...grid.spawn);
    seen[queue[0]] = 1;
    let count = 1;
    for (let i = 0; i < count; i++) {
      const k = queue[i];
      for (const j of [k-1, k+1, k-width, k+width]) {
        if (seen[j] !== 0 || Math.abs(j%width-k%width) > 1) continue;
        if (walkable((j%width)/8, Math.floor(j/width)/8)) {
          seen[j] = 1;
          queue[count++] = j;
        } else seen[j] = -1;
      }
    }
    const close = stones.filter(s => {
      for (let x = Math.ceil((s.x-s.length/2-6)/2); x <= (s.x+s.length/2+6)/2; x++) {
        for (let y = Math.ceil((s.y-s.width/2-6)/2); y <= (s.y+s.width/2+6)/2; y++) {
          if (seen[y*width+x] === 1) return true;
        }
      }
      return false;
    });
    let blockedLanes = 0, laneCells = 0;
    grid.paths.forEach((line, row) => line.forEach((path, col) => {
      if (!path) return;
      laneCells++;
      if (seen[at(col, row)] !== 1) blockedLanes++;
    }));
    const matched = close.filter(s => s.form);
    return {
      hasDraft: Boolean(estimates),
      origin: [west, north, px],
      geometry: stones.map(({x,y,length,width,angle,gray,form}) =>
        form ? [x,y,length,width,angle,gray,form] : [x,y,length,width,angle,gray]),
      placed: matched.map(s => [west+s.x/px, north-s.y/px].join(',')),
      counts: {
        total: stones.length, reachable: close.length, matched: matched.length,
        surveyHeights: close.filter(s => s.survey).length,
        raisedEnds: close.filter(s => s.survey?.endRise).length,
        heights: matched.filter(s => s.form.height != null).length,
        markers: matched.filter(s => s.form.marker).length,
        crosses: matched.filter(s => s.form.marker === 'cross').length,
        flowers: matched.filter(s => s.form.flowers).length,
        openCenters: stones.filter(s => walkable(s.x/16, s.y/16)).length,
        openCross: Boolean(roadsideCross && walkable(roadsideCross.x/16, roadsideCross.y/16)),
        laneCells, blockedLanes, junctions: grid.junctions.length,
        blockedJunctions: grid.junctions.filter(({tile}) => seen[at(...tile)] !== 1).length,
      },
    };
  });
  console.log(counts);
  if (!counts.total || counts.total !== counts.reachable || counts.openCenters ||
      counts.openCross || counts.blockedLanes || counts.blockedJunctions) {
    throw Error('Check cemetery clearance');
  }
  if (review) {
    if (!hasDraft) throw Error('Generate local survey files before running --review');
    const png = await page.evaluate(async () => {
      const s = await import('/src/scenery.ts');
      const m = await import('/src/cemetery.ts');
      const { tree } = await import('/src/oak-art.ts');
      const { walkingGrid: grid } = await import('/src/route.ts');
      const canvas = document.createElement('canvas');
      canvas.width = grid.width*16;
      canvas.height = grid.height*16;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      s.ground(ctx, 0, 0, canvas.width, canvas.height);
      s.treeUndergrowth(ctx, s.trees, 0, 0);
      s.treeShadows(ctx, s.trees, 0, 0);
      const layers = [];
      m.cemeteryGround(ctx, 0, 0);
      m.cemeteryObjects(ctx, 0, 0, layers);
      for (const f of s.fences) layers.push({ depth: f.y, draw: () => s.fence(ctx, f, 0, 0) });
      for (const t of s.trees) {
        layers.push({ depth: t.y, draw: () => tree(ctx, t.x, t.y, Math.round((t.x+t.y)/16)) });
      }
      layers.sort((a,b) => a.depth-b.depth).forEach(layer => layer.draw());
      return canvas.toDataURL();
    });
    mkdirSync('generated-assets', { recursive: true });
    writeFileSync('generated-assets/holy-rosary-detected.png', Buffer.from(png.split(',')[1], 'base64'));
    const read = path => JSON.parse(readFileSync(path, 'utf8'));
    // Export only what survived clearance in the walk. Keep this candidate
    // separate from the checked-in scene until it has been reviewed.
    const { cross, strips } = read('review/street-edits.json');
    const rows = geometry.map(row => '    ' + JSON.stringify(row));
    writeFileSync('review/holy-rosary-scene.json', [
      '{', '  "cross": ' + JSON.stringify(cross) + ',',
      '  "strips": ' + JSON.stringify(strips) + ',',
      '  "stones": [', rows.join(',\n'), '  ]', '}', '',
    ].join('\n'));
    const forms = read('review/street-forms.json');
    const views = new Map(read('references/kaplan/catalog/views.json').map(v => [v.id, v.image]));
    const entries = Object.entries(forms).map(([key, form]) => {
      const rect = form.samples[0].rect;
      const stations = new Set(form.samples.map(s => s.view.split('-')[0])).size;
      const samples = form.samples.map(({view, date, u, v, expected, error}) => {
        const image = views.get(view);
        if (!/^street\/[\w/-]+\.jpg$/.test(image)) throw Error('Missing local street frame');
        return { image, date, u, v, expected, error };
      });
      return { ...form, samples, rect, stations, placed: placed.includes(key) };
    }).sort((a,b) => b.rect[1]-a.rect[1] || a.rect[0]-b.rect[0]);
    const data = JSON.stringify({ origin, entries }).replaceAll('<', '\\u003c');
    const template = readFileSync('scripts/street-review.html', 'utf8');
    writeFileSync('review/street-forms.html', template.replace('/*SURVEY*/', () => data));
    console.log('Local review', entries.length, 'multiple stations in play',
      entries.filter(e => e.placed && e.stations > 1).length);
  }
  if (errors.length) throw errors[0];
} finally {
  await browser.close();
  await server.close();
}
