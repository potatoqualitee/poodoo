import { cemetery } from './cemetery';
import grid from '../../world/generated/holy-rosary-tiles.json';
import visitor from '../../art-direction/h3-lane-v03/visitor-24x32.png';
import { route, walkable } from './route';
import { createHeights } from './heights';
import { tree } from './oak-art';
import { fence, fences, ground, trees, treeShadows, treeUndergrowth } from './scenery';

// Coordinates are in grid cells; a small foot box prevents crossing blocked corners.
export function createWalk(canvas: HTMLCanvasElement, startWide = false) {
  const ctx = canvas.getContext('2d')!;
  const image = new Image();
  image.src = visitor;
  let x = grid.spawn[0] + .5, y = grid.spawn[1] + .5;
  const heights = createHeights();
  let active: false | 'rosary' | 'heights' = false;
  let previous = 0, generation = 0;
  const held = new Set<string>();
  const cell = 16;
  const out = document.querySelector<HTMLButtonElement>('#zoom-out')!;
  const closer = document.querySelector<HTMLButtonElement>('#zoom-in')!;
  const scale = document.querySelector<HTMLElement>('#scale')!;
  // Change the visible world span. Coordinates, speed and the active route
  // stay in walking cells so zooming never moves the visitor.
  const spans = [320, 480, 640, 960];
  // Show the surrounding rows on a direct visit, even at the open crossroads.
  let level = startWide ? 2 : 0;
  function zoom(delta: number) {
    if (active !== 'rosary') return;
    level = Math.max(0, Math.min(spans.length-1, level+delta));
    if (canvas.width !== spans[level]) canvas.width = canvas.height = spans[level];
    out.disabled = level === spans.length-1;
    closer.disabled = level === 0;
    const metres = spans[level] / cell * grid.cell_metres;
    scale.textContent = 'Walking view · ' + metres + ' m across';
  }
  out.onclick = () => zoom(1);
  closer.onclick = () => zoom(-1);
  let lastWheel = -Infinity;
  canvas.addEventListener('wheel', event => {
    if (active !== 'rosary' || event.ctrlKey || event.metaKey || !event.deltaY) return;
    event.preventDefault();
    if (event.timeStamp-lastWheel < 180) return;
    lastWheel = event.timeStamp;
    zoom(Math.sign(event.deltaY));
  }, { passive: false });
  let path: ReturnType<typeof route> = [];
  canvas.addEventListener('click', event => {
    if (active !== 'rosary') return;
    const dx = (event.offsetX/canvas.clientWidth-.5)*canvas.width;
    const dy = (event.offsetY/canvas.clientHeight-.5)*canvas.height;
    path = route(x,y,x+dx/cell,y+dy/cell,canvas.width);
  });
  function frame(now: number, token: number) {
    if (!active || token !== generation) return;
    const dt = Math.min((now - previous) / 1000, .05); previous = now;
    let dx = Number(held.has('right')) - Number(held.has('left'));
    let dy = Number(held.has('down')) - Number(held.has('up'));
    const length = Math.hypot(dx, dy) || 1;
    dx *= 3 * dt / length; dy *= 3 * dt / length;
    if (active === 'heights') heights(ctx, dx * cell, dy * cell, drawVisitor);
    else rosary(dx, dy, 3*dt);
    requestAnimationFrame(time => frame(time, token));
  }
  function drawVisitor(px: number, py: number) {
    ctx.fillStyle = '#496c43'; ctx.fillRect(px - 7, py - 2, 14, 4);
    if (image.complete && image.naturalWidth) ctx.drawImage(image, px - 12, py - 32);
  }
  function rosary(dx: number, dy: number, budget: number) {
    if (held.size) path = [];
    if (dx && walkable(x+dx,y)) x += dx;
    if (dy && walkable(x,y+dy)) y += dy;
    while (path.length && budget>0) {
      const [u,v] = path[path.length-1];
      const distance = Math.hypot(u-x,v-y);
      if (distance<=budget) {
        x = u; y = v;
        budget -= distance;
        path.pop();
      } else {
        x += (u-x)*budget/distance;
        y += (v-y)*budget/distance;
        break;
      }
    }
    const left = x * cell - canvas.width / 2, top = y * cell - canvas.height / 2;
    ground(ctx, left, top, canvas.width, canvas.height);
    const visibleTrees = trees.filter(t => t.x > left - 200 && t.x < left + canvas.width + 200 && t.y > top - 50 && t.y < top + canvas.height + 170);
    treeUndergrowth(ctx, visibleTrees, left, top);
    treeShadows(ctx, visibleTrees, left, top);
    ctx.fillStyle = '#d57840';
    ctx.fillRect(Math.round((grid.spawn[0] + .5) * cell - left - 3), Math.round((grid.spawn[1] + .5) * cell - top - 3), 6, 6);
    ctx.imageSmoothingEnabled = false;
    const objects = visibleTrees.map(t => ({ depth: t.y, draw: () => tree(ctx, Math.round(t.x - left), Math.round(t.y - top), Math.round(t.x / cell + t.y / cell)) }));
    cemetery(ctx, left, top, objects);
    for (const f of fences) objects.push({ depth: f.y, draw: () => fence(ctx, f, left, top) });
    if (path.length) {
      ctx.fillStyle = '#fff1aa';
      for (let i=0; i<path.length; i+=5) {
        ctx.fillRect(Math.round(path[i][0]*cell-left)-1,Math.round(path[i][1]*cell-top)-1,3,3);
      }
    }
    objects.push({ depth: y * cell, draw: () => drawVisitor(canvas.width / 2, canvas.height / 2) });
    objects.sort((a, b) => a.depth - b.depth).forEach(object => object.draw());
  }
  const key: Record<string, string> = { ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
  document.addEventListener('keydown', e => {
    if (active === 'rosary' && !e.ctrlKey && !e.metaKey && !e.altKey &&
        ['-', '+', '=', '0'].includes(e.key)) {
      e.preventDefault();
      if (!e.repeat) zoom(e.key === '0' ? -level : e.key === '-' ? 1 : -1);
      return;
    }
    const direction = key[e.key];
    if (active && direction) { e.preventDefault(); held.add(direction); }
  });
  document.addEventListener('keyup', e => { const direction = key[e.key]; if (direction) held.delete(direction); });
  window.addEventListener('blur', () => { held.clear(); path = []; });
  document.querySelectorAll<HTMLButtonElement>('[data-direction]').forEach(button => {
    const direction = button.dataset.direction!;
    button.addEventListener('pointerdown', e => { e.preventDefault(); button.setPointerCapture(e.pointerId); held.add(direction); });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(event, () => held.delete(direction));
  });
  return (scene: typeof active) => {
    held.clear();
    path = [];
    if (active === scene) return;
    active = scene;
    const token = ++generation;
    if (!scene) return;
    const home = scene === 'heights';
    out.hidden = closer.hidden = home;
    if (home) canvas.width = canvas.height = 384;
    else zoom(0);
    canvas.setAttribute('aria-label', home
      ? 'Coastal Heights yard with a red brick house and a maroon Buick in the carport'
      : 'Walking view of Holy Rosary Cemetery');
    previous = performance.now();
    requestAnimationFrame(time => frame(time, token));
  };
}
