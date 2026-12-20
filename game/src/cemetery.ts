import scene from '../../world/holy-rosary-scene.json' with { type: 'json' };
import relief from '../../world/holy-rosary-relief.json' with { type: 'json' };
import detail from '../../world/holy-rosary-detail.json' with { type: 'json' };
import grid from '../../world/generated/holy-rosary-tiles.json' with { type: 'json' };
import { clearLane, trees } from './scenery';
import landmarks from '../../world/holy-rosary-landmarks.json' with { type: 'json' };
import { building, culvert, drainage, flag, grate, pairedCrosses, sign } from './landmarks';
import { drawRelief } from './devotional';
import { headstones, inscriptions, photoOnly, reviewedStoneKey } from './inscription';
import { walkingMarker } from './headstone-art';
import corrections from '../../world/holy-rosary-corrections.json' with { type: 'json' };
import directory from '../../world/holy-rosary-memorials.json' with { type: 'json' };
import alignment from '../../world/holy-rosary-alignment.json' with { type: 'json' };
import mausoleums from '../../world/holy-rosary-mausoleums.json' with { type: 'json' };
import findagrave from '../../world/holy-rosary-findagrave.json' with { type: 'json' };

const [west, north] = grid.origin_northwest_m;
const scale = 16 / grid.cell_metres;
const eastPx = (x: number) => Math.round((x - west) * scale);
const southPx = (y: number) => Math.round((north - y) * scale);
// Reviewed areas replace the older automatic stones with rows checked
// against newer imagery. Kept keys preserve approved markers and links.
const replaced = corrections.replace.map(({area: [w,s,e,n], keep}) => ({
  left: eastPx(w), right: eastPx(e), top: southPx(n), bottom: southPx(s), keep: new Set(keep),
}));
// Single unnamed stones that the newer aerial shows as open lawn.
const omitted = new Set(corrections.omit.keys);
const superseded = (x: number, y: number) => omitted.has(x + ',' + y) || replaced.some(r =>
  x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && !r.keep.has(x + ',' + y));
function landmark([east,northing]: number[], draw: typeof flag, halfWidth: number, halfDepth: number) {
  return { x: eastPx(east), y: southPx(northing), draw, halfWidth, halfDepth };
}

export const fixtures = [
  landmark(landmarks.flag, flag, 7, 5),
  landmark(landmarks.pairedCrosses, pairedCrosses, 13, 7),
  ...landmarks.signs.map(point => landmark(point, sign, 11, 3)),
];
const bouquets = {
  red: '#ed5540', orange: '#ff9046', pink: '#ff91af', yellow: '#ffc641', purple: '#af78ca', white: '#fff9e6'
};
type StreetForm = {
  height?: number;
  marker?: 'cross' | 'arch' | 'tablet' | 'double' | 'slant';
  markerHeight?: number;
  standing?: boolean;
  dark?: boolean;
  flowers?: keyof typeof bouquets;
  flowerOffset?: number;
  end?: 'E' | 'W';
};
type StreetEdits = { extra: number[][]; omit: string[]; cross: [number, number]; strips?: number[][] };
declare const __STREET_EDITS__: StreetEdits | null;
// The release is a snapshot of the walkable scene. Local drafts can be
// inspected before replacing it, without including their source measurements.
declare const __LOCAL_SLABS__: number[][] | null;
export const estimates = typeof __LOCAL_SLABS__ === 'undefined' ? null : __LOCAL_SLABS__;
const draft = typeof __STREET_EDITS__ === 'undefined' ? null : __STREET_EDITS__;
const edits = estimates ? draft : scene;
export const roadsideCross = edits?.cross && {
  x: eastPx(edits.cross[0]), y: southPx(edits.cross[1]),
};
// June 2022 views from both sides of the north–south walk.
export const walkwayCross = { x: eastPx(222), y: southPx(849) };
declare const __STREET_FORMS__: Record<string, StreetForm> | null;
const streetForms = typeof __STREET_FORMS__ === 'undefined' ? null : __STREET_FORMS__;
type Stone = {
  // The stone's identity: its original walking-pixel centre. Names, carvings,
  // laser heights, inscriptions, links and reports all use this key, even when
  // the straightened rows draw the stone somewhere else.
  key: string;
  form?: StreetForm;
  survey?: { height: number; endRise: number };
  x: number;
  y: number;
  tone: number;
  length: number;
  width: number;
  angle: number;
  gray: number;
  named: boolean;
};
export const stones: Stone[] = [];
// Only surname matches follow a reviewed recipe. Row estimates retain their own keys.
type LaterBurial = (typeof findagrave.stones)[keyof typeof findagrave.stones][number];
export const laterBurials: Record<string, LaterBurial[]> = {};
for (const [key, entries] of Object.entries(findagrave.stones)) {
  for (const entry of entries) {
    const target = 'stone' in entry && entry.stone === 'surname' ? reviewedStoneKey(key) : key;
    (laterBurials[target] ??= []).push(entry);
  }
}
// Named stones carry a small brass plate.
const namedKeys = new Set([...Object.keys(directory), ...Object.keys(laterBurials), ...Object.keys(inscriptions)]);
const rebuiltMarkers = new Set(Object.keys(corrections.headstones.moved));

