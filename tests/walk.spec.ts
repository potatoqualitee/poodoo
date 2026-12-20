import { writeFileSync } from 'node:fs';
import { route, walkable } from '../game/src/route';
import { clearOfMemorials, fixtures, markerPosition, placed as drawnAt, roadsideCross, stoneByKey, stones, walkwayCross } from '../game/src/cemetery';
import corrections from '../world/holy-rosary-corrections.json' with { type: 'json' };
import { headstones } from '../game/src/inscription';
import alignment from '../world/holy-rosary-alignment.json' with { type: 'json' };
import { expect, test, type Page } from '@playwright/test';
import { canStand } from '../game/src/collision';
import grid from '../world/generated/holy-rosary-tiles.json' with { type: 'json' };
import { clearOfTrees, onLane, trees } from '../game/src/scenery';

test('collision checks the full footprint against boundaries and obstacles', () => {
  expect(canStand(grid, grid.spawn[0] + .5, grid.spawn[1] + .5)).toBe(true);
  expect(canStand(grid, -.1, 0)).toBe(false);
  const row = grid.obstacles.findIndex(line => line.includes(1));
  const col = grid.obstacles[row].indexOf(1);
  expect(canStand(grid, col + .5, row + .5)).toBe(false);
  const example = { width: 3, height: 2, terrain: [[1, 1, 1], [1, 1, 1]], obstacles: [[0, 0, 1], [0, 0, 0]] };
  expect(canStand(example, 1.79, .5)).toBe(false);
  expect(canStand(example, 1.5, .5)).toBe(true);
});

test('mapped trunks block feet while leaving lanes clear', () => {
  expect(trees.length).toBeGreaterThan(0);
  for (const tree of trees) {
    expect(clearOfTrees(tree.x / 16, tree.y / 16)).toBe(false);
    const col = Math.floor(tree.x / 16), row = Math.floor(tree.y / 16);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      expect(grid.paths[row + dy][col + dx]).toBe(0);
    }
  }
  expect(clearOfTrees(grid.spawn[0] + .5, grid.spawn[1] + .5)).toBe(true);
});

