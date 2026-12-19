import grid from '../../world/generated/holy-rosary-tiles.json' with { type: 'json' };
import { onRoad } from './road';

const cell = 16;
const hash = (x: number, y: number) => ((x * 73856093 ^ y * 19349663) >>> 0);

// Fictional shade trees, distributed over open ground rather than claimed as map data.
export const trees: { x: number; y: number }[] = [];
for (let row = 4; row < grid.height - 4; row += 7) {
  for (let col = 4; col < grid.width - 4; col += 7) {
    const x = col + hash(col, row) % 3 - 1, y = row + hash(row, col) % 3 - 1;
    const clear = [-1, 0, 1].every(dy => [-1, 0, 1].every(dx =>
      grid.terrain[y + dy][x + dx] && !grid.paths[y + dy][x + dx] && !grid.obstacles[y + dy][x + dx]));
    if (clear && ((x > 155 && hash(x,y) % 5 < 3) || (x === grid.spawn[0] + 7 && y === grid.spawn[1] - 3))) trees.push({ x: (x + .5) * cell, y: (y + .5) * cell });
  }
}

function rect(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
}

// The map records the lane centre, while the illustrated verge extends onto
// walkable terrain. Build a world-anchored 4 px mask so bends stay joined.
// Lanes stop under the asphalt instead of spilling past its far edge.
const patch = 4, patchCols = grid.width * cell / patch, patchRows = grid.height * cell / patch;
const lane = new Uint8Array(patchCols * patchRows);
const paved = grid.paths.map((line, row) => line.map((value, col) =>
  value && onRoad((col + .5) * cell, (row + .5) * cell)));
for (let py = 0; py < patchRows; py++) for (let px = 0; px < patchCols; px++) {
  const col = Math.floor(px / 4), row = Math.floor(py / 4);
  if (!grid.terrain[row]?.[col] || grid.obstacles[row]?.[col]) continue;
  let nearest = Infinity;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (!grid.paths[row + dy]?.[col + dx] || paved[row + dy][col + dx]) continue;
    const cx = (col + dx + .5) * cell, cy = (row + dy + .5) * cell;
    // Distance from the centreline cell's square, with broad irregular shoulders.
    const qx = Math.max(0, Math.abs((px + .5) * patch - cx) - 8);
    const qy = Math.max(0, Math.abs((py + .5) * patch - cy) - 8);
    nearest = Math.min(nearest, Math.hypot(qx, qy));
  }
  const variation = 4 * Math.sin(px / 12) + 3 * Math.sin(py / 15 + px / 27);
  if (nearest < 17 + variation) lane[py * patchCols + px] = 1;
}

export function ground(ctx: CanvasRenderingContext2D, left: number, top: number, width: number, height: number) {
  rect(ctx, '#284e3d', 0, 0, width, height);
  for (let row = Math.max(0, Math.floor(top / cell)); row < Math.min(grid.height, Math.ceil((top + height) / cell)); row++) {
    for (let col = Math.max(0, Math.floor(left / cell)); col < Math.min(grid.width, Math.ceil((left + width) / cell)); col++) {
      if (!grid.terrain[row][col]) continue;
      const x = Math.round(col * cell - left), y = Math.round(row * cell - top);
      rect(ctx, grid.obstacles[row][col] ? '#8a7772' : '#6b9e36', x, y, cell + 1, cell + 1);
    }
  }
  for (let py = Math.max(0, Math.floor(top / patch)); py < Math.min(patchRows, Math.ceil((top + height) / patch)); py++) {
    for (let px = Math.max(0, Math.floor(left / patch)); px < Math.min(patchCols, Math.ceil((left + width) / patch)); px++) {
      const value = lane[py * patchCols + px];
      if (value) rect(ctx, '#fbb76d', Math.round(px * patch - left), Math.round(py * patch - top), patch + 1, patch + 1);
    }
  }
  for (let row = Math.max(0, Math.floor(top / cell)); row < Math.min(grid.height, Math.ceil((top + height) / cell)); row++) {
    for (let col = Math.max(0, Math.floor(left / cell)); col < Math.min(grid.width, Math.ceil((left + width) / cell)); col++) {
      const n = hash(col, row), x = Math.round(col * cell - left), y = Math.round(row * cell - top);
      if (!grid.terrain[row][col] || grid.obstacles[row][col]) continue;
      if (lane[(row * 4 + 2) * patchCols + col * 4 + 2]) {
        if (n % 9 === 0) {
          rect(ctx, n % 2 ? '#e68e58' : '#e99d5d', x + 2 + n % 5, y + 5 + n % 6, 4 + n % 5, 2);
          if (n % 3 === 0) rect(ctx, '#e99d5d', x + 7, y + 10, 4, 2);
        }
      } else if (n % 31 === 0) {
        grass(ctx, x + 8, y + 12, n);
      }
    }
  }
}