export function markerPosition(stone: Stone) {
  const recipe = headstones[stone.key];
  if (!recipe) return stone.form?.end;
  if (recipe.end === 'center') return 'center';
  // The rebuilt northeast bays place the uprights back to back, away from the walks.
  if (rebuiltMarkers.has(stone.key) && stone.form?.end) return stone.form.end;
  return recipe.end ?? stone.form?.end ?? 'E';
}
// Match only the original walking coordinates. A positive rise is on the east.
const surfaces = new Map(relief.map(([x, y, cm, end = 0]) =>
  [y*grid.width*16+x, { height: cm/100, endRise: end/100 }]));
// A tap can probe hundreds of thousands of two-pixel steps. Index each
// footprint in the grid cells it can touch, then test its exact stepped edge.
const footprints: Stone[][] = new Array(grid.width * grid.height);
const roofBounds = detail.roofs.map(([w,s,e,n]) => ({
  left: eastPx(w)-4, right: eastPx(e)+4, top: southPx(n)-4, bottom: southPx(s)+4,
}));
const lines = [...detail.roads, ...detail.walks, ...corrections.walks].map(([a,b,c,d,metres], i) => ({
  x: eastPx(a), y: southPx(b), dx: eastPx(c)-eastPx(a), dy: southPx(d)-southPx(b),
  width: i < detail.roads.length ? 44 : metres ? Math.round(metres*scale) : 12
}));

// Straightened rows redraw a stone in its aerial column and row without
// touching its key: [x, y, length, width, angle] in walking pixels.
const aligned = alignment.stones as Record<string, number[]>;
function addStone(data: Omit<Stone, 'tone' | 'survey' | 'named' | 'key'>) {
  const key = data.x + ',' + data.y;
  const survey = data.form ? undefined : surfaces.get(data.y*grid.width*16+data.x);
  const placed = aligned[key];
  const stone = { ...data, key, survey, named: namedKeys.has(key),
    tone: Math.max(0, Math.min(5, Math.round((data.gray-140)/22))) };
  if (placed) [stone.x, stone.y, stone.length, stone.width, stone.angle] = placed;
  stones.push(stone);
  const row = Math.floor(stone.y/16), half = stone.length/2+2;
  for (let j = row-1; j <= row+1; j++) {
    for (let i = Math.floor((stone.x-half)/16); i <= Math.floor((stone.x+half)/16); i++) {
      (footprints[j*grid.width+i] ??= []).push(stone);
    }
  }
}

