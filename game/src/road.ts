import detail from '../../world/holy-rosary-detail.json' with { type: 'json' };
import grid from '../../world/generated/holy-rosary-tiles.json' with { type: 'json' };

// American Legion Road and the Louis Street spur. June 2022 street views and
// the NAIP aerial show weathered gray asphalt with no paint: tar-sealed cracks,
// a sealed joint just off centre, darker cut patches in the wheel paths and a
// crumbling edge into the grass. The surface follows those observations. The
// position of each individual crack and patch is illustrative.
const [west, north] = grid.origin_northwest_m;
const scale = 16 / grid.cell_metres;
export const roadWidth = 44;
const half = roadWidth / 2, fillet = 24;

// Consecutive segments that share an endpoint form one road with a
// continuous distance along it, so cracks and patches run across the joint.
let road = -1, offset = 0, end = '';
const segments = detail.roads.map(([a, b, c, d]) => {
  if ([a, b].join() !== end) { road++; offset = 0; }
  end = [c, d].join();
  const x = Math.round((a - west) * scale), y = Math.round((north - b) * scale);
  const dx = Math.round((c - west) * scale) - x, dy = Math.round((north - d) * scale) - y;
  const length = Math.hypot(dx, dy);
  const segment = { road, offset, x, y, ux: dx / length, uy: dy / length, length };
  offset += length;
  return segment;
});
const bounds = Array.from({ length: road + 1 }, (_, id) => {
  const parts = segments.filter(s => s.road === id);
  const xs = parts.flatMap(s => [s.x, s.x + s.ux * s.length]);
  const ys = parts.flatMap(s => [s.y, s.y + s.uy * s.length]);
  const pad = half + fillet;
  return [Math.floor(Math.min(...xs) - pad), Math.floor(Math.min(...ys) - pad),
    Math.ceil(Math.max(...xs) + pad), Math.ceil(Math.max(...ys) + pad)];
});

function hash(a: number, b: number, c: number) {
  let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return (h ^ (h >>> 16)) >>> 0;
}

type Hit = { d: number; s: number; t: number; road: number; inside: boolean };
// Distance from the nearest road centreline, with rounded inner corners where
// a spur meets the through road. Texture follows the earliest road listed, so
// the through road keeps its surface across the junction.
function roadAt(px: number, py: number) {
  const best: Hit[] = [];
  for (const seg of segments) {
    const rx = px - seg.x, ry = py - seg.y, raw = rx * seg.ux + ry * seg.uy;
    const along = Math.max(0, Math.min(seg.length, raw));
    const d = Math.hypot(rx - seg.ux * along, ry - seg.uy * along);
    if (best[seg.road] && best[seg.road].d <= d) continue;
    best[seg.road] = { d, s: seg.offset + along, t: ry * seg.ux - rx * seg.uy, road: seg.road,
      inside: raw >= 0 && raw <= seg.length };
  }
  let d = Infinity;
  best.forEach((a, i) => {
    d = Math.min(d, a.d);
    for (const b of best.slice(i + 1)) {
      if (!a.inside || !b.inside) continue;
      const h = Math.max(fillet - Math.abs(a.d - b.d), 0);
      d = Math.min(d, Math.min(a.d, b.d) - h * h / (4 * fillet));
    }
  });
  const hit = best.find(h => h.d < half + 2) ?? best.reduce((a, b) => a.d <= b.d ? a : b);
  return { ...hit, d };
}

// The worn edge wanders a pixel or two, with small bites where it has broken up.
function edge(hit: Hit) {
  const side = hit.t < 0 ? 1 : 2;
  const wander = Math.round(1.2 * Math.sin(hit.s / 23 + hit.road * 5 + side * 3) + .6 * Math.sin(hit.s / 9 + side));
  return wander - (hash(Math.floor(hit.s / 3), hit.road * 4 + side, 7) % 11 === 0 ? 1 : 0);
}

export function onRoad(x: number, y: number) {
  const hit = roadAt(x, y);
  return hit.d < half + edge(hit);
}

const rgba = (hex: string) => [...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), 255];
// Oxidised asphalt is a warm light gray in the street views. Tar seals and
// fresh patches are darker and slightly cooler, like the stone outlines.
const colors = Object.fromEntries(Object.entries({
  base: '#aeab9f', ravel: '#b9b5a9', rim: '#86817a', rimLight: '#99938a',
  chipLight: '#c3bfb3', chipDark: '#94918a', skin: '#a09d95',
  tar: '#57555c', tarSoft: '#6c6a6f',
  patch: '#7f7d7c', patchChip: '#8c8a88', patchRim: '#5f5d63',
  oldPatch: '#918e88', oldChip: '#9c9992', oldRim: '#6f6d70',
}).map(([name, hex]) => [name, rgba(hex)]));
export const roadShadow = '#77747a';

// The sealed joint runs a few pixels off centre, with short unsealed gaps
// and wider overbanding where the crack spread.
const seamAt = (s: number, road: number) =>
  -3 + Math.round(2.4 * Math.sin(s / 33 + road * 2) + 1.1 * Math.sin(s / 12 + road));
