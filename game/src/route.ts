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
  const point = (i: number): Point => [
    x+(i%size-radius)*step, y+(Math.floor(i/size)-radius)*step
  ];
  let best = start, distance = Infinity;
  for (let head = 0, tail = 1; head < tail; head++) {
    const i = queue[head], [u,v] = point(i);
    const d = (goalX-u)**2+(goalY-v)**2;
    if (d < distance) {
      best = i;
      distance = d;
      if (d <= step*step/2) break;
    }
    for (const j of [i-1,i+1,i-size,i+size]) {
      if (parent[j] !== -1 || Math.abs(j%size-i%size)>1) continue;
      const [a,b] = point(j);
      if (!walkable(a,b)) {
        parent[j] = -2;
        continue;
      }
      parent[j] = i;
      queue[tail++] = j;
    }
  }
  const path: Point[] = [];
  if (distance > 1.5**2) return path;
  for (let i=best; i!==start; i=parent[i]) path.push(point(i));
  return path;
}