type RecordRow = [number, number, number, number, number, number, StreetForm?];
if (estimates) {
  const omitted = new Set(draft?.omit);
  const automatic = estimates.filter(row => row[6] >= 32 && Math.abs(row[4]) <= 10);
  for (const [east,northing,length,width,angle,gray] of [...automatic, ...(draft?.extra ?? [])]) {
    const key = [east, northing].join(',');
    if (omitted.has(key)) continue;
    const x = eastPx(east), y = southPx(northing);
    const col = Math.floor(x/16), row = Math.floor(y/16);
    if (!grid.terrain[row]?.[col] || grid.obstacles[row][col] || grid.paths[row][col]) continue;
    if ([-1,0,1].some(j => [-1,0,1].some(i => grid.paths[row+j]?.[col+i] &&
        Math.abs((col+i+.5)*16-x)<length*scale/2+8 && Math.abs((row+j+.5)*16-y)<width*scale/2+8))) continue;
    if (lines.some(l => {
      const t = Math.max(0, Math.min(1, ((x-l.x)*l.dx+(y-l.y)*l.dy)/(l.dx*l.dx+l.dy*l.dy)));
      return Math.abs(x-l.x-t*l.dx)<l.width/2+length*scale/2 &&
        Math.abs(y-l.y-t*l.dy)<l.width/2+width*scale/2;
    })) continue;
    if (trees.some(t => Math.abs(x-t.x)<49 && Math.abs(y-t.y)<40)) continue;
    if (superseded(x, y)) continue;
    addStone({ x, y, form: streetForms?.[key], length: Math.round(length*scale),
      width: Math.round(width*scale), angle, gray });
  }
} else {
  for (const [x,y,length,width,angle,gray,form] of scene.stones as RecordRow[]) {
    if (superseded(x, y)) continue;
    addStone({ x, y, length, width, angle, gray, form });
  }
}
for (const [x,y,length,width,angle,gray,form] of corrections.stones as RecordRow[]) {
  addStone({ x, y, length, width, angle, gray, form });
}

clearLane(stones);
export const stoneByKey = new Map(stones.map(stone => [stone.key, stone]));
export const rowWithoutStone = (key: string) => !stoneByKey.has(key) && !mausoleumSection(key);
// A grave photo cannot place a stone, so a row estimate with no mapped slab
// shows no stone drawn from a photo alone.
export const carvedAt = (key: string) => !!headstones[key] && !(photoOnly.has(key) && rowWithoutStone(key));
// Where a stone named by its key is drawn. Unknown keys stay where they are.
export function placed(marker: number[]) {
  const stone = stoneByKey.get(marker.join(','));
  return stone ? [stone.x, stone.y] : marker;
}

// Use the same stepped edge for foot collisions and the stone's ground contact.
function tilt(stone: Stone, dx: number) {
  return Math.round(dx*Math.tan(stone.angle*Math.PI/180));
}

export function clearOfMemorials(col: number, row: number) {
  const x = col*16, y = row*16;
  if (Math.abs(x-walkwayCross.x)<11 && Math.abs(y-walkwayCross.y)<9) return false;
  for (const f of fixtures) {
    if (Math.abs(x-f.x)<f.halfWidth && Math.abs(y-f.y)<f.halfDepth) return false;
  }
  if (roadsideCross && Math.abs(x-roadsideCross.x)<11 && Math.abs(y-roadsideCross.y)<9) return false;
  const nearby = footprints[Math.floor(row)*grid.width+Math.floor(col)];
  if (nearby) for (const p of nearby) {
    if (Math.abs(p.x-x)<p.length/2+2 && Math.abs(p.y+tilt(p,x-p.x)-y)<p.width/2+1) return false;
  }
  for (const roof of roofBounds) {
    if (x > roof.left && x < roof.right && y > roof.top && y < roof.bottom) return false;
  }
  return true;
}

// Derive the roof extents from the same blocked cells used by movement.
const mappedRoofs: number[][] = [];
const visited = new Set<number>();
grid.obstacles.forEach((line, r) => line.forEach((blocked,c) => {
  const start = r*grid.width+c;
  if (!blocked || visited.has(start)) return;
  const cells = new Set([start]);
  let min = c, max = c, bottom = r;
  for (const index of cells) {
    visited.add(index);
    const x = index%grid.width, y = Math.floor(index/grid.width);
    min = Math.min(min,x); max = Math.max(max,x); bottom = Math.max(bottom,y);
    for (const [i,j] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]) {
      if (grid.obstacles[j]?.[i]) cells.add(j*grid.width+i);
    }
  }
  const m = grid.cell_metres;
  mappedRoofs.push([west+min*m,north-(bottom+1)*m,west+(max+1)*m,north-r*m]);
}));