function seam(s: number, t: number, road: number) {
  const at = seamAt(s, road);
  if (hash(Math.floor(s / 14), road, 11) % 3 === 0) return;
  if (t === at) return colors.tar;
  if (t === at + 1 && hash(Math.floor(s / 8), road, 12) % 3 === 0) return colors.tarSoft;
}

// Sealed transverse cracks meander across one or both halves of the road.
function transverse(s: number, t: number, road: number) {
  const k = Math.floor(s / 52), h = hash(k, road, 21);
  if (h % 4 === 0) return false;
  const kind = (h >>> 4) % 3, joint = seamAt(s, road);
  if ((kind === 1 && t > joint) || (kind === 2 && t < joint)) return false;
  const at = k * 52 + 6 + (h >>> 8) % 40;
  return s === at + Math.round(1.8 * Math.sin(t / 5.3 + k) + .9 * Math.sin(t / 2.6 + 2 * k));
}

// Short runs of edge cracking wander a few pixels inside the edge.
function edgeCrack(s: number, t: number, road: number) {
  const side = t < 0 ? -1 : 1, k = Math.floor(s / 18);
  if (hash(k, road * 3 + side, 31) % 5) return false;
  return t === side * (half - 6) + Math.round(1.4 * Math.sin(s / 4.5 + k));
}

// Rectangular cut patches over the wheel paths and joint. A tar seal marks
// each cut edge. Older patches have weathered closer to the original surface.
function patch(s: number, t: number, road: number, x: number, y: number) {
  for (const k of [Math.floor(s / 64), Math.floor(s / 64) - 1]) {
    const h = hash(k, road, 41);
    if (h % 5 > 1) continue;
    const length = 10 + (h >>> 3) % 7 * 2, width = 8 + (h >>> 6) % 4 * 2;
    const s0 = k * 64 + 4 + (h >>> 9) % 40, t0 = [-11, 9, -3][(h >>> 15) % 3] - width / 2;
    if (s < s0 || s >= s0 + length || t < t0 || t >= t0 + width) continue;
    const old = (h >>> 18) % 3 === 0;
    if (s === s0 || s === s0 + length - 1 || t === t0 || t === t0 + width - 1) return old ? colors.oldRim : colors.patchRim;
    return hash(x >> 1, y >> 1, 43) % 8 ? (old ? colors.oldPatch : colors.patch) : (old ? colors.oldChip : colors.patchChip);
  }
}

// Thin skin patches darken irregular areas, drawn on a 2 px grid.
function skin(s: number, t: number, road: number) {
  const k = Math.floor(s / 96), h = hash(k, road, 51);
  if (h % 3) return false;
  const cs = k * 96 + 12 + (h >>> 4) % 70, ct = [-(half - 9), half - 9, 2][(h >>> 10) % 3];
  const rs = 9 + (h >>> 12) % 6, rt = 5 + (h >>> 16) % 3;
  const qs = (s >> 1) * 2 + 1, qt = (t >> 1) * 2 + 1;
  return ((qs - cs) / rs) ** 2 + ((qt - ct) / rt) ** 2 < 1 ||
    ((qs - cs - rs * .7) / (rs * .6)) ** 2 + ((qt - ct + 2) / (rt * .8)) ** 2 < 1;
}

function surface(x: number, y: number) {
  const hit = roadAt(x + .5, y + .5);
  const inset = half + edge(hit) - hit.d;
  if (inset <= 0) return;
  if (inset < 1) return hash(x, y, 3) % 5 ? colors.rim : colors.rimLight;
  const s = Math.floor(hit.s), t = Math.floor(hit.t), road = hit.road;
  const patched = patch(s, t, road, x, y);
  if (patched) return patched;
  const sealed = seam(s, t, road);
  if (sealed) return sealed;
  if (transverse(s, t, road) || edgeCrack(s, t, road)) return colors.tar;
  const chip = hash(x >> 1, y, 61) % 100;
  if (inset < 3) return chip < 12 ? colors.chipDark : colors.ravel;
  if (skin(s, t, road)) return chip < 4 ? colors.chipDark : colors.skin;
  // Traffic has polished the wheel paths, leaving fewer loose chips.
  const wheel = Math.abs(t + 10) <= 3 || Math.abs(t - 9) <= 3;
  if (chip < (wheel ? 1 : 3)) return colors.chipLight;
  if (chip < (wheel ? 3 : 5)) return colors.chipDark;
  return colors.base;
}

// Paint world pixels directly so the texture stays crisp and continuous
// across cached ground sections.
export function paintRoads(ctx: CanvasRenderingContext2D, left: number, top: number) {
  left = Math.round(left); top = Math.round(top);
  for (const [x0, y0, x1, y1] of bounds) {
    const l = Math.max(x0, left), r = Math.min(x1, left + ctx.canvas.width);
    const u = Math.max(y0, top), b = Math.min(y1, top + ctx.canvas.height);
    if (l >= r || u >= b) continue;
    const image = ctx.getImageData(l - left, u - top, r - l, b - u);
    for (let y = u; y < b; y++) for (let x = l; x < r; x++) {
      const color = surface(x, y);
      if (color) image.data.set(color, ((y - u) * (r - l) + x - l) * 4);
    }
    ctx.putImageData(image, l - left, u - top);
  }
}
