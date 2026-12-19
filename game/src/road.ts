import detail from '../../world/holy-rosary-detail.json' with { type: 'json' };
import grid from '../../world/generated/holy-rosary-tiles.json' with { type: 'json' };

// American Legion Road, the Louis Street spur and the service lanes. June 2022
// street views and the NAIP aerial show the roads as weathered gray asphalt
// with no paint: tar-sealed cracks, a sealed joint just off centre, darker cut
// patches in the wheel paths and a crumbling edge into the grass. The east
// service lane is crushed limestone with compacted wheel tracks. The other
// lanes are classified by their tone in the aerial. The surface follows those
// observations. The position of each individual crack, patch and stone is
// illustrative.
const [west, north] = grid.origin_northwest_m;
const scale = 16 / grid.cell_metres, cell = 16, fillet = 24;
export const roadWidth = 44;

type Surface = 'asphalt' | 'gravel';
type Segment = { way: number; offset: number; x: number; y: number; ux: number; uy: number; length: number };
// Ways are listed in priority order. An earlier way keeps its surface where
// it crosses a later one, as the gravel lanes do across the asphalt lane.
const ways: { surface: Surface; half: number }[] = [];
const segments: Segment[] = [];
function addWay(surface: Surface, half: number, points: number[][]) {
  const way = ways.push({ surface, half }) - 1;
  let offset = 0;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1], dx = points[i][0] - x, dy = points[i][1] - y;
    const length = Math.hypot(dx, dy);
    segments.push({ way, offset, x, y, ux: dx / length, uy: dy / length, length });
    offset += length;
  }
}
// Consecutive road segments that share an endpoint form one road with a
// continuous distance along it, so cracks and patches run across the joint.
const px = (e: number, n: number) => [Math.round((e - west) * scale), Math.round((north - n) * scale)];
let road: number[][] = [];
for (const [a, b, c, d] of detail.roads) {
  const start = px(a, b);
  if (road.length && road.at(-1)!.join() !== start.join()) { addWay('asphalt', roadWidth / 2, road); road = []; }
  if (!road.length) road.push(start);
  road.push(px(c, d));
}
addWay('asphalt', roadWidth / 2, road);
// Cut each corner twice so the loops turn on curves, as in the aerial.
function rounded(points: number[][]) {
  for (let pass = 0; pass < 2; pass++) {
    points = [points[0], ...points.slice(1).flatMap((b, i) => {
      const a = points[i];
      return [[.75 * a[0] + .25 * b[0], .75 * a[1] + .25 * b[1]], [.25 * a[0] + .75 * b[0], .25 * a[1] + .75 * b[1]]];
    }).slice(1, -1), points.at(-1)!];
  }
  return points;
}
for (const lane of detail.lanes) {
  addWay(lane.surface as Surface, lane.width * scale / 2,
    rounded(lane.points.map(([e, n]) => [(e - west) * scale, (north - n) * scale])));
}

// Index the segments near each walking cell, so a pixel tests only those.
const index: Segment[][] = [];
for (const seg of segments) {
  const reach = ways[seg.way].half + fillet + cell;
  const xs = [seg.x, seg.x + seg.ux * seg.length], ys = [seg.y, seg.y + seg.uy * seg.length];
  for (let row = Math.max(0, Math.floor((Math.min(...ys) - reach) / cell)); row <= Math.min(grid.height - 1, (Math.max(...ys) + reach) / cell); row++) {
    for (let col = Math.max(0, Math.floor((Math.min(...xs) - reach) / cell)); col <= Math.min(grid.width - 1, (Math.max(...xs) + reach) / cell); col++) {
      const rx = (col + .5) * cell - seg.x, ry = (row + .5) * cell - seg.y;
      const along = Math.max(0, Math.min(seg.length, rx * seg.ux + ry * seg.uy));
      if (Math.hypot(rx - seg.ux * along, ry - seg.uy * along) <= reach) (index[row * grid.width + col] ??= []).push(seg);
    }
  }
}