export function cemeteryGround(ctx: CanvasRenderingContext2D, left: number, top: number) {
  ctx.save();
  ctx.translate(-Math.round(left), -Math.round(top));
  // Flush foundations can be crossed between the upright markers.
  for (const [x1,y1,x2,y2] of [...edits?.strips ?? [], ...corrections.strips.lines]) {
    const start = southPx(y1), end = southPx(y2);
    if (eastPx(Math.min(x1,x2))-2 > left+ctx.canvas.width || eastPx(Math.max(x1,x2))+4 < left) continue;
    for (let y = Math.max(start, top-1); y < Math.min(end, top+ctx.canvas.height); y++) {
      const x = eastPx(x1+(x2-x1)*(y-start)/(end-start));
      ctx.fillStyle = '#52733e';
      ctx.fillRect(x-2,y+1,6,1);
      ctx.fillStyle = '#b2ae9d';
      ctx.fillRect(x-2,y,5,1);
      ctx.fillStyle = '#d7d4be';
      ctx.fillRect(x-2,y,4,1);
    }
  }
  for (const border of [true, false]) for (const l of lines) {
    ctx.beginPath();
    ctx.moveTo(l.x,l.y);
    ctx.lineTo(l.x+l.dx,l.y+l.dy);
    ctx.lineCap = 'round';
    ctx.lineWidth = l.width - (border ? 0 : 4);
    ctx.strokeStyle = l.width > 12
      ? (border ? '#ab8875' : '#e3b989')
      : (border ? '#e8cea7' : '#ffebc4');
    ctx.stroke();
  }
  // Small patches of warm gravel break up the road surface.
  for (const l of lines.slice(0, detail.roads.length)) {
    const length = Math.hypot(l.dx,l.dy);
    for (let d=11; d<length; d+=29) {
      const offset = (d*13)%31-15;
      ctx.fillStyle = d%3 ? '#d5a77f' : '#f1ce96';
      ctx.fillRect(Math.round(l.x+(d*l.dx-offset*l.dy)/length),
        Math.round(l.y+(d*l.dy+offset*l.dx)/length), 3+d%6, 2);
    }
  }
  const [start,bank,end] = landmarks.southDitch;
  culvert(ctx,eastPx(landmarks.culvert[0]),southPx(landmarks.culvert[1]));
  grate(ctx,eastPx(landmarks.grate[0]),southPx(landmarks.grate[1]));
  if (southPx(bank) >= top-22 && southPx(bank) <= top+ctx.canvas.height+22) {
    drainage(ctx,eastPx(start),southPx(bank),eastPx(end)-eastPx(start));
  }
  ctx.restore();
}

// Keep the individual depth anchors, but paint each detailed stone only once.
// Allocate small sheets as stones come into view. The padding includes raised
// markers and the shadow below the footprint, matching the culling bounds.
const spriteWidth = 40, spriteHeight = 56, anchorX = 20, anchorY = 35, columns = 16;
// Wider views use a second copy of each named stone with a larger plate.
type Sprite = { sheet: HTMLCanvasElement; x: number; y: number };
const sprites = [new Map<Stone, Sprite>(), new Map<Stone, Sprite>()];
let sheet: HTMLCanvasElement, painted = 0;
function stoneSprite(stone: Stone, plate: number) {
  const size = plateSize(stone, plate);
  const cached = sprites[size-1].get(stone);
  if (cached) return cached;
  const slot = painted++ % (columns * columns);
  if (!slot) {
    sheet = document.createElement('canvas');
    sheet.width = columns * spriteWidth;
    sheet.height = columns * spriteHeight;
  }
  const x = slot % columns * spriteWidth, y = Math.floor(slot / columns) * spriteHeight;
  monument(sheet.getContext('2d')!, x + anchorX, y + anchorY, stone, size);
  const sprite = { sheet, x, y };
  sprites[size-1].set(stone, sprite);
  return sprite;
}

// Test opaque sprite pixels in the same depth order used for painting.
const visibleStones: Stone[] = [];
const shown = new Map<Stone, Sprite>();
export function stoneAt(px: number, py: number) {
  for (let i = visibleStones.length - 1; i >= 0; i--) {
    const stone = visibleStones[i];
    const x = px - stone.x + anchorX, y = py - stone.y + anchorY;
    if (x < 0 || y < 0 || x >= spriteWidth || y >= spriteHeight) continue;
    const sprite = shown.get(stone)!;
    if (sprite.sheet.getContext('2d')!.getImageData(sprite.x+x, sprite.y+y, 1, 1).data[3]) return stone;
  }
}