// Start beside a stone near a mapped tree, then walk behind the trunk and out.
test('walk around a mapped tree', async ({ page }, testInfo) => {
  const placed = (stone: { x: number, y: number }) => {
    for (let radius = 12; radius <= 96; radius += 4) for (let i = 0; i < 16; i++) {
      const u = (stone.x + radius * Math.sin(i * Math.PI / 8)) / 16, v = (stone.y + radius * Math.cos(i * Math.PI / 8)) / 16;
      if (walkable(u, v)) return [u, v];
    }
  };
  const clearOfStones = (px: number, py: number) => stones.every(s => Math.hypot(s.x - px, s.y - py) > 40);
  let plan: { key: string, start: number[], behind: number[], past: number[] } | undefined;
  // Step out below a trunk where no other crown reaches over the visitor.
  const underCrown = (px: number, py: number, own: typeof trees[number]) =>
    trees.some(t => t !== own && Math.abs(t.x - px) < 90 && t.y > py && t.y - py < 160);
  for (const tree of [...trees].sort((a, b) => b.y - a.y)) {
    const behind = [tree.x / 16, (tree.y - 14) / 16], past = [tree.x / 16, (tree.y + 24) / 16];
    if (underCrown(tree.x, tree.y + 24, tree)) continue;
    if (!walkable(behind[0], behind[1]) || !walkable(past[0], past[1])) continue;
    if (!clearOfStones(tree.x, tree.y - 14) || !clearOfStones(tree.x, tree.y + 24)) continue;
    // The lawn around the trees is open: start from the nearest stone and use
    // the overview, where a tap routes across the whole cemetery.
    const stone = [...stones].sort((a, b) => Math.hypot(a.x - tree.x, a.y - tree.y) - Math.hypot(b.x - tree.x, b.y - tree.y))[0];
    const start = placed(stone);
    const span = start && Math.max(640, 32 * (Math.max(Math.abs(start[0] - behind[0]), Math.abs(start[1] - behind[1])) + 12));
    if (start && route(start[0], start[1], behind[0], behind[1], span).length) {
      plan = { key: stone.key, start, behind, past };
      break;
    }
  }
  expect(plan).toBeTruthy();
  const { key, start, behind, past } = plan!;
  await page.goto('/#holy-rosary/' + key);
  const canvas = page.locator('#walk-canvas');
  await canvas.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.locator('dialog[open]').evaluateAll(dialogs => dialogs.forEach(d => (d as HTMLDialogElement).close()));
  const overview = (Math.max(grid.width, grid.height) + 4) * 16;
  for (let i = 0; i < 8 && Number(await canvas.getAttribute('width')) < overview; i++) {
    await page.locator('#zoom-out').click();
    await page.waitForTimeout(150);
  }
  expect(Number(await canvas.getAttribute('width'))).toBe(overview);
  // The overview camera is fixed on the middle of the grounds.
  const left = grid.width * 8 - overview / 2, top = grid.height * 8 - overview / 2;
  const walkTo = async (to: number[]) => {
    // Map through the content box: the border alone spans many overview pixels on a phone.
    const point = await canvas.evaluate((el, [u, v]) => {
      const c = el as HTMLCanvasElement, rect = c.getBoundingClientRect();
      return { x: rect.left + c.clientLeft + c.clientWidth * u / c.width, y: rect.top + c.clientTop + c.clientHeight * v / c.height };
    }, [to[0] * 16 - left, to[1] * 16 - top]);
    await page.mouse.click(point.x, point.y);
    // Wait until the visitor stops and the frame settles.
    let last = '';
    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(250);
      const now = await canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
      if (now === last) break;
      last = now;
    }
    await page.locator('dialog[open]').evaluateAll(dialogs => dialogs.forEach(d => (d as HTMLDialogElement).close()));
  };
  // Colors over the visitor's legs and body, just above the feet. A phone tap
  // in the overview lands within a few canvas pixels, so allow some slack.
  const visitorColors = (at: number[], slack = 0) => canvas.evaluate((el, [x, y, d]) => {
    const data = (el as HTMLCanvasElement).getContext('2d')!.getImageData(x - 8 - d, y - 20 - d, 16 + 2 * d, 20 + 2 * d).data;
    return Array.from({ length: data.length / 4 }, (_, i) => `${data[i * 4]},${data[i * 4 + 1]},${data[i * 4 + 2]}`);
  }, [Math.round(at[0] * 16 - left), Math.round(at[1] * 16 - top), slack]);
  await walkTo(behind);
  await page.screenshot({ path: testInfo.outputPath('walking-behind-tree.png') });
  const behindShot = await canvas.screenshot();
  // The trunk is painted over the visitor.
  const hidden = await visitorColors(behind);
  expect(hidden.filter(color => { const [r, g, b] = color.split(',').map(Number); return r > 80 && r > g * 1.25 && g > b; }).length).toBeGreaterThan(10);
  expect(hidden.filter(color => color === '232,180,111')).toHaveLength(0);
  await walkTo(past);
  expect((await canvas.screenshot()).equals(behindShot)).toBe(false);
  const crop = await canvas.evaluate((el, [x, y]) => {
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    c.getContext('2d')!.drawImage(el as HTMLCanvasElement, x - 80, y - 120, 160, 160, 0, 0, 160, 160);
    return c.toDataURL();
  }, [Math.round(past[0] * 16 - left), Math.round(past[1] * 16 - top)]);
  writeFileSync(testInfo.outputPath('walking-past-tree-crop.png'), Buffer.from(crop.split(',')[1], 'base64'));
  expect((await visitorColors(past, 4)).filter(color => color === '232,180,111').length).toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath('walking-past-tree.png') });
});

async function openWalk(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore map' }).click();
  await page.getByRole('button', { name: 'Walk Holy Rosary' }).click();
  await page.evaluate(() => document.fonts.ready);
  // Check before element screenshots and input actions can scroll the page.
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toBeInViewport({ ratio: 1 });
  for (const direction of ['north', 'west', 'south', 'east']) {
    const button = page.getByRole('button', { name: 'Walk ' + direction });
    await expect(button).toBeInViewport({ ratio: 1 });
    expect(await button.evaluate(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    })).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  return canvas;
}