function hash(a: number, b: number, c: number) {
  let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return (h ^ (h >>> 16)) >>> 0;
}

// f is the distance outside a way's nominal edge, negative inside it.
type Hit = { way: number; f: number; s: number; t: number; inside: boolean };
// The worn edge wanders a pixel or two, with small bites where it has broken up.
function edge(hit: Hit) {
  const side = hit.t < 0 ? 1 : 2;
  const wander = Math.round(1.2 * Math.sin(hit.s / 23 + hit.way * 5 + side * 3) + .6 * Math.sin(hit.s / 9 + side));
  return wander - (hash(Math.floor(hit.s / 3), hit.way * 4 + side, 7) % 11 === 0 ? 1 : 0);
}

// Round the inner corners where one way meets another. A way keeps its own
// surface inside its edge. The flared corners take the later way's surface,
// so a lane opens onto the road through its own gravel apron.
function wayAt(x: number, y: number) {
  const near = index[Math.floor(y / cell) * grid.width + Math.floor(x / cell)];
  if (!near) return;
  const best: Hit[] = [];
  for (const seg of near) {
    const rx = x - seg.x, ry = y - seg.y, raw = rx * seg.ux + ry * seg.uy;
    const along = Math.max(0, Math.min(seg.length, raw));
    const f = Math.hypot(rx - seg.ux * along, ry - seg.uy * along) - ways[seg.way].half;
    if (best[seg.way] && best[seg.way].f <= f) continue;
    best[seg.way] = { way: seg.way, f, s: seg.offset + along, t: ry * seg.ux - rx * seg.uy,
      inside: raw >= 0 && raw <= seg.length };
  }
  const hits = best.filter(Boolean);
  let f = Infinity;
  hits.forEach((a, i) => {
    f = Math.min(f, a.f);
    for (const b of hits.slice(i + 1)) {
      if (!a.inside || !b.inside) continue;
      const k = Math.min(fillet, 1.1 * Math.min(ways[a.way].half, ways[b.way].half));
      const h = Math.max(k - Math.abs(a.f - b.f), 0);
      f = Math.min(f, Math.min(a.f, b.f) - h * h / (4 * k));
    }
  });
  const hit = hits.find(h => h.f < edge(h)) ?? hits.findLast(h => h.f < fillet) ?? hits[0];
  return { ...hit, f };
}

const rgba = (hex: string) => [...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), 255];
// Oxidised asphalt is a warm light gray in the street views. Tar seals and
// fresh patches are darker and slightly cooler, like the stone outlines. The
// limestone is lighter and cooler, with the brightest stones on the crown.
const colors = Object.fromEntries(Object.entries({
  base: '#aeab9f', ravel: '#b9b5a9', rim: '#86817a', rimLight: '#99938a',
  chipLight: '#c3bfb3', chipDark: '#94918a', skin: '#a09d95',
  tar: '#57555c', tarSoft: '#6c6a6f',
  patch: '#7f7d7c', patchChip: '#8c8a88', patchRim: '#5f5d63',
  oldPatch: '#918e88', oldChip: '#9c9992', oldRim: '#6f6d70',
  gravel: '#bebfb9', track: '#b4b5ae', loose: '#b0b1aa', soil: '#9e8b6b', damp: '#aeafa8',
  gravelLight: '#d6d6cf', gravelMid: '#a9aaa3', gravelDark: '#94958f',
  stoneLight: '#e6e5dd', stoneMid: '#c9c9c2', stoneDark: '#8f908a',
}).map(([name, hex]) => [name, rgba(hex)]));
const stone = [colors.stoneLight, colors.stoneMid, colors.stoneMid, colors.stoneDark];
const shadows = { asphalt: '#77747a', gravel: '#9d9d96' };