let shadeCanvas: HTMLCanvasElement | undefined;
let surfaceCanvas: HTMLCanvasElement | undefined;
export function treeShadows(ctx: CanvasRenderingContext2D, visible: typeof trees, left: number, top: number) {
  shadeCanvas ??= document.createElement('canvas');
  surfaceCanvas ??= document.createElement('canvas');
  if (shadeCanvas.width !== ctx.canvas.width || shadeCanvas.height !== ctx.canvas.height) {
    shadeCanvas.width = ctx.canvas.width; shadeCanvas.height = ctx.canvas.height;
    surfaceCanvas.width = ctx.canvas.width; surfaceCanvas.height = ctx.canvas.height;
  }
  const s = shadeCanvas.getContext('2d')!;
  s.clearRect(0, 0, shadeCanvas.width, shadeCanvas.height);
  // Overlapping leaf sprays share a single mask. Their concave edges leave
  // long fingers of sunlight, rather than a solid silhouette with pinholes.
  const sprays = [
    [[-12,-2],[0,-2],[0,-8],[12,-8],[12,-4],[20,-4],[20,0],[28,0],[28,6],[20,6],[20,10],[10,10],[10,16],[0,16],[0,12],[-10,12]],
    [[10,-9],[22,-9],[22,-15],[34,-15],[34,-19],[44,-19],[44,-15],[52,-15],[52,-9],[44,-9],[44,-5],[36,-5],[36,1],[26,1],[26,-3],[18,-3],[18,1],[10,1]],
    [[32,4],[42,4],[42,-2],[54,-2],[54,-8],[62,-8],[62,-4],[70,-4],[70,2],[80,2],[80,8],[70,8],[70,12],[60,12],[60,18],[50,18],[50,14],[42,14],[42,18],[32,18]],
    [[54,-15],[62,-15],[62,-23],[74,-23],[74,-19],[84,-19],[84,-15],[94,-15],[94,-9],[86,-9],[86,-5],[76,-5],[76,0],[66,0],[66,-5],[54,-5]],
    [[80,-4],[90,-4],[90,-10],[102,-10],[102,-15],[112,-15],[112,-9],[122,-9],[122,-3],[132,-3],[132,3],[122,3],[122,7],[112,7],[112,13],[102,13],[102,9],[92,9],[92,5],[80,5]],
    [[112,8],[124,8],[124,3],[134,3],[134,7],[144,7],[144,13],[152,13],[152,19],[142,19],[142,23],[130,23],[130,29],[120,29],[120,25],[110,25],[110,19],[100,19],[100,15],[112,15]],
    [[14,19],[24,19],[24,13],[34,13],[34,19],[42,19],[42,25],[52,25],[52,29],[44,29],[44,35],[34,35],[34,39],[24,39],[24,33],[14,33],[14,29],[4,29],[4,23],[14,23]],
    [[50,25],[60,25],[60,19],[70,19],[70,15],[80,15],[80,21],[88,21],[88,27],[98,27],[98,31],[88,31],[88,37],[78,37],[78,43],[68,43],[68,39],[58,39],[58,35],[50,35]],
    [[92,19],[102,19],[102,23],[112,23],[112,29],[120,29],[120,35],[110,35],[110,39],[100,39],[100,35],[90,35],[90,31],[82,31],[82,25],[92,25]]
  ];
  for (const t of visible) {
    const x = Math.round(t.x - left), y = Math.round(t.y - top);
    for (const spray of sprays) shape(s, '#fff', x, y, spray);
  }
  const surface = surfaceCanvas.getContext('2d')!;
  surface.globalCompositeOperation = 'source-over';
  rect(surface, '#245e4a', 0, 0, shadeCanvas.width, shadeCanvas.height);
  for (let py = Math.max(0, Math.floor(top / patch)); py < Math.min(patchRows, Math.ceil((top + shadeCanvas.height) / patch)); py++) {
    for (let px = Math.max(0, Math.floor(left / patch)); px < Math.min(patchCols, Math.ceil((left + shadeCanvas.width) / patch)); px++) {
      if (lane[py * patchCols + px]) rect(surface, '#806b74', Math.round(px * patch - left), Math.round(py * patch - top), patch + 1, patch + 1);
    }
  }
  surface.globalCompositeOperation = 'destination-in';
  surface.drawImage(shadeCanvas, 0, 0);
  ctx.save(); ctx.globalAlpha = .8; ctx.drawImage(surfaceCanvas, 0, 0); ctx.restore();
}