test('the title shortcut and the shared link both open the walk', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', {name: 'Walk the cemetery'}).click();
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toHaveAttribute('width', '640');
  await expect(page).toHaveURL(/#holy-rosary$/);
  await page.reload();
  await expect(canvas).toBeVisible();
  await expect(page.locator('#scale')).toContainText('80 m across');
  await expect(page.locator('#walk')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Town map' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.locator('#map canvas')).toBeVisible();
});

test('zoom keeps the visitor in place and the walk controls available', async ({ page }, info) => {
  const canvas = await openWalk(page);
  const frame = () => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  await page.waitForTimeout(300);
  const entrance = await frame();
  const out = page.getByRole('button', {name: 'Zoom out'});
  const closer = page.getByRole('button', {name: 'Zoom in'});
  // Closer views enlarge the stones and the visitor without moving them.
  for (const metres of [30, 20]) {
    if (info.project.name.endsWith('mobile')) await closer.tap();
    else if (metres === 30) await page.keyboard.press('+');
    else {
      await canvas.hover();
      await page.mouse.wheel(0, -100);
    }
    await expect(canvas).toHaveAttribute('width', String(metres*8));
    await expect(page.locator('#scale')).toContainText(metres + ' m across');
  }
  await expect(closer).toBeDisabled();
  await page.screenshot({path: info.outputPath('walking-closest.png')});
  await page.keyboard.press('0');
  await expect(canvas).toHaveAttribute('width', '320');
  await expect.poll(async () => (await frame()) === entrance).toBe(true);
  for (const metres of [60, 80, 120]) {
    if (info.project.name.endsWith('mobile')) await out.tap();
    else if (metres === 60) await out.click();
    else if (metres === 80) await page.keyboard.press('-');
    else {
      // One flick zooms one step: wheel events within 180 ms are ignored.
      await page.waitForTimeout(200);
      await canvas.hover();
      await page.mouse.wheel(0, 100);
    }
    await expect(canvas).toHaveAttribute('width', String(metres*8));
    await expect(page.locator('#scale')).toContainText(metres + ' m across');
  }
  await out.click();
  const width = (Math.max(grid.width, grid.height) + 4) * 16;
  await expect(canvas).toHaveAttribute('width', String(width));
  await expect(page.locator('#scale')).toContainText('Full cemetery');
  // Both outermost terrain columns must be visible at their world positions.
  await expect.poll(() => canvas.evaluate((el, grid) => {
    const view = el as HTMLCanvasElement;
    const ctx = view.getContext('2d')!;
    const pixel = (x: number, y: number) => ctx.getImageData(x,y,1,1).data.join();
    return [1, grid.width - 2].every(col => {
      const row = grid.terrain.findIndex(line => line[col]);
      return pixel(view.width/2 + (col+.5-grid.width/2)*16,
        view.height/2 + (row+.5-grid.height/2)*16) !== pixel(0,0);
    });
  }, grid)).toBe(true);
  await expect(out).toBeDisabled();
  await expect(canvas).toBeInViewport({ratio: 1});
  await page.screenshot({path: info.outputPath('walking-zoomed.png')});
  const pointerAtSpawn = () => canvas.evaluate((el, grid) => {
    const view = el as HTMLCanvasElement;
    const x = view.width/2 + (grid.spawn[0]+.5-grid.width/2)*16;
    const y = view.height/2 + (grid.spawn[1]+.5-grid.height/2)*16;
    return view.getContext('2d')!.getImageData(x,y-112,1,1).data.join();
  }, grid);
  expect(await pointerAtSpawn()).toBe('34,234,255,255');
  await closer.click();
  await expect(canvas).toHaveAttribute('width', '960');
  await page.keyboard.press('0');
  await expect.poll(async () => (await frame()) === entrance).toBe(true);
});

test('walking fits smaller screens in both orientations', async ({ page }, testInfo) => {
  const sizes = testInfo.project.name === 'mobile'
    ? [[320, 568], [568, 320], [375, 667], [667, 375]]
    : [[1024, 768], [768, 1024]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await openWalk(page);
    await page.screenshot({ path: testInfo.outputPath(`walking-${width}x${height}.png`) });
  }
});

test('walk controls move the camera and release cleanly', async ({ page }, testInfo) => {
  const canvas = await openWalk(page);
  await page.screenshot({ path: testInfo.outputPath('walking-initial.png') });
  await page.waitForTimeout(250);
  const start = await canvas.screenshot();
  const pixels = () => canvas.evaluate(el => Array.from((el as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, 320, 320).data));
  const startPixels = await pixels();
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(700);
  await page.keyboard.up('ArrowLeft');
  await page.waitForTimeout(100);
  const moved = await canvas.screenshot();
  const movedPixels = await pixels();
  expect(moved.equals(start)).toBe(false);
  await page.waitForTimeout(250);
  expect((await canvas.screenshot()).equals(moved)).toBe(true);
  const right = page.getByRole('button', { name: 'Walk east' });
  const box = (await right.boundingBox())!;
  if (testInfo.project.name === 'mobile') {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    await page.waitForTimeout(700);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
  }
  await page.waitForTimeout(100);
  expect((await canvas.screenshot()).equals(moved)).toBe(false);
  const returnedPixels = await pixels();
  const differences = (a: number[], b: number[]) => a.reduce((count, value, i) => count + Number(value !== b[i]), 0);
  expect(differences(startPixels, returnedPixels)).toBeLessThan(differences(startPixels, movedPixels));
  await page.screenshot({ path: testInfo.outputPath('walking.png') });
  await page.getByRole('button', { name: 'Town map' }).click();
  await expect(page.getByText('2.8 km across')).toBeVisible();
  await page.getByRole('button', { name: 'Back to title' }).click();
  await expect(page.getByRole('button', { name: 'Explore map' })).toBeVisible();
});

// Once a view packs more than one walking pixel into a screen pixel, named
// stones carry a plate twice as wide so they can still be found.
test('wider views enlarge the brass plates on named stones', async ({ page }) => {
  await page.goto('/#holy-rosary');
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toBeVisible();
  const widest = () => canvas.evaluate((el: HTMLCanvasElement) => {
    const {data, width, height} = el.getContext('2d')!.getImageData(0, 0, el.width, el.height);
    let best = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0, run = 0; x < width; x++) {
        const i = (y*width + x)*4;
        run = data[i] === 0xd9 && data[i+1] === 0xa4 && data[i+2] === 0x41 ? run+1 : 0;
        best = Math.max(best, run);
      }
    }
    return best;
  });
  const packed = () => canvas.evaluate((el: HTMLCanvasElement) => el.width > el.clientWidth);
  for (let i = 0; i < 4 && await packed(); i++) await page.keyboard.press('+');
  expect(await packed()).toBe(false);
  await expect.poll(widest).toBe(4);
  for (let i = 0; i < 4 && !await packed(); i++) await page.keyboard.press('-');
  expect(await packed()).toBe(true);
  await expect.poll(widest).toBe(8);
});