// Forgive a pointer that lands on grass beside a small stone. An exact hit
// still wins; otherwise take the closest visible footprint, raised markers
// included, and prefer a stone that opens a name.
export function stoneNear(px: number, py: number, radius: number) {
  const exact = stoneAt(px, py);
  if (exact || radius <= 0) return exact;
  let best: Stone | undefined, score = radius;
  for (const stone of visibleStones) {
    const top = stone.y - stone.width/2 - 12, bottom = stone.y + stone.width/2 + 2;
    const dx = Math.max(0, Math.abs(px - stone.x) - stone.length/2);
    const dy = py < top ? top - py : Math.max(0, py - bottom);
    const distance = Math.hypot(dx, dy) - (stone.named ? radius/3 : 0);
    if (distance < score) {
      best = stone;
      score = distance;
    }
  }
  return best;
}

// The 1997 survey's mausoleum sections E to H. Each is placed at one of the
// buildings west of Irving by estimate, and its people share the key in front of it.
// The hit area covers the roof and the wall drawn above its north edge.
const mausoleumBoxes = Object.entries(mausoleums.sections).map(([section, {roof: [w,s,e,n], key}]) => ({
  section, key, left: eastPx(w), right: eastPx(e), top: southPx(n) - 44, bottom: southPx(s) + 4,
}));
export const mausoleumSection = (key: string) => mausoleumBoxes.find(box => box.key === key)?.section;
export function mausoleumAt(px: number, py: number) {
  return mausoleumBoxes.find(box => px >= box.left && px <= box.right && py >= box.top && py <= box.bottom)?.key;
}
export function outlineMausoleum(ctx: CanvasRenderingContext2D, key: string, left: number, top: number,
                                 color = '#ffcd60') {
  const box = mausoleumBoxes.find(box => box.key === key);
  if (box) frame(ctx, box.left - left - 3, box.top - top - 3, box.right - box.left + 6, box.bottom - box.top + 6, color);
}

// A pixel frame around the footprint and any raised marker.
export function outlineStone(ctx: CanvasRenderingContext2D, stone: Stone, left: number, top: number,
                             color = '#ffcd60') {
  const x = Math.round(stone.x - stone.length/2 - left) - 3, y = Math.round(stone.y - stone.width/2 - top) - 13;
  frame(ctx, x, y, stone.length + 6, stone.width + 17, color);
}

function frame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = '#171532';
  ctx.fillRect(x-1, y-1, w+2, 4); ctx.fillRect(x-1, y+h-3, w+2, 4);
  ctx.fillRect(x-1, y-1, 4, h+2); ctx.fillRect(x+w-3, y-1, 4, h+2);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, 2); ctx.fillRect(x, y+h-2, w, 2);
  ctx.fillRect(x, y, 2, h); ctx.fillRect(x+w-2, y, 2, h);
}

type Layer = { depth: number; draw: () => void };
export function cemeteryObjects(ctx: CanvasRenderingContext2D, left: number, top: number, objects: Layer[],
                                plate = 1) {
  visibleStones.length = 0;
  for (const f of fixtures) {
    const x = f.x-left, y = f.y-top;
    if (x < -16 || x > ctx.canvas.width+26 || y < -6 || y > ctx.canvas.height+70) continue;
    objects.push({ depth: f.y+f.halfDepth-2, draw: () => f.draw(ctx,x,y) });
  }
  for (const cross of [roadsideCross, walkwayCross]) {
    if (!cross) continue;
    const x = Math.round(cross.x-left), y = Math.round(cross.y-top);
    if (x < -16 || x > ctx.canvas.width+16 || y < -10 || y > ctx.canvas.height+48) continue;
    objects.push({ depth: cross.y+7, draw: () => stoneCross(ctx,x,y,cross === roadsideCross) });
  }
  for (const p of stones) {
    const x = p.x-left-anchorX, y = p.y-top-anchorY;
    if (x+spriteWidth <= 0 || x >= ctx.canvas.width || y+spriteHeight <= 0 || y >= ctx.canvas.height) continue;
    const sprite = stoneSprite(p, plate);
    objects.push({depth:p.y+p.width/2, draw: () => {
      visibleStones.push(p);
      shown.set(p, sprite);
      ctx.drawImage(sprite.sheet, sprite.x, sprite.y, spriteWidth, spriteHeight, x, y, spriteWidth, spriteHeight);
    }});
  }
  for (const [w,s,e,n] of [...detail.roofs, ...mappedRoofs]) {
    const x = Math.round(eastPx(w)-left), y = Math.round(southPx(s)-top);
    const width = eastPx(e)-eastPx(w), height = southPx(s)-southPx(n);
    if (x+width+8 <= 0 || x-8 >= ctx.canvas.width || y+8 <= 0 || y-height-52 >= ctx.canvas.height) continue;
    objects.push({depth:southPx(s), draw: () => building(ctx,w,n,x,y,width,height)});
  }
}

