import { cemeteryGround, cemeteryObjects, outlineMausoleum, outlineStone, placed, rowWithoutStone, stoneByKey as byKey } from './cemetery';
import { cards, setupCards, setupArrival } from './memorial-card';
import { headstones } from './inscription';
import { hasSources } from './obituary-sources';
import grid from '../../world/generated/holy-rosary-tiles.json';
import visitor from './visitor-walk.png';
import { setupDirectory, type Memorial } from './directory';
import { route, walkable } from './route';
import { createHeights } from './heights';
import { oaksLoaded, tree } from './oak-art';
import { ground, trees, treeShadows, treeUndergrowth } from './scenery';

function visibleTrees(left: number, top: number, width: number, height: number) {
  return trees.filter(t => t.x > left - 200 && t.x < left + width + 200 &&
    t.y > top - 50 && t.y < top + height + 170);
}

// Coordinates are in grid cells; a small foot box prevents crossing blocked corners.
export function createWalk(canvas: HTMLCanvasElement, startWide = false) {
  const ctx = canvas.getContext('2d')!;
  const image = new Image();
  image.src = visitor;
  let x = grid.spawn[0] + .5, y = grid.spawn[1] + .5;
  const heights = createHeights();
  let active: false | 'rosary' | 'heights' = false;
  let previous = 0, pending = 0;
  const held = new Map<string, string>();
  const cell = 16;
  const overview = (Math.max(grid.width, grid.height) + 4) * cell;
  function cameraOrigin() {
    const fixed = canvas.width === overview;
    const cx = fixed ? grid.width * cell / 2 : Math.round(x * cell);
    const cy = fixed ? grid.height * cell / 2 : Math.round(y * cell);
    return [cx - canvas.width / 2, cy - canvas.height / 2];
  }
  // The stone whose card is open, or the one chosen with Walk here, and the
  // stone under the pointer or finger before its card opens.
  let highlighted = '', hovered = '';
  const closeCard = setupCards(canvas, () => active === 'rosary'
    ? cameraOrigin() : undefined,
    (entry, marker) => {
      stopWalking();
      arrival.show(entry, marker, () => visit({entry, name: entry.text, marker, stop: placed(marker).map(n => n/cell)}));
    },
    marker => walkToStone(marker),
    key => {
      highlighted = key;
      wake();
    },
    key => {
      if (hovered === key) return;
      hovered = key;
      wake();
    });
  const out = document.querySelector<HTMLButtonElement>('#zoom-out')!;
  const closer = document.querySelector<HTMLButtonElement>('#zoom-in')!;
  const scale = document.querySelector<HTMLElement>('#scale')!;
  // Change the visible world span. Coordinates, speed and the active route
  // stay in walking cells so zooming never moves the visitor.
  // Arrive at 320. The two closer spans enlarge the stones and the visitor.
  const spans = [160, 240, 320, 480, 640, 960, overview];
  const walking = spans.indexOf(320);
  // Show the surrounding rows on a direct visit, even at the open crossroads.
  let level = spans.indexOf(startWide ? 640 : 320);
  function zoom(delta: number) {
    closeCard();
    if (active !== 'rosary') return;
    level = Math.max(0, Math.min(spans.length-1, level+delta));
    if (canvas.width !== spans[level]) canvas.width = canvas.height = spans[level];
    out.disabled = level === spans.length-1;
    closer.disabled = level === 0;
    const metres = spans[level] / cell * grid.cell_metres;
    scale.textContent = (canvas.width === overview ? 'Full cemetery' : 'Walking view') + ' · ' + metres + ' m across';
    wake();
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
  const status = document.querySelector<HTMLOutputElement>('#visit-status')!;
  const arrival = setupArrival();
  let arrived = false;
  let destination: Memorial | undefined;
  function stopVisit() {
    arrival.dialog.close();
    arrived = false;
    destination = undefined;
    status.value = '';
  }
  function stopWalking() {
    held.clear();
    if (arrival.dialog.open) return;
    path = [];
    stopVisit();
    wake();
  }
  const directory = setupDirectory(cards, arrival.show, () => {
    stopWalking();
    return [x,y];
  }, visit);
  // Leave the east-end carving and the highlighted slab visible to the right
  // of the visitor, whether walking here or opening a direct link. Markers
  // are stone keys; the straightened rows may draw the stone elsewhere.
  function viewingPoint(marker: number[]): [number, number] | undefined {
    const [px,py] = placed(marker);
    const u = (px - 24) / cell, v = py / cell;
    if (walkable(u,v)) return [u,v];
  }
  function visit(person: Memorial) {
    const [u,v] = (person.entry.inscription && viewingPoint(person.marker)) ?? person.stop;
    // Search beyond the viewport with room to detour around rows.
    const span = Math.max(640, 32 * (Math.max(Math.abs(x-u), Math.abs(y-v)) + 12));
    path = route(x,y,u,v,span);
    const [endX,endY] = path[0] ?? [x,y];
    if (Math.hypot(endX-u,endY-v) > 1.5) {
      path = [];
      status.value = 'No clear route from here';
      return;
    }
    destination = person;
    wake();
  }
  // Try the closest clear ground around the stone first; give up after a
  // few rings rather than flooding the whole cemetery for every candidate.
  function walkToStone(marker: number[]) {
    if (active !== 'rosary') return;
    stopVisit();
    const key = marker.join(',');
    const [px, py] = placed(marker);
    let attempts = 0;
    for (let radius = 12; radius <= 64 && attempts < 4; radius += 6) {
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8;
        const u = (px + radius * Math.sin(angle)) / cell, v = (py + radius * Math.cos(angle)) / cell;
        if (!walkable(u, v)) continue;
        attempts++;
        const span = Math.max(640, 32 * (Math.max(Math.abs(x-u), Math.abs(y-v)) + 12));
        const next = route(x, y, u, v, span);
        if (next.length || Math.hypot(x-u, y-v) < .25) {
          path = next;
          highlighted = key;
          wake();
          return;
        }
        break;
      }
    }
    status.value = 'No clear route from here';
  }
  canvas.addEventListener('click', event => {
    if (active !== 'rosary') return;
    stopVisit();
    const [left, top] = cameraOrigin();
    const u = (left + event.offsetX / canvas.clientWidth * canvas.width) / cell;
    const v = (top + event.offsetY / canvas.clientHeight * canvas.height) / cell;
    // The visitor may be on the opposite edge of the overview. Close views
    // keep the walking view's room to detour around rows.
    const span = canvas.width === overview
      ? Math.max(640, 32 * (Math.max(Math.abs(x-u), Math.abs(y-v)) + 12))
      : Math.max(spans[walking], canvas.width);
    path = route(x,y,u,v,span);
    wake();
  });
  function wake() {
    if (!active || pending) return;
    previous = performance.now();
    pending = requestAnimationFrame(frame);
  }
  function frame(now: number) {
    pending = 0;
    if (!active) return;
    const dt = Math.max(0, Math.min((now - previous) / 1000, .05)); previous = now;
    let dx = 0, dy = 0;
    for (const direction of held.values()) {
      if (direction === 'right') dx = 1;
      if (direction === 'left') dx = -1;
      if (direction === 'down') dy = 1;
      if (direction === 'up') dy = -1;
    }
    // Use input signs for facing, actual travel for the stride.
    if (dx && dy) facing = (dy > 0 ? 4 : 6) + (dx > 0 ? 1 : 0);
    else if (dx) facing = dx < 0 ? 1 : 2;
    else if (dy) facing = dy < 0 ? 3 : 0;
    const length = Math.hypot(dx, dy) || 1;
    dx *= 3 * dt / length; dy *= 3 * dt / length;
    if (active === 'heights') heights(ctx, dx * cell, dy * cell, drawVisitor);
    else {
      const moved = rosary(dx, dy, 3*dt);
      // Paint the resting pose once after the last step, including tap routes.
      if (!held.size && !path.length && !moved && image.complete && oaksLoaded()) return;
    }
    pending = requestAnimationFrame(frame);
  }
  // Sheet rows face S, W, E, N, SW, SE, NW, NE. Advance after collision.
  const directions = { rosary: 0, heights: 0 };
  let facing = 0, distance = 0;
  function drawVisitor(px: number, py: number, dx: number, dy: number) {
    const moved = Math.hypot(dx, dy);
    if (moved) {
      distance = (distance + moved) % 20;
    } else {
      distance = 0;
    }
    const pose = moved ? (1 + Math.floor(distance / 5)) % 4 : 0;
    ctx.fillStyle = '#496c43'; ctx.fillRect(px - 7, py - 2, 14, 4);
    if (image.complete && image.naturalWidth) ctx.drawImage(image, pose * 24, facing * 32, 24, 32, px - 12, py - 32, 24, 32);
  }
  // Cache world-aligned sections so scrolling only paints newly exposed ground.
  // The gutter lets grass and lane edges extend past the last cell in a section.
  const size = 320, gutter = 4;
  const sections = new Map<string, HTMLCanvasElement>();
  function groundSection(left: number, top: number) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = size + 2*gutter;
    const surface = tile.getContext('2d')!;
    ground(surface, left, top, tile.width, tile.height);
    const nearby = visibleTrees(left, top, tile.width, tile.height);
    if (nearby.length) {
      treeUndergrowth(surface, nearby, left, top);
      treeShadows(surface, nearby, left, top);
    }
    surface.fillStyle = '#d57840';
    surface.fillRect((grid.spawn[0]+.5)*cell-left-3, (grid.spawn[1]+.5)*cell-top-3, 6, 6);
    cemeteryGround(surface, left, top);
    return tile;
  }
  function drawGround(left: number, top: number) {
    // Cache every visible section while walking in the fixed overview.
    const limit = canvas.width === overview ? (Math.ceil(overview / size) + 1) ** 2 : 20;
    for (let y = Math.floor(top/size)*size; y < top+canvas.height; y += size) {
      for (let x = Math.floor(left/size)*size; x < left+canvas.width; x += size) {
        const key = x + ',' + y;
        const tile = sections.get(key) ?? groundSection(x-gutter, y-gutter);
        sections.delete(key);
        sections.set(key, tile);
        if (sections.size > limit) sections.delete(sections.keys().next().value!);
        ctx.drawImage(tile, gutter, gutter, size, size, x-left, y-top, size, size);
      }
    }
  }
  function rosary(dx: number, dy: number, budget: number) {
    const oldX = x, oldY = y;
    if (held.size) { path = []; highlighted = ''; if (status.value) stopVisit(); }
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
    if (!held.size && (x !== oldX || y !== oldY)) {
      const angle = Math.atan2(y - oldY, x - oldX);
      facing = [2, 5, 0, 4, 1, 6, 3, 7][(Math.round(angle / (Math.PI / 4)) + 8) % 8];
    }
    if (destination?.entry.inscription && !path.length) facing = 2;
    const [left, top] = cameraOrigin();
    ctx.imageSmoothingEnabled = false;
    drawGround(left, top);
    const objects = visibleTrees(left, top, canvas.width, canvas.height).map(t => ({
      depth: t.y, draw: () => tree(ctx, t.x - left, t.y - top, Math.round((t.x + t.y) / cell)),
    }));
    // Enlarge brass plates once the view packs more than one walking pixel
    // into a screen pixel, so they stay a few screen pixels wide.
    cemeteryObjects(ctx, left, top, objects, canvas.width > canvas.clientWidth ? 2 : 1);
    if (path.length) {
      ctx.fillStyle = '#fff1aa';
      for (let i=0; i<path.length; i+=5) {
        ctx.fillRect(Math.round(path[i][0]*cell-left)-1,Math.round(path[i][1]*cell-top)-1,3,3);
      }
    }
    objects.push({ depth: y * cell, draw: () => drawVisitor(Math.round(x*cell)-left, Math.round(y*cell)-top, (x-oldX)*cell, (y-oldY)*cell) });
    objects.sort((a, b) => a.depth - b.depth).forEach(object => object.draw());
    const pointed = hovered !== highlighted && byKey.get(hovered);
    if (pointed) outlineStone(ctx, pointed, left, top, '#eaf6ff');
    else if (hovered !== highlighted) outlineMausoleum(ctx, hovered, left, top, '#eaf6ff');
    const marked = highlighted && byKey.get(highlighted);
    if (marked) outlineStone(ctx, marked, left, top);
    else if (highlighted) outlineMausoleum(ctx, highlighted, left, top);
    if (destination) {
      const [px,py] = placed(destination.marker);
      const radius = Math.max(destination.entry.inscription ? 17 : 12, canvas.width / 40);
      ctx.save();
      ctx.beginPath();
      ctx.arc(px-left,py-top,radius,0,Math.PI*2);
      ctx.lineWidth = radius/4;
      ctx.strokeStyle = '#171532';
      ctx.stroke();
      ctx.lineWidth = radius/7;
      ctx.strokeStyle = '#ffcd60';
      ctx.stroke();
      ctx.restore();
      const message = (path.length ? 'Walking to ' : 'Near ') + destination.name;
      if (status.value !== message) status.value = message;
      if (!path.length && !arrived) {
        arrived = true;
        if (destination.entry.inscription || hasSources(destination.entry) ||
            (destination.entry.findagrave && rowWithoutStone(destination.marker.join(','))) ||
            headstones[destination.marker.join(',')]) {
          closeCard();
          arrival.show(destination.entry, destination.marker);
        }
      }
    }
    if (canvas.width === overview) {
      // Keep the pointer above the visitor and distinct from the gold destination ring.
      const px = Math.round(x * cell) - left;
      const py = Math.round(y * cell) - top - 40;
      const unit = Math.round(overview / 180);
      function stripe(row: number, halfWidth: number, color: string) {
        ctx.fillStyle = color;
        ctx.fillRect(px - halfWidth * unit, py - row * unit, 2 * halfWidth * unit, unit);
      }
      for (let row = 1; row <= 7; row++) {
        stripe(row, Math.min(row, 6), '#171532');
        if (row >= 3 && row <= 6) stripe(row, row - 2, row === 6 ? '#edffff' : '#22eaff');
      }
    }
    if (x !== oldX || y !== oldY) closeCard();
    return x !== oldX || y !== oldY;
  }
  const keys: Record<string, string> = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  };
  document.addEventListener('keydown', e => {
    if (document.querySelector("dialog[open]")) return;
    if (active === 'rosary' && !e.ctrlKey && !e.metaKey && !e.altKey &&
        ['-', '+', '=', '0'].includes(e.key)) {
      e.preventDefault();
      if (!e.repeat) zoom(e.key === '0' ? walking-level : e.key === '-' ? 1 : -1);
      return;
    }
    const direction = keys[e.code];
    if (!active || !direction || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) {
      held.set(e.code, direction);
      wake();
    }
  });
  document.addEventListener('keyup', e => held.delete(e.code));
  window.addEventListener('blur', stopWalking);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopWalking(); });
  document.querySelectorAll<HTMLButtonElement>('[data-direction]').forEach(button => {
    button.addEventListener('pointerdown', e => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      held.set('touch' + e.pointerId, button.dataset.direction!);
      wake();
    });
    const release = (e: PointerEvent) => held.delete('touch' + e.pointerId);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  });
  function focusStone(key: string, index: number) {
    const stone = byKey.get(key);
    if (!stone) return;
    const marker = key.split(',').map(Number);
    const entries = cards[key] ?? [];
    const entry = entries[index] ?? (entries.length === 1 ? entries[0] : undefined);
    const name = entry?.matches[0]?.name || entry?.text || entries.map(e => e.text).join(' · ') || 'Stone ' + key;
    const preferred = entry?.inscription && viewingPoint(marker);
    // Place the visitor on clear ground beside the marker, keeping the ring visible.
    for (let radius = 12; radius <= 96; radius += 4) {
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8;
        const u = preferred?.[0] ?? (stone.x + radius * Math.sin(angle)) / cell;
        const v = preferred?.[1] ?? (stone.y + radius * Math.cos(angle)) / cell;
        if (!walkable(u, v)) continue;
        x = u;
        y = v;
        zoom(walking-level);
        destination = { marker, name, stop: [x,y], entry: entry ?? { text: name, reported: false, matches: [] } };
        arrived = true;
        return;
      }
    }
    status.value = 'No clear ground near this stone';
  }

  return (scene: typeof active, stone?: string, index = NaN) => {
    held.clear();
    path = [];
    stopVisit();
    directory.dialog.close();
    directory.button.hidden = scene !== 'rosary' || !Object.keys(cards).length;
    if (active === scene && !stone) { wake(); return; }
    if (active) directions[active] = facing;
    closeCard();
    active = scene;
    facing = scene ? directions[scene] : 0;
    distance = 0;
    cancelAnimationFrame(pending);
    pending = 0;
    if (!scene) return;
    const home = scene === 'heights';
    out.hidden = closer.hidden = home;
    if (home) canvas.width = canvas.height = 384;
    else {
      zoom(0);
      if (stone) focusStone(stone, index);
    }
    canvas.setAttribute('aria-label', home
      ? 'Coastal Heights yard with a red brick house and a maroon Buick in the carport'
      : 'Walking view of Holy Rosary Cemetery');
    wake();
  };
}