test('reviewed markers stay on their slab and off the northeast walks', () => {
  const walks = corrections.walks.filter(([x,y,u]) => x === u && y > 900)
    .map(([x]) => Math.round((x - grid.origin_northwest_m[0]) * 16 / grid.cell_metres));
  expect(walks).toHaveLength(6);
  for (const key of Object.keys(corrections.headstones.moved)) {
    const stone = stoneByKey.get(key)!;
    expect(headstones[key], key).toBeTruthy();
    const nearest = walks.reduce((a,b) => Math.abs(a-stone.x) < Math.abs(b-stone.x) ? a : b);
    expect(Math.abs(stone.x-nearest), key).toBeGreaterThanOrEqual(stone.length/2 + 5);
    expect(markerPosition(stone), key).toBe(nearest < stone.x ? 'E' : 'W');
  }
  expect(markerPosition(stoneByKey.get('1468,1256')!)).toBe('center');
});

test('the published walk includes individual memorials without private survey records', () => {
  const forms = stones.flatMap(s => s.form ? [s.form] : []);
  // 3,062 published stones, less 15 single stones the 2023 aerial shows as
  // lawn and 80 plain boxes straddling narrow walks it shows clear, plus 107
  // older-block slabs it shows that the scene lacked.
  expect(stones).toHaveLength(3074);
  expect(forms).toHaveLength(446);
  expect(forms.filter(f => f.marker === 'cross')).toHaveLength(20);
  expect(forms.filter(f => f.flowers)).toHaveLength(111);
  expect(forms.filter(f => f.standing)).toHaveLength(22);
  const measured = stones.filter(s => s.survey);
  expect(measured).toHaveLength(1217);
  expect(measured.every(s => !s.form && s.survey!.height >= .11 && s.survey!.height <= 1.55)).toBe(true);
  expect(measured.filter(s => s.survey!.endRise)).toHaveLength(9);
  const allowed = new Set(['height','marker','markerHeight','dark','flowers','flowerOffset','standing','end']);
  expect(forms.every(f => Object.keys(f).every(k => allowed.has(k)))).toBe(true);
  expect(roadsideCross).toBeTruthy();
  expect(walkable(roadsideCross!.x/16, roadsideCross!.y/16)).toBe(false);
});