// Each 2 px cell is an authored blade or shaded foot, not a rescaled stamp.
const grassPatterns = [
  ['...LL.....', '...LL...LL', '.LL.LL..LL', '.LL.LL.LL.', '..LL.L.LL.', '..MM.M.MM.', '..DDDDDDD.'],
  ['.......LL.', '.LL....LL.', '.LL.LL.LL.', '..LL.L.LL.', '..LL.LLL..', '..MM.M.MM.', '..DDDDDDD.'],
  ['.LL.......', '.LL...LL..', '..LL..LL..', '..LL.LL.LL', '..LL.LL.LL', '..MM.M.MM.', '..DDDDDDD.'],
  ['..........', '..LL..LL..', '..LL..LL..', '...LL.LL..', '...LL.LL..', '...MM.MM..', '..DDDDDD..']
];
function grass(ctx: CanvasRenderingContext2D, x: number, y: number, variant: number) {
  const rows = grassPatterns[variant % grassPatterns.length];
  rows.forEach((row, ry) => [...row].forEach((value, rx) => {
    if (value !== '.') rect(ctx, value === 'D' ? '#285d3c' : value === 'M' ? '#6e9c2c' : ry < 3 ? '#d0d52f' : '#a9c62c', x - 10 + rx * 2, y - 12 + ry * 2, 2, 2);
  }));
}

function leafyBank(ctx: CanvasRenderingContext2D, x: number, y: number, variant = 0) {
  shape(ctx, '#255b3e', x, y, [[-22,3],[-22,-3],[-18,-3],[-18,-8],[-14,-8],[-14,-12],[-8,-12],[-8,-16],[-2,-16],[-2,-10],[3,-10],[3,-14],[10,-14],[10,-10],[15,-10],[15,-6],[20,-6],[20,-2],[23,-2],[23,3]]);
  shape(ctx, '#49832e', x, y, [[-20,-2],[-17,-2],[-17,-7],[-13,-7],[-13,-11],[-8,-11],[-8,-6],[-4,-6],[-4,-2],[-9,-2],[-9,1],[-20,1]]);
  shape(ctx, '#639d30', x, y, [[-5,-4],[-1,-4],[-1,-9],[3,-9],[3,-12],[9,-12],[9,-7],[14,-7],[14,-4],[18,-4],[18,0],[10,0],[10,2],[-5,2]]);
  shape(ctx, '#9fbd31', x, y, [[-14,-9],[-12,-9],[-12,-13],[-8,-13],[-8,-10],[-5,-10],[-5,-7],[-11,-7],[-11,-5],[-14,-5]]);
  shape(ctx, '#b4c833', x, y, [[3,-9],[5,-9],[5,-13],[9,-13],[9,-10],[12,-10],[12,-7],[8,-7],[8,-5],[3,-5]]);
  if (variant % 2) shape(ctx, '#91b632', x, y, [[13,-3],[15,-3],[15,-7],[19,-7],[19,-4],[22,-4],[22,-1],[17,-1],[17,1],[13,1]]);
}

