import { brickHouse } from './brick-house';
import { tree } from './oak-art';

// A standalone playable lot. All offsets are native pixels in the scene,
// independent of the metre-based town map.
type Context = CanvasRenderingContext2D;
const oaks = [
  { x: 6, y: 242, scale: .75, variant: 1 },
  { x: 389, y: 268, scale: 1, variant: 0 },
];
const front = 150;
const bushes = [75, 133, 202];
const road = 292;

function yardOpen(x: number, y: number) {
  if (x < -65 || x > 449 || y < 112 || y > road - 2) return false;
  if (x > 43 && x < 340 && y < front + 2) return false;
  if (y < front + 9 && bushes.some(cx => Math.abs(cx - x) < 19)) return false;
  return oaks.every(t => Math.abs(x - t.x) > 13 * t.scale || Math.abs(y - t.y) > 7);
}

function grass(ctx: Context, x: number, y: number) {
  const lean = (x + y) % 3;
  ctx.fillStyle = '#417438';
  ctx.fillRect(x+1, y+1, 11, 2);
  ctx.fillRect(x+3, y, 7, 2);
  ctx.fillStyle = '#a1bd29';
  ctx.fillRect(x, y-3, 3, 3);
  ctx.fillRect(x+2, y-1, 2, 2);
  ctx.fillRect(x+9, y-2, 3, 3);
  ctx.fillStyle = '#d3d836';
  ctx.fillRect(x+5, y-4, 3, 5);
  ctx.fillRect(x+5+lean, y-6-lean, 3, 3);
  ctx.fillRect(x+11, y-4, 2, 3);
}

function shade(ctx: Context, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  // One broken silhouette so the overlapping lobes cast a single shadow.
  ctx.beginPath();
  for (const [left, top, w, h] of [
    [-52,-9,109,18],[-41,-16,76,15],[-21,-23,38,12],
    [40,-14,31,16],[57,-8,26,6],[48,4,22,10],[55,14,9,4],
    [-24,8,61,9],[-8,16,30,7],[-34,11,7,5],[-58,-2,10,6],
    [-48,-19,8,4],[33,19,14,5],[42,16,7,5],[73,6,6,5],
  ]) ctx.rect(left, top, w, h);
  ctx.fillStyle = 'rgba(27,65,84,.48)';
  ctx.fill();
  ctx.restore();
}

// Low, loose banks of leaves at the lot edges. Keep the three clipped
// foundation shrubs distinctive against these irregular silhouettes.
function bank(ctx: Context, x: number, y: number, tops: number[]) {
  for (const [i, h] of tops.entries()) {
    const left = x + i * 6;
    ctx.fillStyle = '#174636';
    ctx.fillRect(left, y-h, 6, h);
    ctx.fillRect(left-2, y-h+3, 10, h-4);
    ctx.fillStyle = '#347038';
    ctx.fillRect(left, y-h+3, 7, h-7);
    ctx.fillStyle = i % 4 === 1 ? '#5f8c25' : '#81aa24';
    ctx.fillRect(left, y-h+2, 6, 5);
    ctx.fillRect(left-2, y-h+5, 4, 4);
    if (i % 3 === 1) {
      ctx.fillStyle = '#c4ce30';
      ctx.fillRect(left, y-h+2, 4, 3);
    }
  }
}