// Straightened rows redraw stones in their aerial columns. Each keeps its
// original key, so names, carvings, heights and links still find it.
test('straightened stones keep their keys and stay clear of each other', () => {
  const entries = Object.entries(alignment.stones as Record<string, number[]>);
  expect(entries.length).toBeGreaterThan(2500);
  for (const [key, [x, y, length, width]] of entries) {
    const stone = stoneByKey.get(key)!;
    expect(stone, key).toBeTruthy();
    expect([stone.x, stone.y, stone.length, stone.width, stone.angle]).toEqual([x, y, length, width, 0]);
    const [kx, ky] = key.split(',').map(Number);
    expect(drawnAt([kx, ky])).toEqual([x, y]);
    // Most move well under a metre. A stone whose estimate sat on walk
    // concrete the aerial shows clear takes a free row in the nearest
    // column, which beside the central walk is about 4 m away.
    expect(Math.hypot(x - kx, y - ky), key).toBeLessThanOrEqual(34);
  }
  expect(stoneByKey.size).toBe(stones.length);
  const moved = new Set(entries.map(([key]) => key));
  const box = (s: typeof stones[number]) => [s.x - s.length/2, s.y - s.width/2, s.x + s.length/2, s.y + s.width/2];
  for (const a of stones) {
    if (!moved.has(a.key)) continue;
    const [l, t, r, b] = box(a);
    for (const other of stones) {
      if (other === a || Math.abs(other.x - a.x) > 40 || Math.abs(other.y - a.y) > 30) continue;
      const [l2, t2, r2, b2] = box(other);
      expect(l < r2 && l2 < r && t < b2 && t2 < b, a.key + ' overlaps ' + other.key).toBe(false);
    }
  }
});

// The drawn lane verge stops at the stones beside it instead of running under them.
test('no stone stands on a drawn lane', () => {
  const onIt = stones.filter(s => {
    for (let y = Math.ceil(s.y - s.width/2); y < s.y + s.width/2; y++) {
      for (let x = Math.ceil(s.x - s.length/2); x < s.x + s.length/2; x++) if (onLane(x, y)) return true;
    }
    return false;
  });
  expect(onIt.map(s => s.key)).toEqual([]);
});

test('the flag, paired monument and section boards leave room for visitors', () => {
  expect(fixtures.length).toBeGreaterThan(2);
  for (const {x,y} of fixtures) {
    expect(walkable(x/16,y/16)).toBe(false);
    expect([[16,0],[-16,0],[0,12],[0,-12]].some(([dx,dy]) =>
      walkable((x+dx)/16,(y+dy)/16)), [x,y].join(',')).toBe(true);
  }
});

