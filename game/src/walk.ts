import grid from '../../world/generated/holy-rosary-tiles.json';
import visitor from '../../art-direction/h3-lane-v03/visitor-24x32.png';
import { canStand } from './collision';

// Coordinates are in grid cells; a small foot box prevents crossing blocked corners.
export function createWalk(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const image = new Image();
  image.src = visitor;
  let x = grid.spawn[0] + .5, y = grid.spawn[1] + .5;
  let active = false, previous = 0, generation = 0;
  const held = new Set<string>();
  const cell = 16;
  function frame(now: number, token: number) {
    if (!active || token !== generation) return;
    const dt = Math.min((now - previous) / 1000, .05); previous = now;
    let dx = Number(held.has('right')) - Number(held.has('left'));
    let dy = Number(held.has('down')) - Number(held.has('up'));
    const length = Math.hypot(dx, dy) || 1;
    dx *= 3 * dt / length; dy *= 3 * dt / length;
    if (canStand(grid, x + dx, y)) x += dx;
    if (canStand(grid, x, y + dy)) y += dy;
    const left = x * cell - canvas.width / 2, top = y * cell - canvas.height / 2;
    ctx.fillStyle = '#244846'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let row = Math.max(0, Math.floor(top / cell)); row < Math.min(grid.height, Math.ceil((top + canvas.height) / cell)); row++) {
      for (let col = Math.max(0, Math.floor(left / cell)); col < Math.min(grid.width, Math.ceil((left + canvas.width) / cell)); col++) {
        if (!grid.terrain[row][col]) continue;
        ctx.fillStyle = grid.obstacles[row][col] ? '#dd8f70' : grid.paths[row][col] ? '#f7e4b7' : '#789e50';
        ctx.fillRect(Math.round(col * cell - left), Math.round(row * cell - top), cell + 1, cell + 1);
      }
    }
    ctx.fillStyle = '#d57840';
    ctx.fillRect(Math.round((grid.spawn[0] + .5) * cell - left - 3), Math.round((grid.spawn[1] + .5) * cell - top - 3), 6, 6);
    ctx.imageSmoothingEnabled = false;
    if (image.complete && image.naturalWidth) ctx.drawImage(image, canvas.width / 2 - 12, canvas.height / 2 - 32);
    requestAnimationFrame(time => frame(time, token));
  }
  const key: Record<string, string> = { ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
  document.addEventListener('keydown', e => {
    const direction = key[e.key];
    if (active && direction) { e.preventDefault(); held.add(direction); }
  });
  document.addEventListener('keyup', e => { const direction = key[e.key]; if (direction) held.delete(direction); });
  window.addEventListener('blur', () => held.clear());
  document.querySelectorAll<HTMLButtonElement>('[data-direction]').forEach(button => {
    const direction = button.dataset.direction!;
    button.addEventListener('pointerdown', e => { e.preventDefault(); button.setPointerCapture(e.pointerId); held.add(direction); });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(event, () => held.delete(direction));
  });
  return (show: boolean) => {
    held.clear();
    if (show && !active) { active = true; previous = performance.now(); const token = ++generation; requestAnimationFrame(time => frame(time, token)); }
    else if (!show) { active = false; generation++; }
  };
}