export function treeUndergrowth(ctx: CanvasRenderingContext2D, visible: typeof trees, left: number, top: number) {
  for (const t of visible) {
    const x = Math.round(t.x - left), y = Math.round(t.y - top);
    leafyBank(ctx, x - 18, y + 3, Math.round(t.x / cell));
    grass(ctx, x + 17, y + 5, Math.round(t.y / cell));
  }
}

// Fictional short runs frame the entry and junction, away from mapped lanes.
const originX = (grid.spawn[0] + .5) * cell, originY = (grid.spawn[1] + .5) * cell;
export const fences = [
  { x: originX - 188, y: originY + 68, bays: [0, 40, 84, 126] },
  { x: originX - 54 * cell, y: originY + 76, bays: [0, 42, 84, 126] }
];
export function clearOfFence(x: number, y: number): boolean {
  for (const f of fences) {
    if (Math.abs(y * cell - f.y) < 9 && x * cell >= f.x - 9 && x * cell <= f.x + f.bays.at(-1)! + 9) return false;
  }
  return true;
}
export function fence(ctx: CanvasRenderingContext2D, f: typeof fences[number], left: number, top: number) {
  const x = Math.round(f.x - left), y = Math.round(f.y - top), width = f.bays.at(-1)!;
  if (y < -40 || y > ctx.canvas.height + 40 || x > ctx.canvas.width + 20 || x + width < -20) return;
  for (const h of [25, 13]) {
    rect(ctx, '#513a46', x, y - h, width, 5);
    rect(ctx, '#9a624d', x, y - h, width, 2);
  }
  f.bays.forEach((offset, i) => {
    const px = x + offset;
    shape(ctx, '#36543f', px, y, [[-4,0],[4,0],[4,2],[14,2],[14,5],[2,5],[2,3],[-4,3]]);
    shape(ctx, '#523b47', px, y, [[-8,1],[-8,-29],[-6,-29],[-6,-34],[-3,-36],[5,-36],[8,-33],[8,1]]);
    rect(ctx, '#3f3040', px + 7, y - 25, 3, 5);
    rect(ctx, '#3f3040', px + 7, y - 13, 3, 5);
    rect(ctx, '#bb7363', px + 3, y - 30, 4, 29);
    rect(ctx, '#fcb46c', px - 5, y - 30, 8, 29);
    shape(ctx, '#ffe0a0', px, y, [[-5,-33],[-3,-35],[4,-35],[7,-32],[5,-30],[-5,-30]]);
    rect(ctx, '#e99a68', px - 5, y - 10, 3, 5);
    if (i === 0 || i === f.bays.length - 1) leafyBank(ctx, px - 8, y + 3, i);
    else if (i % 2 === 0) leafyBank(ctx, px + 8, y + 4, i);
    grass(ctx, px - 5, y + 2, i);
    if (i % 2 === 0) grass(ctx, px + 9, y + 3, i + 1);
  });
}

// Test the visitor's foot box against the fictional trunk, not the canopy.
export function clearOfTrees(x: number, y: number): boolean {
  for (const t of trees) {
    if (Math.abs(x * cell - t.x) < 10 && Math.abs(y * cell - t.y) < 8) return false;
  }
  return true;
}

function shape(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, points: number[][]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + points[0][0], y + points[0][1]);
  for (const [px, py] of points.slice(1)) ctx.lineTo(x + px, y + py);
  ctx.closePath();
  ctx.fill();
}