test('the central walk passes around the cross in both directions', () => {
  const x = walkwayCross.x/16, y = walkwayCross.y/16;
  expect(walkable(x,y)).toBe(false);
  for (const sign of [-1,1]) {
    const steps = route(x,y-sign*2,x,y+sign*2);
    expect(steps[0]).toEqual([x,y+sign*2]);
    expect(steps.every(([u,v]) => walkable(u,v))).toBe(true);
  }
});

test('memorials block feet and leave every mapped lane open', () => {
  expect(stones.length).toBeGreaterThan(0);
  expect(stones.every(p => !clearOfMemorials(p.x/16,p.y/16))).toBe(true);
  const blocked: number[][] = [];
  grid.paths.forEach((line,y) => line.forEach((path,x) => {
    if (!path) return;
    for (const d of [-.25, 0, .25]) {
      const u = x+.5+d, v = y+.5;
      if (!clearOfMemorials(u,v) || !clearOfTrees(u,v)) blocked.push([x,y]);
    }
  }));
  expect(blocked).toEqual([]);
});
test('route to a memorial stops beside it and returns along open ground', () => {
  const x = grid.spawn[0]+.5, y = grid.spawn[1]+.5;
  expect(route(x,y,x,y+16,960)[0]).toEqual([x,y+16]);
  const nearest = stones.slice().sort((a,b) =>
    Math.hypot(a.x/16-x,a.y/16-y)-Math.hypot(b.x/16-x,b.y/16-y))[0];
  const u = nearest.x/16, v = nearest.y/16;
  expect(walkable(u,v)).toBe(false);
  const steps = route(x,y,u,v);
  expect(steps.length).toBeGreaterThan(0);
  expect(Math.hypot(steps[0][0]-u,steps[0][1]-v)).toBeLessThan(1.5);
  const back = route(...steps[0],x,y);
  expect(back[0]).toEqual([x,y]);
  let last = [x,y];
  for (const point of [...steps.reverse(), ...back.reverse()]) {
    expect(walkable(...point)).toBe(true);
    expect(Math.hypot(point[0]-last[0],point[1]-last[1])).toBe(.125);
    last = point;
  }
});

test('tap a lane to walk and stop', async ({page}, testInfo) => {
  const canvas = await openWalk(page);
  await page.waitForTimeout(300);
  const before = await canvas.screenshot();
  const bounds = (await canvas.boundingBox())!;
  const point = {position:{x:bounds.width*.35,y:bounds.height*.5}};
  if (testInfo.project.name === 'mobile') await canvas.tap(point);
  else await canvas.click(point);
  await page.waitForTimeout(1500);
  const after = await canvas.screenshot();
  expect(after.equals(before)).toBe(false);
  await page.waitForTimeout(200);
  expect((await canvas.screenshot()).equals(after)).toBe(true);
});

test('the wide walk reuses scenery while moving and stops painting at rest', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#holy-rosary');
  const canvas = page.locator('#walk-canvas');
  await expect(canvas).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.keyboard.press('-');
  await page.clock.runFor(64);
  await expect(canvas).toHaveAttribute('width', '960');
  // Count canvas work instead of timing a particular machine. Include both
  // the offscreen surfaces and the hidden map, which should also go idle.
  const paints = await page.evaluateHandle(() => {
    let count = 0;
    const ctx = CanvasRenderingContext2D.prototype;
    for (const method of ['fillRect', 'drawImage'] as const) {
      Reflect.set(ctx, method, new Proxy(ctx[method], {
        apply(target, receiver, args) {
          count++;
          return Reflect.apply(target, receiver, args);
        },
      }));
    }
    return () => count;
  });
  const frame = () => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  const start = await frame();
  await page.keyboard.down('ArrowDown');
  await page.clock.runFor(160);
  await page.keyboard.up('ArrowDown');
  expect(await frame()).not.toBe(start);
  expect(await paints.evaluate(read => read())).toBeLessThan(15000);
  await page.clock.runFor(64);
  const stopped = await paints.evaluate(read => read());
  await page.clock.runFor(160);
  expect(await paints.evaluate(read => read())).toBe(stopped);
  await page.getByRole('button', { name: 'Town map' }).click();
  await page.clock.runFor(160);
  expect(await paints.evaluate(read => read())).toBeGreaterThan(stopped);
});