function shellDrive(ctx: Context) {
  // From the carport lip to the asphalt. Grass bites into the shell bed
  // along both shoulders, which flare where the tires turn onto the road.
  const edges = [
    [156,274,328], [161,277,327], [166,275,324], [174,278,326],
    [180,282,323], [185,279,322], [195,277,325], [200,279,328],
    [206,277,326], [216,280,324], [220,284,326], [225,280,327],
    [236,278,324], [243,275,326], [251,278,329], [256,276,325],
    [264,279,326], [272,276,324], [278,274,329], [283,271,332],
    [288,267,337], [road,265,339],
  ];
  for (const [i, [y, left, right]] of edges.entries()) {
    const height = (edges[i+1]?.[0] ?? road + 2) - y;
    ctx.fillStyle = '#ad9174';
    ctx.fillRect(left, y, right-left, height);
    ctx.fillStyle = '#d7c6a9';
    ctx.fillRect(left + 2, y, right-left-4, height);
  }
  // Compacted shell dust and exposed earth in the two wheel tracks.
  ctx.fillStyle = '#bea48a';
  for (const [x, y, w, h] of [
    [286,156,9,24],[289,174,8,21],[285,190,10,26],[288,212,7,17],
    [284,228,9,29],[286,251,8,19],[282,267,10,21],[277,284,11,9],
    [310,159,9,18],[312,173,7,21],[309,191,9,28],[312,214,9,20],
    [309,227,10,23],[312,246,7,25],[310,268,11,18],[315,282,10,11],
  ]) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#a4826d';
  for (const [x, y, w, h] of [
    [290,175,4,10],[288,199,5,7],[286,204,4,10],[313,185,4,11],
    [315,218,5,11],[312,226,5,6],[285,237,5,14],[288,246,4,9],
    [285,273,5,7],[282,279,6,9],[314,268,4,13],[317,278,5,8],
  ]) ctx.fillRect(x, y, w, h);
  // Broken oyster shell collects between the tracks and at the edges.
  for (const [x, y, w] of [
    [277,159,5],[297,163,6],[304,161,3],[320,168,4],[283,172,4],
    [300,181,5],[296,184,3],[279,193,4],[318,198,5],[322,202,3],
    [297,204,7],[301,201,4],[292,214,3],[305,223,4],[282,228,5],
    [280,232,3],[319,237,4],[296,242,5],[301,245,6],[275,250,3],
    [319,257,5],[300,264,5],[294,267,4],[279,272,4],[323,281,5],
    [291,286,6],[302,282,3],[273,290,4],[326,291,6],[298,294,4],
  ]) {
    ctx.fillStyle = '#9c8578';
    ctx.fillRect(x, y+1, w, 2);
    ctx.fillStyle = '#f9edd3';
    ctx.fillRect(x, y, w, 2);
    if (w >= 5) ctx.fillRect(x+2, y-2, w-2, 2);
  }
  grass(ctx, 269, 184);
  grass(ctx, 321, 240);
}

function roadside(ctx: Context) {
  ctx.fillStyle = '#434466';
  ctx.fillRect(-90, road, 564, 66);
  ctx.fillStyle = '#626380';
  ctx.fillRect(-90, road + 2, 564, 60);
  ctx.fillStyle = '#efb759';
  for (let x = -76; x < 475; x += 50) ctx.fillRect(x, road + 31, 26, 3);
  for (let x = -90; x < 470; x += 37) {
    ctx.fillStyle = '#495072';
    ctx.fillRect(x, road+2, 14, 2);
    ctx.fillRect(x+17, road+59, 9, 3);
    ctx.fillStyle = '#557d38';
    ctx.fillRect(x+8, road-3, 7, 3);
    ctx.fillRect(x-6, road-1, 11, 2);
    ctx.fillRect(x+16, road+65, 12, 3);
  }
  // Short marks left by a shower on the asphalt.
  for (const [x, y, w] of [[61,9,43],[204,47,24],[368,14,32],[-56,41,23]]) {
    ctx.fillStyle = '#4c5378';
    ctx.fillRect(x-9, road+y+2, w+15, 4);
    ctx.fillRect(x, road+y, w, 8);
    ctx.fillStyle = '#7691b1';
    ctx.fillRect(x+2, road+y+1, w-10, 2);
    ctx.fillRect(x+w-4, road+y+3, 7, 2);
  }
  shellDrive(ctx);
  // The pipes sit beyond the trunks. Leave the lawn beside the drive clear.
  for (const x of [-43, 425]) {
    ctx.fillStyle = '#457b41';
    ctx.fillRect(x-26, road-15, 65, 8);
    ctx.fillRect(x-16, road-17, 47, 11);
    ctx.fillStyle = '#27604a';
    ctx.fillRect(x-9, road-13, 32, 6);
    ctx.fillStyle = '#998986';
    ctx.fillRect(x, road-15, 16, 8);
    ctx.fillRect(x+3, road-17, 10, 2);
    ctx.fillStyle = '#263352';
    ctx.fillRect(x+3, road-12, 10, 5);
    ctx.fillRect(x+5, road-14, 6, 2);
    grass(ctx, x-9, road-8);
  }
}

