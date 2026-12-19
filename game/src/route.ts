import grid from '../../world/generated/holy-rosary-tiles.json' with { type: 'json' };
import { canStand } from './collision';
import { clearOfMemorials } from './cemetery';
import { clearOfFence, clearOfTrees } from './scenery';

export { grid as walkingGrid };

export function walkable(x: number, y: number) {
  return canStand(grid,x,y) && clearOfTrees(x,y) && clearOfFence(x,y) && clearOfMemorials(x,y);
}

type Point = [number, number];

// Flood the visible area at 2 px intervals. Return a stack with the next step
// last. An occupied destination resolves to its nearest reachable neighbour.
export function route(x: number, y: number, goalX: number, goalY: number, viewPixels = 320): Point[] {
  const radius = Math.ceil(viewPixels/4), size = 2*radius+1, step = 1/8;
  const start = radius*size+radius;
  const parent = new Int32Array(size*size).fill(-1);
  const queue = new Int32Array(size*size);
  parent[start] = start;
  queue[0] = start;
  const worldX = (col: number) => x+(col-radius)*step;
  const worldY = (row: number) => y+(row-radius)*step;
  let best = start, distance = Infinity, tail = 1;
  // Keep the search on flat indices. Allocate position pairs only for
  // the chosen path, even when the whole viewport has to be explored.
  function visit(from: number, to: number, col: number, row: number) {
    if (parent[to] !== -1) return;
    if (!walkable(worldX(col), worldY(row))) {
      parent[to] = -2;
      return;
    }
    parent[to] = from;
    queue[tail++] = to;
  }
  for (let head = 0; head < tail; head++) {
    const i = queue[head], col = i%size, row = Math.floor(i/size);
    const u = worldX(col), v = worldY(row);
    const d = (goalX-u)**2+(goalY-v)**2;
    if (d < distance) {
      best = i;
      distance = d;
      if (d <= step*step/2) break;
    }
    if (col > 0) visit(i, i-1, col-1, row);
    if (col+1 < size) visit(i, i+1, col+1, row);
    if (row > 0) visit(i, i-size, col, row-1);
    if (row+1 < size) visit(i, i+size, col, row+1);
  }
  const path: Point[] = [];
  if (distance > 1.5**2) return path;
  for (let i=best; i!==start; i=parent[i]) path.push([worldX(i%size), worldY(Math.floor(i/size))]);
  return path;
}