test('diagonal facing stays steady and the newest opposite key wins', async ({ page }) => {
  await page.clock.install();
  await openWalk(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#walk-canvas')!;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage = new Proxy(ctx.drawImage, {
      apply(target, receiver, args) {
        if (args.length === 9 && args[3] === 24 && args[4] === 32)
          canvas.dataset.rows += String(args[2] / 32);
        return Reflect.apply(target, receiver, args);
      },
    });
  });
  const check = async (row: number) => {
    const canvas = page.locator('#walk-canvas');
    await canvas.evaluate(el => el.setAttribute('data-rows', ''));
    await page.clock.runFor(240);
    const rows = await canvas.getAttribute('data-rows');
    expect(rows!.length).toBeGreaterThan(5);
    expect(new Set(rows)).toEqual(new Set([String(row)]));
  };
  await page.keyboard.down('w');
  await page.keyboard.down('d');
  await check(7);
  await page.keyboard.down('s');
  await page.keyboard.down('w'); // repeat must not reclaim priority
  await check(5);
  await page.keyboard.up('d');
  await check(0);
  await page.keyboard.up('s');
  await check(3);
  await page.keyboard.up('w');
});

import { hasPhotoAndObituary, surveyDirectory } from '../game/src/directory';

test('photo and obituary must belong to the same match', () => {
  const match = {name: 'Sample', url: ''};
  const entry = {text: 'Sample', reported: true};
  expect(hasPhotoAndObituary({...entry, matches: [
    {...match, photo: 'image', obituary: ' '}, {...match, obituary: 'text'},
  ]})).toBe(false);
  expect(hasPhotoAndObituary({...entry, matches: [
    {...match, photo: 'image', obituary: 'text'},
  ]})).toBe(true);
});

test('survey search uses reported entries and converts marker pixels to cells', () => {
  const people = surveyDirectory({'128,224': [
    {text: 'Example One', reported: true, matches: []}, {text: 'Example Two', reported: false, matches: []},
  ]});
  expect(people).toHaveLength(1);
  expect(people[0]).toMatchObject({name: 'Example One', marker: [128,224], stop: [8,14]});
});

test('find a person, walk there and interrupt a second visit', async ({page}) => {
  await page.goto('/#holy-rosary');
  const find = page.locator('#find-person');
  await expect(page.locator('#walk-canvas')).toBeVisible();
  await expect(find).toBeVisible();
  const search = page.getByRole('searchbox');
  const status = page.locator('#visit-status');
  const results = page.locator('#matches .walk-to');
  await find.click();
  await search.pressSequentially('wasdxyz');
  await expect(page.locator('#matches')).toHaveText('No matching names');
  // Exercise an actual name without copying it to logs or snapshots.
  await search.fill('');
  await results.first().evaluate(button => {
    const input = document.querySelector<HTMLInputElement>('#directory input')!;
    input.value = button.firstChild!.textContent!.slice(8).toUpperCase();
    input.dispatchEvent(new Event('input'));
  });
  await results.first().click();
  await expect.poll(async () => (await status.innerText()).startsWith('Walking to ')).toBe(true);
  await expect.poll(async () => (await status.innerText()).startsWith('Near '), {timeout: 15000}).toBe(true);
  if (await page.locator('#arrival').isVisible()) await page.keyboard.press('Escape');
  await find.click();
  await results.nth(38).click();
  await expect.poll(async () => (await status.innerText()).startsWith('Walking to ')).toBe(true);
  await page.keyboard.down('ArrowLeft');
  await expect(status).toBeEmpty();
  await page.keyboard.up('ArrowLeft');
  await find.click();
  await page.keyboard.press('Escape');
  await expect(find).toBeVisible();
  await expect(search).toBeHidden();
});