// White stepped bases, with shallow figure detail at the western bend.
function stoneCross(ctx: CanvasRenderingContext2D, x: number, y: number, crucifix: boolean) {
  const box = (color: string, a: number, b: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x+a, y+b, w, h);
  };
  box('#496d38',-6,-4,20,14);
  box('#354e3e',-8,3,20,5);
  box('#51475b',-9,-9,18,16);
  box('#94939e',-8,2,16,4);
  box('#e8e4d7',-8,-8,16,11);
  box('#fffae8',-8,-8,16,2);
  box('#757484',-7,-11,14,12);
  box('#b7b6be',-6,-2,12,2);
  box('#f5f2e9',-6,-10,12,8);
  const top = crucifix ? -39 : -46;
  box('#555061',-2,top,5,-top-6);
  box('#555061',-9,top+8,19,5);
  box('#aaaab6',-1,top+1,3,-top-8);
  box('#aaaab6',-8,top+9,17,3);
  box('#fffbea',-1,top+1,2,-top-9);
  box('#fffbea',-8,top+9,16,2);
  if (crucifix) drawRelief(ctx,'corpus',x,y+top+8);
}

// Sunlit bevel, horizontal stone, front face, recessed side and outline.
const stoneColors = [
  ['#acaead','#797b7c','#555861','#454751','#353542'],
  ['#d3d4d0','#a6a7a5','#80818a','#696975','#474553'],
  ['#e1e1dc','#b9bab5','#93949a','#747581','#50505b'],
  ['#f3f1e7','#cbccc8','#a1a2a4','#7d8089','#52525c'],
  ['#fffdf3','#e5e4db','#c0beba','#969598','#62616a'],
  ['#fffef9','#f8f8f1','#dbdcd8','#adb0b3','#73737a']
];

// At walking scale the two engravings read as dark silhouettes either side of
// the lettering. The brick sits in front of the sloped face on the same slab.
const artistSlant = [
  '....kkkkk....',
  '.kkkhhhhwkkk.',
  '.khwwwwwwwmsk',
  '.kwdwwwwwdwsk',
  '.kdwmssmddmsk',
  'kwdwwwwwwwmsk',
  'kwwwwwwwwmmsk',
  'kmmmmmmmmmskk',
  'ksmssshhhskk.',
  '.kkkkkrrrk...',
];
const granite: Record<string, string> = {
  k:'#47445e', s:'#797f9c', m:'#a0b2ca', w:'#d3e2ea', h:'#fff4d8', d:'#353549', r:'#b65e44',
};

// Wider views double a named stone's plate where it fits in the foot half of
// the slab, so the stones that open a name stay findable. A standing marker
// sits mid-slab and keeps a few pixels of room. A carved design such as the
// fairy and palette slant covers its plate, so it keeps the small one.
function plateSize(stone: Stone, plate: number) {
  if (plate < 2 || !stone.named || inscriptions[stone.key]?.design) return 1;
  const room = stone.length/2 - (stone.form?.standing || markerPosition(stone) === 'center' ? 5 : 2);
  return Math.max(1, Math.min(2, Math.floor(room/4), Math.floor((stone.width-2)/2)));
}