function yard(ctx: Context, house: HTMLCanvasElement) {
  ctx.fillStyle = '#6b9e36';
  ctx.fillRect(-90, -20, 564, 480);
  roadside(ctx);
  // Shallow grassy swale running toward the smaller tree.
  for (let i = 0; i < 13; i++) {
    ctx.fillStyle = '#568739';
    ctx.fillRect(30 - 2*i, 154 + 6*i, 4 + Math.floor(i/3), 6);
    ctx.fillStyle = '#84ac36';
    ctx.fillRect(28 - 2*i, 154 + 6*i, 2, 6);
  }
  shade(ctx, 6, 242);
  ctx.save();
  ctx.translate(366, 260);
  ctx.scale(-1.25, 1);
  shade(ctx, 0, 0);
  ctx.restore();
  for (const [x,y] of [[-54,79],[11,61],[211,34],[357,97],[448,54]]) {
    shade(ctx, x, y);
    tree(ctx, x, y, x % 2);
  }
  bank(ctx, -17, 69, [19,22,18,18,22,17,14,12,16,19,17,11]);
  bank(ctx, 183, 41, [10,14,13,16,21,19,14,15,12]);
  bank(ctx, 365, 94, [11,14,17,14,16,23,26,21,24,17,12,15]);
  ctx.fillStyle = '#48783b';
  ctx.fillRect(50, 142, 223, 13);
  ctx.fillRect(331, 84, 18, 70);
  ctx.fillStyle = '#8b7381';
  ctx.fillRect(273, 150, 56, 6);
  for (const x of bushes) {
    ctx.fillStyle = '#306441';
    ctx.fillRect(x-14, 151, 34, 5);
    ctx.fillRect(x-10, 155, 23, 3);
  }
  ctx.drawImage(house, 44, 68);
  for (const [x,y] of [
    [-43,134],[22,92],[38,164],[64,156],[107,190],[126,156],[224,163],[246,154],
    [17,71],[58,65],[105,51],[157,41],[241,37],[294,52],[364,101],[348,99],
    [353,120],[339,214],[405,176],[453,231],[-27,205],[12,248],[49,257],
    [98,231],[136,274],[216,253],[253,190],[262,276],[332,248],[372,275],
    [-12,373],[67,369],[129,381],[238,371],[315,376],[360,372],[421,380],
  ]) grass(ctx, x, y);
  bank(ctx, -34, 392, [12,16,21,19,25,25,21,17,17,20,18,14,10,12]);
  bank(ctx, 307, 395, [12,15,21,20,19,22,18,14,16,19,27,24,28,30,26,21,20,18,11]);
}

export function createHeights() {
  let x = 192, y = 218;
  let house: HTMLCanvasElement | undefined;
  return (ctx: Context, dx: number, dy: number, visitor: (x: number, y: number) => void) => {
    if (yardOpen(x + dx, y)) x += dx;
    if (yardOpen(x, y + dy)) y += dy;
    const left = Math.max(-84, Math.min(84, Math.round(x) - 192));
    const top = Math.max(-16, Math.min(56, Math.round(y) - 218));
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(-left, -top);
    house ??= brickHouse();
    yard(ctx, house);
    function oak(t: typeof oaks[number]) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(t.scale, t.scale);
      // Keep the visitor visible when a branch reaches over the drive.
      if (y < t.y && t.y - y < 150 * t.scale && Math.abs(x - t.x) < 100 * t.scale) {
        ctx.globalAlpha = .45;
      }
      tree(ctx, 0, 0, t.variant);
      ctx.restore();
    }
    for (const t of oaks) if (t.y <= y) oak(t);
    visitor(Math.round(x), Math.round(y));
    for (const t of oaks) if (t.y > y) oak(t);
    ctx.restore();
  };
}