// The surface under a point, if it lies inside a road or lane.
function surfaceAt(x: number, y: number, margin = 0) {
  const hit = wayAt(x, y);
  return hit && hit.f < edge(hit) + margin ? ways[hit.way].surface : undefined;
}
export const onRoad = (x: number, y: number, margin = 0) => !!surfaceAt(x, y, margin);
export const groundShadow = (x: number, y: number) => {
  const surface = surfaceAt(x, y);
  return surface && shadows[surface];
};

// The sealed joint runs a few pixels off centre, with short unsealed gaps
// and wider overbanding where the crack spread.
const seamAt = (s: number, way: number) =>
  -3 + Math.round(2.4 * Math.sin(s / 33 + way * 2) + 1.1 * Math.sin(s / 12 + way));
function seam(s: number, t: number, way: number) {
  const at = seamAt(s, way);
  if (hash(Math.floor(s / 14), way, 11) % 3 === 0) return;
  if (t === at) return colors.tar;
  if (t === at + 1 && hash(Math.floor(s / 8), way, 12) % 3 === 0) return colors.tarSoft;
}

// Sealed transverse cracks meander across one or both halves of the road.
function transverse(s: number, t: number, way: number) {
  const k = Math.floor(s / 52), h = hash(k, way, 21);
  if (h % 4 === 0) return false;
  const kind = (h >>> 4) % 3, joint = seamAt(s, way);
  if ((kind === 1 && t > joint) || (kind === 2 && t < joint)) return false;
  const at = k * 52 + 6 + (h >>> 8) % 40;
  return s === at + Math.round(1.8 * Math.sin(t / 5.3 + k) + .9 * Math.sin(t / 2.6 + 2 * k));
}

// Short runs of edge cracking wander a few pixels inside the edge.
function edgeCrack(s: number, t: number, way: number, half: number) {
  const side = t < 0 ? -1 : 1, k = Math.floor(s / 18);
  if (hash(k, way * 3 + side, 31) % 5) return false;
  return t === side * (half - 6) + Math.round(1.4 * Math.sin(s / 4.5 + k));
}

// Rectangular cut patches over the wheel paths and joint. A tar seal marks
// each cut edge. Older patches have weathered closer to the original surface.
function patch(s: number, t: number, way: number, half: number, x: number, y: number) {
  for (const k of [Math.floor(s / 64), Math.floor(s / 64) - 1]) {
    const h = hash(k, way, 41);
    if (h % 5 > 1) continue;
    const length = 10 + (h >>> 3) % 7 * 2, width = 8 + (h >>> 6) % 4 * 2;
    const centre = [-Math.round(half / 2), Math.round(half * .41), -3][(h >>> 15) % 3];
    const s0 = k * 64 + 4 + (h >>> 9) % 40, t0 = centre - width / 2;
    if (s < s0 || s >= s0 + length || t < t0 || t >= t0 + width) continue;
    const old = (h >>> 18) % 3 === 0;
    if (s === s0 || s === s0 + length - 1 || t === t0 || t === t0 + width - 1) return old ? colors.oldRim : colors.patchRim;
    return hash(x >> 1, y >> 1, 43) % 8 ? (old ? colors.oldPatch : colors.patch) : (old ? colors.oldChip : colors.patchChip);
  }
}

// Thin skin patches on asphalt and damp hollows in gravel, on a 2 px grid.
function skin(s: number, t: number, way: number, half: number) {
  const k = Math.floor(s / 96), h = hash(k, way, 51);
  if (h % 3) return false;
  const cs = k * 96 + 12 + (h >>> 4) % 70, ct = [-(half - 9), half - 9, 2][(h >>> 10) % 3];
  const rs = 9 + (h >>> 12) % 6, rt = 5 + (h >>> 16) % 3;
  const qs = (s >> 1) * 2 + 1, qt = (t >> 1) * 2 + 1;
  return ((qs - cs) / rs) ** 2 + ((qt - ct) / rt) ** 2 < 1 ||
    ((qs - cs - rs * .7) / (rs * .6)) ** 2 + ((qt - ct + 2) / (rt * .8)) ** 2 < 1;
}