function monument(ctx: CanvasRenderingContext2D, x: number, y: number, stone: Stone, plate = 1) {
  const {tone, length, width, gray} = stone;
  const [light,face,front,side,ink] = stoneColors[tone];
  const top = `rgb(${gray},${gray},${gray-3})`;
  const height = stone.form?.height ?? stone.survey?.height;
  const h = height === undefined ? 2 : Math.max(1, Math.round(height*scale));
  const left = -Math.floor(length/2), back = -Math.floor(width/2);
  const offset = (i: number) => tilt(stone,i);
  const box = (color: string, a: number, b: number, w: number, d: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x+a,y+b,w,d);
  };
  // A continuous stone top, with a single lip above the shaded vertical face.
  box('#42603f',left+2,back+3,length,width);
  for (let i=left; i<left+length; i++) {
    const v = back+offset(i);
    box(ink,i,v,1,width+1);
    box(i < left+length-2 ? front : side,i,v+width-h,1,h);
    if (h>3) box(side,i,v+width-1,1,1);
    box(top,i,v-h,1,width);
    box(light,i,v-h,1,1);
    if (i===left+length-1) box(front,i,v-h,1,width);
  }
  if (h >= 5) {
    for (let i=left; i<left+length; i++) {
      const edge = back+width+offset(i)-h;
      box(side,i,edge,1,1);
      box(light,i,edge-1,1,1);
      if (h >= 9) box(front,i,back+width+offset(i)-2,1,2);
    }
  }
  // A cluster of high returns supports a raised edge, but no specific symbol.
  const end = stone.survey?.endRise;
  if (end) {
    const u = end > 0 ? left+length-4 : left+1;
    const d = Math.round(Math.abs(end)*scale);
    const v = offset(u)-h-d;
    box(ink,u,v,3,d+1);
    box(front,u,v,2,d);
    box(light,u,v,3,1);
  }
  const recipe = headstones[stone.key];
  const position = markerPosition(stone);
  if (stone.named) {
    // Brass plate on the foot end of the top surface, clear of the marker.
    const u = position === 'E' ? left+2 : left+length-2-4*plate;
    const v = back+offset(u)-h+Math.max(1, Math.floor(width/2)-plate);
    box('#3b2b2c',u-1,v-1,4*plate+2,2*plate+2);
    box('#d9a441',u,v,4*plate,2*plate);
    box('#ffe39a',u,v,3*plate,plate);
  }
  if (inscriptions[stone.key]?.design === 'fairy-palette') {
    const right = left + length;
    artistSlant.forEach((row, j) => {
      for (let i=0; i<row.length; i++) {
        if (row[i] !== '.') box(granite[row[i]],right-row.length+i,offset(right)-h-7+j,1,1);
      }
    });
    return;
  }
  const sprite = recipe && walkingMarker(recipe);
  if (sprite) {
    // The reviewed marker, face-on like the fairy and palette slant, at the
    // end where it stands. Keep it inside the footprint.
    const wide = sprite.grid[0].length, high = sprite.grid.length;
    const west = position === 'W';
    // One wide monument over two mapped plots stands once, on the seam. The
    // southern plot draws it, after its northern neighbour.
    // Compare keys to choose the plot that draws, and drawn rows for the seam.
    const pair = recipe.shared && headstones[recipe.shared] ? recipe.shared.split(',').map(Number) : undefined;
    const [ownX, ownY] = stone.key.split(',').map(Number);
    if (pair && (pair[1] > ownY || (pair[1] === ownY && pair[0] > ownX))) return;
    const lift = pair ? Math.max(-12, Math.round((placed(pair)[1] - stone.y) / 2)) : 0;
    const u = position === 'center' ? -Math.floor(wide / 2) : west ? left + 1 : left + length - wide - 1;
    const v = offset(u + (wide >> 1)) - h - high + 2 + lift;
    sprite.grid.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] !== '.') box(sprite.colors[row[i]], u + i, v + j, 1, 1);
      }
    });
    const bloom = recipe.flowers?.[0];
    if (bloom && recipe.vases) {
      const color = bouquets[(bloom === 'blue' ? 'purple' : bloom) as keyof typeof bouquets];
      const f = recipe.vases === 'left' !== west ? u - 2 : u + wide + 1;
      box('#474453', f, v + high - 4, 2, 3);
      box('#34553b', f - 1, v + high - 7, 4, 3);
      box(color, f - 1, v + high - 8, 2, 2);
      box(color, f + 1, v + high - 7, 2, 2);
    }
    return;
  }
  // A reviewed flat slab must not inherit a provisional upright or cross.
  const form = recipe && stone.form ? { ...stone.form, marker: undefined } : stone.form;
  if (!form) return;
  // The photographed end can vary across the same row. Keep raised details
  // inside the footprint and sort the whole monument by its ground contact.
  const east = form.end === 'E';
  const a = form.standing ? 0 : east ? left+length-4 : left+3;
  const foot = offset(a)-h;
  const rise = Math.round((form.markerHeight ?? 1)*scale);
  if (form.marker === 'cross') {
    const high = Math.min(13,Math.max(7,rise));
    const arm = Math.min(3,Math.floor((width-1)/2));
    const bar = foot-high+Math.round(high/3);
    box(ink,a-2,foot-high-1,4,high+3);
    box(ink,a-arm-1,bar-1,arm*2+2,4);
    box('#fffaf0',a-1,foot-high,2,high);
    box('#fffaf0',a-arm,bar,arm*2,2);
    box(side,a-2,foot,5,2);
    box(face,a-2,foot,4,1);
  } else if (form.marker) {
    const [rim, panel, bevel, edge, border] = form.dark
      ? ['#898490','#4a4651','#3d3743','#312d3a','#262436'] : stoneColors[tone];
    const slant = form.marker === 'slant';
    const high = slant ? Math.min(5,Math.max(3,rise)) : Math.min(12,Math.max(5,rise));
    const topY = foot-high;
    box(border,a-2,topY,5,high+2);
    box(edge,a+1,topY+1,1,high);
    box(panel,a-1,topY+1,2,high-1);
    box(rim,a-1,topY,3,1);
    if (form.marker === 'arch') {
      box(border,a-1,topY-1,3,1);
      box(rim,a,topY-1,1,1);
      box(bevel,a-1,topY+1,2,1);
    } else if (form.marker === 'double') {
      // A shared granite base and two separately bevelled tablets.
      box(border,a-5,foot,11,3);
      box(rim,a-4,foot,9,1);
      box(border,a-4,topY-1,4,high+1);
      box(panel,a-3,topY,2,high);
      box(rim,a-3,topY-1,2,1);
      box(border,a,topY,4,high+1);
      box(panel,a+1,topY+1,2,high-1);
      box(rim,a+1,topY,2,1);
      box(bevel,a,topY+2,1,high-2);
    } else if (slant) {
      box(bevel,a+2,topY+2,2,high-1);
      box(rim,a+1,topY+1,2,1);
    }
    box(border,a-2,foot+1,6,2);
    box(edge,a-3,foot+1,6,1);
    box(bevel,a-3,foot,6,2);
    box(rim,a-3,foot,4,1);
  }
  if (form.flowers) {
    // Without a located bouquet, set it on the slab beside the marker, clear
    // of it: the bouquet spans 8 pixels and the marker up to 11.
    const clear = !form.marker ? 5 : form.marker === 'double' ? 10 : 8;
    const target = form.flowerOffset === undefined ? a + (east ? -clear : clear)
      : Math.round(form.flowerOffset*length);
    const u = form.standing ? 2 : Math.max(left+3, Math.min(left+length-3, target));
    const v = form.standing ? foot-rise+2 : offset(u)-h;
    box(side,u-1,v+1,4,1);
    box('#474453',u-1,v-2,3,4);
    box('#91a1a1',u-1,v-2,1,3);
    box('#254e3e',u-3,v-5,6,3);
    box('#34553b',u+1,v-7,2,3);
    box('#728842',u-4,v-4,3,2);
    box('#547639',u-4,v-8,2,3);
    box('#97ac4f',u+2,v-5,2,2);
    box(bouquets[form.flowers],u-2,v-7,3,4);
    box(bouquets[form.flowers],u+1,v-6,2,2);
    box(bouquets[form.flowers],u-1,v-3,2,1);
    box('#fff2be',u-2,v-7,1,1);
    box('#ffda6f',u,v-5,1,1);
  }
}
