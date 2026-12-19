export interface CollisionGrid {
  width: number; height: number; terrain: number[][]; obstacles: number[][];
}

export function canStand(grid: CollisionGrid, x: number, y: number): boolean {
  const open = (px: number, py: number) => {
    const col = Math.floor(px), row = Math.floor(py);
    return row >= 0 && row < grid.height && col >= 0 && col < grid.width &&
      grid.terrain[row][col] === 1 && grid.obstacles[row][col] === 0;
  };
  return open(x - .22, y - .22) && open(x - .22, y + .22) &&
    open(x + .22, y - .22) && open(x + .22, y + .22);
}