function asphalt(s: number, t: number, way: number, half: number, inset: number, x: number, y: number) {
  if (inset < 1) return hash(x, y, 3) % 5 ? colors.rim : colors.rimLight;
  const patched = patch(s, t, way, half, x, y);
  if (patched) return patched;
  const sealed = seam(s, t, way);
  if (sealed) return sealed;
  if (transverse(s, t, way) || edgeCrack(s, t, way, half)) return colors.tar;
  const chip = hash(x >> 1, y, 61) % 100;
  if (inset < 3) return chip < 12 ? colors.chipDark : colors.ravel;
  if (skin(s, t, way, half)) return chip < 4 ? colors.chipDark : colors.skin;
  // Traffic has polished the wheel paths, leaving fewer loose chips.
  const wheel = Math.abs(t + Math.round(half * .45)) <= 3 || Math.abs(t - Math.round(half * .41)) <= 3;
  if (chip < (wheel ? 1 : 3)) return colors.chipLight;
  if (chip < (wheel ? 3 : 5)) return colors.chipDark;
  return colors.base;
}

// Loose stone spills past the edge and grass creeps in. Two compacted wheel
// tracks hold fewer loose stones than the crown and shoulders.
function gravel(s: number, t: number, way: number, half: number, inset: number, x: number, y: number) {
  const grain = hash(x >> 1, y, 71) % 100, clump = hash(x >> 1, y >> 1, 81) % 100;
  if (inset <= 0) return grain < 10 ? colors.loose : undefined;
  if (inset < 2 && clump < 24) return clump < 18 ? undefined : colors.soil;
  if (clump > 95) return stone[(x & 1) + 2 * (y & 1)];
  if (skin(s, t, way, half)) return grain < 5 ? colors.gravelDark : colors.damp;
  const track = Math.abs(Math.abs(t + .5) - half * .42) < 2.5;
  if (grain < (track ? 2 : 6)) return colors.gravelLight;
  if (grain < (track ? 5 : 10)) return colors.gravelMid;
  if (grain < (track ? 6 : 12)) return colors.gravelDark;
  return track ? colors.track : colors.gravel;
}

function surface(x: number, y: number) {
  const hit = wayAt(x + .5, y + .5);
  if (!hit) return;
  const { surface, half } = ways[hit.way], inset = edge(hit) - hit.f, loose = surface === 'gravel';
  if (inset <= (loose ? -1 : 0)) return;
  return (loose ? gravel : asphalt)(Math.floor(hit.s), Math.floor(hit.t), hit.way, half, inset, x, y);
}

// Paint world pixels directly so the texture stays crisp and continuous
// across cached ground sections.
export function paintRoads(ctx: CanvasRenderingContext2D, left: number, top: number) {
  left = Math.round(left); top = Math.round(top);
  const { width, height } = ctx.canvas, image = ctx.getImageData(0, 0, width, height);
  let painted = false;
  for (let row = Math.max(0, Math.floor(top / cell)); row < Math.min(grid.height, Math.ceil((top + height) / cell)); row++) {
    for (let col = Math.max(0, Math.floor(left / cell)); col < Math.min(grid.width, Math.ceil((left + width) / cell)); col++) {
      if (!index[row * grid.width + col]) continue;
      for (let y = Math.max(row * cell, top); y < Math.min((row + 1) * cell, top + height); y++) {
        for (let x = Math.max(col * cell, left); x < Math.min((col + 1) * cell, left + width); x++) {
          const color = surface(x, y);
          if (color) { image.data.set(color, ((y - top) * width + x - left) * 4); painted = true; }
        }
      }
    }
  }
  if (painted) ctx.putImageData(image, 0, 0);
}
