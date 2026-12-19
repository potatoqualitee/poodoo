import oakA from './art/oak-a.png';
import oakB from './art/oak-b.png';

// Two independently drawn silhouettes share the existing trunk and depth anchor.
const oakImages = [oakA, oakB].map(src => { const image = new Image(); image.src = src; return image; });
export const oaksLoaded = () => oakImages.every(image => image.complete);
export function tree(ctx: CanvasRenderingContext2D, x: number, y: number, variant = 0) {
  const index = Math.abs(variant) % 2, image = oakImages[index];
  if (!image.complete || !image.naturalWidth) return;
  ctx.drawImage(image, x - 98, y - 160);
}
