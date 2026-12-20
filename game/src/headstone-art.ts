import { motifs } from './headstone-motifs';

// A close view of one marker, drawn on the same 240 × 170 grid as the fairy
// and palette card. Silhouettes, stone, finish and carvings come from a
// street-view recipe. Lettering stays in the page so it remains selectable.
export type Motif = [name: string, at: string];
export type Headstone = {
  shape: string;
  stone: string;
  finish?: string;
  base?: string;
  baseStone?: string;
  tomb?: string;
  tombStone?: string;
  end?: string;
  width?: string;
  height?: string;
  panels?: number;
  motifs?: Motif[];
  photo?: number;
  vases?: string;
  vaseStone?: string;
  flowers?: string[];
  lettering?: string;
  extras?: string[];
  seen?: string;
  // The other mapped plot under the same wide monument.
  shared?: string;
  // Stacked base tiers under the marker, 2 or 3.
  steps?: number;
};
export type Panel = { x: number; y: number; w: number; h: number };

export const W = 240, H = 170;

// Outline, deep, dark, mid, face, light and highlight.
const stones: Record<string, string[]> = {
  'gray': ['#383650','#666c89','#7c849f','#a4b1c8','#c2d0dc','#d8e0e2','#fdf2d9'],
  'light-gray': ['#46445a','#7a8096','#959cb1','#bcc5d3','#d4dbe3','#e6eaea','#fff6e2'],
  'white': ['#4a4658','#8f8c9c','#b3b0bd','#d6d3d9','#ebe7e6','#f7f3ee','#fffaf0'],
  'concrete': ['#4f4a52','#8b8379','#a89f94','#c8beb0','#dcd3c4','#ebe3d4','#fff6e4'],
  'blue-gray': ['#2f3448','#525d78','#66728f','#8796b0','#a0aec6','#bccadb','#e6edf2'],
  'dark-gray': ['#24232f','#3d4051','#4f5368','#666b81','#7b8197','#979db0','#c9ccd6'],
  'black': ['#101019','#1c1d2b','#262838','#33364a','#2b2e42','#474c68','#8d93ad'],
  'pink': ['#4a3440','#8a6470','#a87b84','#c39aa0','#d6b2b4','#e6c8c6','#fbe6dc'],
  'red': ['#2e1a22','#5c2d34','#743b40','#8d4c4c','#a25d57','#ba7768','#e6a88e'],
  'mahogany': ['#24151a','#4c2529','#5f3033','#763f3e','#874c48','#a0645a','#d49a82'],
  'brown': ['#2f2420','#5a4436','#6e5442','#87684f','#9c7c60','#b59474','#e2c6a0'],
  'tan': ['#4d4033','#8e7a60','#a99173','#c3aa88','#d6bf9c','#e6d2b0','#fbedd0'],
  'bronze': ['#2e2414','#5e4628','#7a5c30','#96743c','#b08c4a','#c8a560','#ecd08a'],
};
const dark = new Set(['black','dark-gray','mahogany','red']);
export const tones = (name = 'gray') => stones[name] ?? stones.gray;
const blooms: Record<string, string[]> = {
  red: ['#c23a34','#ed5540','#ff8a6a'], pink: ['#d4688a','#ff91af','#ffc4d4'],
  orange: ['#d9682e','#ff9046','#ffc07a'], yellow: ['#d9a02a','#ffc641','#fff09a'],
  purple: ['#7f4f9e','#af78ca','#dcb4ee'], blue: ['#4f6fbf','#7da0ea','#c0d6ff'],
  white: ['#c9c2bc','#fff9e6','#ffffff'],
};

type Mask = (x: number, y: number) => boolean;
type Box = { x: number; y: number; w: number; h: number };

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296;
}
function hash(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

// Silhouettes are tested on a two-pixel grid so curves step like the mill art.
function step(mask: Mask): Mask {
  return (x, y) => mask(x - (x & 1) + 1, y - (y & 1) + 1);
}
function heart(cx: number, cy: number, r: number): Mask {
  return (x, y) => {
    const u = (x - cx) / r, v = (cy - y) / r + .25;
    const a = u*u + v*v - 1;
    return a*a*a - u*u*v*v*v <= 0;
  };
}
function silhouette(shape: string, b: Box): { mask: Mask; panels: Box[] } {
  const {x, y, w, h} = b;
  const r = x + w, bottom = y + h, cx = x + w / 2;
  const inRect = (px: number, py: number) => px >= x && px < r && py >= y && py < bottom;
  const plain = [{ x: x + 14, y: y + 16, w: w - 28, h: h - 28 }];
  switch (shape) {
    case 'serpentine': {
      const top = (px: number) => {
        // A level crown rolls over into lower shoulders with a small reverse curve.
        const d = Math.abs((px - x) / w - .5) * 2;
        const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
        return y + h * .17 * smooth(.3, .78, d) - h * .045 * Math.sin(Math.max(0, d - .78) / .22 * Math.PI);
      };
      return { mask: step((px, py) => inRect(px, py) && py >= top(px)), panels: [{ x: x+16, y: y+h*.24, w: w-32, h: h*.66 }] };
    }
    case 'round': case 'segment': case 'oval': case 'teardrop': {
      const rise = shape === 'segment' ? h * .16 : Math.min(w / 2, h * .45);
      return {
        mask: step((px, py) => {
          if (shape === 'oval') return ((px-cx)/(w/2))**2 + ((py-y-h/2)/(h/2))**2 <= 1;
          if (!inRect(px, py)) return false;
          if (py >= y + rise) return true;
          const dx = (px - cx) / (w / 2), dy = (y + rise - py) / rise;
          if (shape === 'teardrop') return dx*dx + dy*dy <= 1 || (dy < 1.6 && Math.abs(dx) < (1.6 - dy) * .4);
          return dx * dx + dy * dy <= 1;
        }),
        panels: [{ x: x+16, y: y + rise*.75 + 6, w: w-32, h: h - rise*.75 - 18 }],
      };
    }
    case 'peak': case 'gothic': {
      const rise = h * (shape === 'peak' ? .24 : .4);
      return {
        mask: step((px, py) => {
          if (!inRect(px, py)) return false;
          if (py >= y + rise) return true;
          const t = Math.abs(px - cx) / (w / 2);
          // A gable is straight. A pointed arch rises vertically from its
          // shoulders and its two curves meet at the crown.
          return py >= y + rise * (shape === 'peak' ? t : 1 - Math.pow(1 - t, .55));
        }),
        panels: [{ x: x+16, y: y + rise + 4, w: w-32, h: h - rise - 16 }],
      };
    }
    case 'heart': {
      const rr = Math.min(w / 2.3, h / 2.3);
      return { mask: step(heart(cx, y + rr * 1.3, rr)), panels: [{ x: cx - rr*.8, y: y + rr*.55, w: rr*1.6, h: rr*1.05 }] };
    }
    case 'double-heart': {
      const rr = Math.min(w / 3.9, h / 2.5);
      const a = heart(cx - rr * .82, y + rr * 1.3, rr), c = heart(cx + rr * .82, y + rr * 1.5, rr);
      return {
        mask: step((px, py) => a(px, py) || c(px, py)),
        panels: [{ x: cx - rr*1.6, y: y + rr*.6, w: rr*1.4, h: rr*.95 }, { x: cx + rr*.2, y: y + rr*.8, w: rr*1.4, h: rr*.95 }],
      };
    }
    case 'cross': case 'celtic': {
      const bar = w * .3, armY = y + h * .2, armH = h * .2;
      return {
        mask: step((px, py) => (Math.abs(px - cx) < bar / 2 && py >= y && py < bottom) ||
          (px >= x && px < r && py >= armY && py < armY + armH) ||
          (shape === 'celtic' && Math.abs(Math.hypot(px - cx, py - armY - armH / 2) - h * .22) < 4)),
        panels: [{ x: cx - bar/2 + 3, y: armY + armH + 6, w: bar - 6, h: bottom - armY - armH - 14 }],
      };
    }
    case 'cross-top': {
      const body = y + h * .3;
      return {
        mask: step((px, py) => (inRect(px, py) && py >= body) ||
          (Math.abs(px - cx) < w * .07 && py >= y && py < body + 2) ||
          (Math.abs(px - cx) < w * .17 && py >= y + h * .07 && py < y + h * .07 + w * .1)),
        panels: [{ x: x+16, y: body + 12, w: w-32, h: bottom - body - 22 }],
      };
    }
    case 'book': {
      const top = (px: number) => y + h * .1 + Math.abs(px - cx) / (w / 2) * -h * .06 + (Math.abs(px - cx) < 4 ? h * .05 : 0)
        + Math.sin(Math.abs(px - cx) / (w / 2) * Math.PI) * -h * .05;
      return {
        mask: step((px, py) => inRect(px, py) && py >= top(px)),
        panels: [{ x: x + 12, y: y + h*.22, w: w/2 - 18, h: h*.62 }, { x: cx + 6, y: y + h*.22, w: w/2 - 18, h: h*.62 }],
      };
    }
    case 'double': {
      const gap = 8, tw = (w - gap) / 2;
      const one = (px: number, py: number, left: number) => px >= left && px < left + tw && py >= y + 6 + (px - left < 6 ? 2 : 0) && py < bottom;
      return {
        mask: step((px, py) => one(px, py, x) || one(px, py, x + tw + gap)),
        panels: [{ x: x + 10, y: y + 20, w: tw - 20, h: h - 32 }, { x: x + tw + gap + 10, y: y + 20, w: tw - 20, h: h - 32 }],
      };
    }
    case 'companion': {
      // Two name tablets either side of a narrower, taller centre column.
      const cw = Math.round(w * .16 / 2) * 2, tw = (w - cw) / 2, rise = Math.round(h * .12);
      const mid = x + tw;
      return {
        mask: step((px, py) => (inRect(px, py) && py >= y + rise) || (px >= mid && px < mid + cw && py >= y && py < bottom)),
        panels: [{ x: x + 10, y: y + rise + 12, w: tw - 18, h: h - rise - 24 }, { x: mid + cw + 8, y: y + rise + 12, w: tw - 18, h: h - rise - 24 }],
      };
    }
    case 'wave': {
      const top = (px: number) => {
        const t = (px - x) / w;
        return y + h * .42 - h * .42 * Math.pow(Math.max(0, t - .15) / .85, 1.6) + (t > .9 ? (t - .9) * h * 2.5 : 0);
      };
      return { mask: step((px, py) => inRect(px, py) && py >= top(px)), panels: [{ x: x + 16, y: y + h * .48, w: w * .62, h: h * .42 }] };
    }
    case 'obelisk': case 'column': {
      const tw = w * .42;
      return {
        mask: step((px, py) => py >= y && py < bottom && Math.abs(px - cx) < tw / 2 * (shape === 'obelisk' ? .7 + .3 * (py - y) / h : 1)
          && (shape !== 'obelisk' || py >= y + Math.abs(px - cx) * 1.4)),
        panels: [{ x: cx - tw/2 + 6, y: y + h * .4, w: tw - 12, h: h * .5 }],
      };
    }
    case 'slant': case 'bevel': case 'pillow': {
      return { mask: step((px, py) => inRect(px, py)), panels: [{ x: x + 16, y: y + h * .3, w: w - 32, h: h * .6 }] };
    }
    default:
      return { mask: step((px, py) => inRect(px, py) && !((px < x + 2 || px >= r - 2) && py < y + 2)), panels: plain };
  }
}

function fillMask(ctx: CanvasRenderingContext2D, mask: Mask, b: Box, color: (x: number, y: number) => string | undefined) {
  for (let py = Math.floor(b.y) - 2; py < b.y + b.h + 2; py++) {
    for (let px = Math.floor(b.x) - 2; px < b.x + b.w + 2; px++) {
      if (!mask(px, py)) continue;
      const c = color(px, py);
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(px, py, 1, 1);
    }
  }
}

function grass(ctx: CanvasRenderingContext2D, random: () => number) {
  const band = (color: string, y: number, jag: number) => {
    ctx.fillStyle = color;
    for (let x = 0; x < W; x += 6) {
      const top = y + Math.round(random() * jag) * 2;
      ctx.fillRect(x, top, 6, H - top);
    }
  };
  band('#99b53f', 0, 0);
  band('#b5c847', 0, 0);
  ctx.fillStyle = '#99b53f';
  ctx.fillRect(0, 3, W, H);
  band('#79963b', 12, 2);
  band('#617f38', 30, 3);
  band('#486638', 64, 4);
  band('#344638', 118, 3);
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(random() * 230), y = Math.floor(random() * 120) + 4;
    ctx.fillStyle = '#405538';
    ctx.fillRect(x, y + 4, 8, 2);
    ctx.fillStyle = '#a8bd3e';
    ctx.fillRect(x + 1, y + 1, 1, 3); ctx.fillRect(x + 4, y - 1, 1, 5); ctx.fillRect(x + 6, y + 2, 1, 2);
    ctx.fillStyle = '#e1d956';
    ctx.fillRect(x + 4, y - 1, 1, 1);
  }
}

// The tomb's top edge runs across the foot of the card, like the plinth on
// the artist's stone.
function ledge(ctx: CanvasRenderingContext2D, top: number, stone: string, random: () => number, rough = false, vault = false, lid?: string) {
  const [k, deep, d, m, f, l, hi] = tones(stone);
  if (vault) {
    // A tall box tomb: narrow top, a projecting cap, then the mottled front.
    ctx.fillStyle = k; ctx.fillRect(0, top - 1, W, H - top + 1);
    ctx.fillStyle = hi; ctx.fillRect(0, top, W, 2);
    ctx.fillStyle = l; ctx.fillRect(0, top + 2, W, 6);
    ctx.fillStyle = k; ctx.fillRect(0, top + 8, W, 1);
    ctx.fillStyle = f; ctx.fillRect(0, top + 9, W, 3);
    ctx.fillStyle = deep; ctx.fillRect(0, top + 12, W, 2);
    ctx.fillStyle = m; ctx.fillRect(0, top + 14, W, H - top - 14);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = random() < .5 ? d : f;
      ctx.fillRect(Math.floor(random() * W / 2) * 2, top + 16 + Math.floor(random() * (H - top - 18)), 4 + Math.floor(random() * 4) * 2, 2 + Math.floor(random() * 2) * 2);
    }
    return;
  }
  if (lid === 'barrel' || lid === 'coffin') {
    // The slab seen end-on: a rounded barrel or a chamfered coffin lid, with
    // grass showing past its shoulders.
    for (let x = 0; x < W; x += 2) {
      const u = (x + 1 - W / 2) / (W / 2);
      const fall = lid === 'barrel' ? 12 * u * u : 10 * Math.min(1, Math.max(0, (Math.abs(u) - .62) / .3));
      const t = top + Math.round(fall / 2) * 2;
      const slope = lid === 'barrel' ? u : Math.abs(u) > .62 ? Math.sign(u) : 0;
      ctx.fillStyle = k; ctx.fillRect(x, t - 1, 2, H - t + 1);
      ctx.fillStyle = slope < -.45 ? hi : slope > .45 ? m : hi; ctx.fillRect(x, t, 2, 2);
      ctx.fillStyle = slope > .45 ? d : l; ctx.fillRect(x, t + 2, 2, 4);
      ctx.fillStyle = slope > .45 ? m : f; ctx.fillRect(x, t + 6, 2, H - t - 6);
    }
    ctx.fillStyle = d; ctx.fillRect(0, H - 4, W, 4);
    return;
  }
  ctx.fillStyle = k;
  ctx.fillRect(0, top - 1, W, H - top + 1);
  ctx.fillStyle = hi;
  ctx.fillRect(0, top, W, 2);
  ctx.fillStyle = l;
  ctx.fillRect(0, top + 2, W, H - top);
  ctx.fillStyle = f;
  ctx.fillRect(0, top + 6, W, H - top);
  ctx.fillStyle = m;
  for (let i = 0; i < 10; i++) ctx.fillRect(Math.floor(random() * W), top + 8 + Math.floor(random() * (H - top - 8)), 6 + Math.floor(random() * 10), 2);
  ctx.fillStyle = d;
  ctx.fillRect(0, H - 4, W, 4);
  if (!rough) return;
  // A polished granite ledger with rock-pitched sides: a clumped front edge.
  const edge = H - 10;
  ctx.fillStyle = k;
  ctx.fillRect(0, edge - 1, W, 1);
  for (let x = 0; x < W; x += 4) {
    for (let y = edge; y < H; y += 3) {
      const r = random();
      ctx.fillStyle = r < .3 ? l : r < .6 ? m : r < .85 ? d : deep;
      ctx.fillRect(x, y, 4, 3);
    }
  }
  ctx.fillStyle = hi;
  ctx.fillRect(0, edge, W, 1);
}

function stoneBody(ctx: CanvasRenderingContext2D, mask: Mask, b: Box, stone: string, finish: string, random: () => number) {
  const [k, deep, d, m, f, l, hi] = tones(stone);
  const rough = finish === 'rough';
  const band = rough ? 7 : 0;
  const inside = (px: number, py: number, inset: number) =>
    mask(px - inset, py) && mask(px + inset, py) && mask(px, py - inset) && mask(px, py + inset) &&
    mask(px - inset, py - inset) && mask(px + inset, py + inset);
  const clumps = new Map<number, number>();
  const clump = (px: number, py: number, size = 2) => {
    const key = size * 1e6 + (px >> size) * 1000 + (py >> size);
    if (!clumps.has(key)) clumps.set(key, random());
    return clumps.get(key)!;
  };
  // Old concrete and marble: lichen in grouped patches and rain streaks
  // running down from each top edge, instead of a polished reflection.
  const weathered = finish === 'weathered';
  const [lichen, specks] = dark.has(stone) ? ['#6f735a', '#4c4f40'] : ['#bdb990', '#8a8b72'];
  const below = (px: number, py: number) => {
    for (let n = 4; n <= 14; n += 2) if (!mask(px, py - n)) return n;
    return 0;
  };
  const cell = (cx: number, cy: number, salt: number) => {
    const key = 9e6 + salt * 1e6 + cx * 1000 + cy;
    if (!clumps.has(key)) clumps.set(key, random());
    return clumps.get(key)!;
  };
  // One round lichen blob in some 16 px cells, measured on the 2 px grid.
  const blob = (px: number, py: number) => {
    const qx = px & ~1, qy = py & ~1;
    for (const [cx, cy] of [[qx >> 4, qy >> 4], [(qx >> 4) - 1, qy >> 4], [qx >> 4, (qy >> 4) - 1], [(qx >> 4) - 1, (qy >> 4) - 1]]) {
      // Lichen gathers low and toward the edges, where water sits longest.
      const low = Math.max(0, (cy * 16 + 8 - b.y) / b.h), side = Math.abs((cx * 16 + 8 - b.x) / b.w - .5) * 2;
      if (cell(cx, cy, 0) > .06 + .24 * low + .14 * side) continue;
      const ox = cx * 16 + 4 + cell(cx, cy, 1) * 10, oy = cy * 16 + 4 + cell(cx, cy, 2) * 10;
      const r = 3 + cell(cx, cy, 3) * 5;
      const d = Math.hypot(qx - ox, qy - oy);
      if (d < r) return d < r - 3 && cell(qx >> 1, qy >> 1, 4) < .2 ? 2 : 1;
    }
    return 0;
  };
  fillMask(ctx, mask, b, (px, py) => {
    if (!inside(px, py, 1)) return k;
    if (!inside(px, py, 3)) {
      const lit = !mask(px, py - 3) || !mask(px - 3, py);
      return lit ? hi : !mask(px + 3, py) ? deep : d;
    }
    if (rough && !inside(px, py, band)) {
      const lit = !mask(px - band, py - band) && (!mask(px, py - band) || !mask(px - band, py));
      const shade = !mask(px + band, py) || !mask(px, py + band);
      const r = clump(px, py);
      if (lit) return r < .5 ? l : r < .8 ? hi : m;
      if (shade) return r < .55 ? d : r < .8 ? m : deep;
      return r < .45 ? m : r < .8 ? l : d;
    }
    if (rough && !inside(px, py, band + 1)) return !mask(px, py - band - 2) || !mask(px - band - 2, py) ? deep : l;
    if (weathered) {
      const spot = blob(px, py);
      if (spot) return spot === 2 ? specks : lichen;
      if (below(px, py) && cell(px >> 1, 0, 5) < .22) return m;
      return f;
    }
    // Polished plane with one broad reflection.
    const t = (px - b.x) / b.w - (py - b.y) / b.h * .6;
    if (t > .4 && t < .48) return dark.has(stone) ? m : l;
    return f;
  });
}

function base(ctx: CanvasRenderingContext2D, b: Box, stone: string, finish: string, random: () => number) {
  const [k, deep, d, m, f, l, hi] = tones(stone);
  ctx.fillStyle = k;
  ctx.fillRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
  ctx.fillStyle = finish === 'polished' ? f : m;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = hi;
  ctx.fillRect(b.x, b.y, b.w, 2);
  ctx.fillStyle = l;
  ctx.fillRect(b.x, b.y + 2, b.w, 3);
  ctx.fillStyle = d;
  ctx.fillRect(b.x + b.w - 4, b.y + 2, 4, b.h - 2);
  ctx.fillRect(b.x, b.y + b.h - 3, b.w, 3);
  if (finish !== 'polished') {
    for (let i = 0; i < b.w / 6; i++) {
      ctx.fillStyle = random() < .5 ? l : d;
      ctx.fillRect(b.x + Math.floor(random() * (b.w - 6)), b.y + 5 + Math.floor(random() * (b.h - 9)), 4 + Math.floor(random() * 5), 2);
    }
  } else {
    ctx.fillStyle = deep;
    ctx.fillRect(b.x, b.y + 5, b.w, 1);
  }
}

function bouquet(ctx: CanvasRenderingContext2D, x: number, y: number, colors: string[], random: () => number, size = 1) {
  const leaves = ['#254e3e','#34553b','#547639','#728842','#97ac4f'];
  for (let i = 0; i < 9 * size; i++) {
    ctx.fillStyle = leaves[Math.floor(random() * leaves.length)];
    const a = random() * Math.PI, r = 4 + random() * 9 * size;
    ctx.fillRect(Math.round(x + Math.cos(a) * r * 1.2) - 2, Math.round(y - Math.sin(a) * r) - 1, 4, 3);
  }
  // Unrecorded colours leave greenery only.
  for (let i = 0; colors.length && i < 7 * size; i++) {
    const [deep, mid, light] = blooms[colors[i % colors.length]] ?? blooms.white;
    const a = .2 + random() * (Math.PI - .4), r = random() * 8 * size;
    const bx = Math.round(x + Math.cos(a) * r * 1.3) - 2, by = Math.round(y - 4 - Math.sin(a) * r) - 2;
    ctx.fillStyle = deep; ctx.fillRect(bx, by + 1, 5, 4);
    ctx.fillStyle = mid; ctx.fillRect(bx, by, 4, 4);
    ctx.fillStyle = light; ctx.fillRect(bx + 1, by, 2, 2);
  }
}

function vase(ctx: CanvasRenderingContext2D, cx: number, bottom: number, stone: string, flowers: string[], random: () => number, h = 22) {
  const [k, deep, d, , f, l, hi] = tones(stone);
  const w = Math.round(h * .66 / 2) * 2;
  bouquet(ctx, cx, bottom - h + 2, flowers, random, h / 22);
  ctx.fillStyle = k; ctx.fillRect(cx - w/2 - 1, bottom - h - 1, w + 2, h + 1);
  ctx.fillStyle = f; ctx.fillRect(cx - w/2, bottom - h, w, h);
  ctx.fillStyle = hi; ctx.fillRect(cx - w/2, bottom - h, w, 2);
  ctx.fillStyle = l; ctx.fillRect(cx - w/2, bottom - h + 2, 3, h - 2);
  ctx.fillStyle = d; ctx.fillRect(cx + w/2 - 4, bottom - h + 2, 4, h - 2);
  ctx.fillStyle = deep; ctx.fillRect(cx - w/2 + 2, bottom - h + 1, w - 4, 1);
}

// Draw a carving from a character grid. On pale stone the cut reads dark with
// a sunlit lower lip; on dark granite it is frosted pale.
export function carve(ctx: CanvasRenderingContext2D, name: string, cx: number, cy: number, stone: string, scale = 1, flip = false) {
  const rows = motifs[name] ?? motifs.cross;
  const [, deep, , , , l, hi] = tones(stone);
  const frosted = dark.has(stone);
  const ink: Record<string, string> = frosted
    ? { '#': '#c9cdd8', '+': '#8d93ab', '-': '#eef0f2', 'o': '#e9c46a', 'r': '#c84a46', 'g': '#5f8a4a', 'b': '#5d79b8' }
    : { '#': '#292c43', '+': deep, '-': l, 'o': '#b08a3a', 'r': '#a8443e', 'g': '#4f7a42', 'b': '#4f6aa8' };
  const width = rows[0].length, left = Math.round(cx - width * scale / 2), top = Math.round(cy - rows.length * scale / 2);
  rows.forEach((row, j) => {
    for (let i = 0; i < width; i++) {
      const c = row[flip ? width - 1 - i : i];
      if (c === '.' || !ink[c]) continue;
      if (!frosted && c === '#') {
        const below = rows[j + 1]?.[flip ? width - 1 - i : i];
        if (!below || below === '.') {
          ctx.fillStyle = hi;
          ctx.fillRect(left + i * scale, top + (j + 1) * scale, scale, Math.max(1, scale / 2));
        }
      }
      ctx.fillStyle = ink[c];
      ctx.fillRect(left + i * scale, top + j * scale, scale, scale);
    }
  });
  return { w: width * scale, h: rows.length * scale };
}

function photo(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  const oval = (x: number, y: number) => ((x - cx) / 9) ** 2 + ((y - cy) / 12) ** 2 <= 1;
  for (let y = cy - 13; y <= cy + 13; y++) for (let x = cx - 10; x <= cx + 10; x++) {
    const inner = oval(x, y), outer = ((x - cx) / 11) ** 2 + ((y - cy) / 14) ** 2 <= 1;
    if (!outer) continue;
    let c = inner ? '#d9c7a6' : '#b08a3a';
    if (inner) {
      const head = ((x - cx) / 4.5) ** 2 + ((y - cy + 3) / 5.5) ** 2 <= 1;
      const shoulders = y > cy + 3 && Math.abs(x - cx) < 9 - (cy + 12 - y) * .2;
      if (head) c = '#a98a6c';
      else if (shoulders) c = '#6a5a52';
      if (y < cy - 6 && head) c = '#5d4a40';
    }
    ctx.fillStyle = c;
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.fillStyle = '#ecd08a';
  ctx.fillRect(cx - 6, cy - 14, 6, 1);
}

function extras(ctx: CanvasRenderingContext2D, h: Headstone, b: Box, ledgeTop: number, random: () => number) {
  for (const extra of h.extras ?? []) {
    if (extra === 'flag') {
      const x = b.x - 6, y = ledgeTop - 34;
      ctx.fillStyle = '#5a4a3a'; ctx.fillRect(x, y, 1, 34);
      for (let j = 0; j < 7; j++) { ctx.fillStyle = j % 2 ? '#fff6ea' : '#c8363a'; ctx.fillRect(x + 1, y + j * 2, 14, 2); }
      ctx.fillStyle = '#2d3f8a'; ctx.fillRect(x + 1, y, 6, 7);
      ctx.fillStyle = '#e6ebff'; ctx.fillRect(x + 2, y + 2, 1, 1); ctx.fillRect(x + 4, y + 4, 1, 1);
    } else if (extra === 'solar-light' || extra === 'lantern') {
      const x = b.x + b.w + 8, y = ledgeTop - 18;
      ctx.fillStyle = '#26232f'; ctx.fillRect(x, y + 6, 2, 12); ctx.fillRect(x - 3, y, 8, 7);
      ctx.fillStyle = '#ffe9a6'; ctx.fillRect(x - 2, y + 2, 6, 3);
    } else if (extra === 'brick') {
      const x = W / 2 - 26, y = ledgeTop + 4;
      ctx.fillStyle = '#473448'; ctx.fillRect(x - 2, y - 2, 56, 15);
      ctx.fillStyle = '#a75540'; ctx.fillRect(x, y + 4, 52, 8);
      ctx.fillStyle = '#d5895e'; ctx.fillRect(x, y, 52, 4);
      ctx.fillStyle = '#f5ba7b'; ctx.fillRect(x, y, 36, 1);
    } else if (extra.startsWith('statue')) {
      const figure = extra === 'statue-angel' ? 'angel' : extra === 'statue-jesus' ? 'jesus' : 'mary-statue';
      if (h.shape === 'statue') {
        // The statue stands on the recorded pedestal.
        const rows = motifs[figure];
        carve(ctx, figure, b.x + b.w / 2, b.y - rows.length + 2, 'white', 2);
        continue;
      }
      const left = b.x - 22 > 6;
      carve(ctx, figure, left ? b.x - 14 : b.x + b.w + 14, ledgeTop - 20, 'white', 1);
    } else if (extra === 'cross-iron') {
      const x = b.x + b.w + 14, y = ledgeTop - 46;
      ctx.fillStyle = '#26232f'; ctx.fillRect(x - 1, y, 4, 46); ctx.fillRect(x - 9, y + 10, 20, 4);
      ctx.fillStyle = '#5b5770'; ctx.fillRect(x, y + 1, 1, 44); ctx.fillRect(x - 8, y + 11, 18, 1);
    } else if (extra === 'pinwheel') {
      const x = b.x + b.w + 10, y = ledgeTop - 28;
      ctx.fillStyle = '#4c5a3a'; ctx.fillRect(x, y + 4, 1, 24);
      const c = ['#ed5540','#ffc641','#7da0ea','#7ed36a'];
      c.forEach((color, i) => { ctx.fillStyle = color; ctx.fillRect(x + (i % 2 ? 1 : -4), y + (i < 2 ? -4 : 1), 4, 4); });
    } else if (extra === 'figurine') {
      // A small white figure left on the tomb.
      carve(ctx, 'angel', b.x + 22, ledgeTop + 9, 'white', 1);
    } else if (extra === 'planter') {
      const x = b.x + b.w - 30, y = ledgeTop + 4;
      bouquet(ctx, x + 7, y + 2, h.flowers ?? [], random, .5);
      ctx.fillStyle = '#4a2c24'; ctx.fillRect(x - 1, y + 1, 16, 11);
      ctx.fillStyle = '#b3603e'; ctx.fillRect(x, y + 2, 14, 9);
      ctx.fillStyle = '#d98a5c'; ctx.fillRect(x, y + 2, 14, 2);
    } else if (extra === 'bench') {
      // A memorial bench in front of the stone, cut from matching granite.
      const [k, , d, m, f, l, hi] = tones(h.stone === 'unknown' ? 'gray' : h.stone);
      const x = 8, y = Math.min(ledgeTop + 2, H - 22), w = 64;
      ctx.fillStyle = k; ctx.fillRect(x + 6, y + 6, 10, 14); ctx.fillRect(x + w - 16, y + 6, 10, 14); ctx.fillRect(x - 1, y - 1, w + 2, 9);
      ctx.fillStyle = d; ctx.fillRect(x + 7, y + 8, 8, 12); ctx.fillRect(x + w - 15, y + 8, 8, 12);
      ctx.fillStyle = m; ctx.fillRect(x + 7, y + 8, 3, 12); ctx.fillRect(x + w - 15, y + 8, 3, 12);
      ctx.fillStyle = f; ctx.fillRect(x, y, w, 7);
      ctx.fillStyle = l; ctx.fillRect(x, y, w, 2);
      ctx.fillStyle = hi; ctx.fillRect(x + 2, y, 18, 1);
      ctx.fillStyle = d; ctx.fillRect(x, y + 6, w, 1);
    } else if (extra === 'wreath') {
      bouquet(ctx, b.x + b.w / 2, ledgeTop + 2, ['red','white'], random, .8);
    }
  }
}

// Position carvings by their recorded place, then leave the remaining face
// for lettering.
function place(at: string, panel: Box, die: Box, count: number, half = 14, rise = 12) {
  const mid = panel.x + panel.w / 2;
  switch (at) {
    case 'left': return [[panel.x + half, panel.y + panel.h * .42]];
    case 'right': return [[panel.x + panel.w - half, panel.y + panel.h * .42]];
    case 'both': return [[panel.x + half, panel.y + panel.h * .42], [panel.x + panel.w - half, panel.y + panel.h * .42]];
    case 'top-left': return [[panel.x + half, panel.y + rise]];
    case 'top-right': return [[panel.x + panel.w - half, panel.y + rise]];
    case 'bottom': return [[mid, panel.y + panel.h - rise]];
    case 'crossing': return [[die.x + die.w / 2, die.y + die.h * .3]];
    case 'center': return count > 1 ? [[die.x + die.w / 2, panel.y + panel.h * .45]] : [[mid, panel.y + rise + 2]];
    default: return [[count > 1 ? die.x + die.w / 2 : mid, Math.max(die.y + rise + 2, panel.y + rise - 6)]];
  }
}

// Crosses, obelisks and statues carry their names on a deeper plinth.
const uprights = new Set(['cross', 'celtic', 'obelisk', 'column', 'statue']);
function ledgeTop(h: Headstone) {
  // A flat plaque is seen from above, so more of the tomb top shows. A box
  // vault stands taller, so its front fills the foot of the card.
  return h.shape === 'flat' || h.shape === 'none' ? 84 : h.tomb === 'vault' ? 126 : 146;
}
function topTier(h: Headstone) {
  return uprights.has(h.shape) ? 32 : 16;
}
// Each lower step is 8 px tall and 6 px wider on each side.
function baseHeight(h: Headstone) {
  if (!h.base || h.base === 'none') return 0;
  return topTier(h) + 8 * Math.max(0, (h.steps ?? 1) - 1);
}

export function sizeOf(h: Headstone) {
  const tall = h.height === 'tall', low = h.height === 'low';
  const wide = h.width === 'wide', narrow = h.width === 'narrow';
  const shape = h.shape;
  // A wide stone nearly fills the card, as on the artist's stone. Medium and
  // narrow markers leave more of the slab showing, as the grave photos do.
  let w = wide ? 200 : narrow ? 116 : 160;
  let ht = tall ? 124 : low ? 74 : 104;
  if (shape === 'heart' || shape === 'double-heart') ht += 10;
  if (shape === 'double-heart' || shape === 'double' || shape === 'book' || shape === 'companion') w = Math.max(w, 192);
  if (shape === 'cross' || shape === 'celtic') { w = Math.min(w, 124); ht = Math.max(ht, 124); }
  if (shape === 'obelisk' || shape === 'column') ht = Math.max(ht, 124);
  // A low pedestal leaves room for the figure standing on it.
  if (shape === 'statue') { ht = 60; w = Math.min(w, 130); }
  if (shape === 'slant' || shape === 'bevel' || shape === 'pillow') ht = shape === 'slant' ? (low ? 70 : 84) : low ? 50 : 64;
  if (shape === 'flat' || shape === 'none') ht = 0;
  if (h.vases === 'both') w = Math.min(w, 156);
  else if (h.vases === 'left' || h.vases === 'right') w = Math.min(w, 184);
  return { w, h: Math.min(ht, ledgeTop(h) - baseHeight(h) - 8) };
}

export type Drawn = { canvas: HTMLCanvasElement; panels: Panel[]; light: boolean };

export function drawHeadstone(h: Headstone, key = ''): Drawn {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const random = rng(hash(key + h.shape + h.stone));
  grass(ctx, random);
  const hasBase = h.base && h.base !== 'none';
  const flat = h.shape === 'flat' || h.shape === 'none';
  const top = ledgeTop(h);
  const size = sizeOf(h);
  const baseH = baseHeight(h);
  const dieBottom = top - baseH;
  const die: Box = { x: Math.round(W / 2 - size.w / 2), y: dieBottom - size.h, w: size.w, h: size.h };
  ledge(ctx, top, h.tombStone === 'unknown' || !h.tombStone ? 'concrete' : h.tombStone, random, h.tomb === 'ledger', h.tomb === 'vault' && !flat, h.tomb);
  const baseBox = { x: die.x - (h.vases === 'both' ? 34 : h.vases === 'left' || h.vases === 'right' ? 20 : 8), y: dieBottom, w: 0, h: baseH && topTier(h) };
  baseBox.w = W - baseBox.x * 2;
  if (h.vases === 'left') baseBox.w = die.x + die.w + 8 - baseBox.x;
  if (h.vases === 'right') { baseBox.x = die.x - 8; baseBox.w = W - (W - die.x - die.w - 20) - baseBox.x; }
  const baseStone = h.baseStone && h.baseStone !== 'unknown' ? h.baseStone : h.stone;
  for (let i = Math.max(1, h.steps ?? 1) - 1; hasBase && i > 0; i--) {
    const x = Math.max(2, baseBox.x - 6 * i), right = Math.min(W - 2, baseBox.x + baseBox.w + 6 * i);
    base(ctx, { x, y: dieBottom + baseBox.h + 8 * (i - 1), w: right - x, h: 8 }, baseStone, h.base!, random);
  }
  if (hasBase) base(ctx, baseBox, baseStone, h.base!, random);

  const stone = h.stone && h.stone !== 'unknown' ? h.stone : 'gray';
  let panels: Box[] = [];
  if (h.shape === 'flat' || h.shape === 'none') {
    // A plaque lying on the slab, seen from above at a low angle.
    const pw = h.width === 'wide' ? 196 : h.width === 'narrow' ? 112 : 150;
    const p = { x: W / 2 - pw / 2, y: top + 18, w: pw, h: 52 };
    const [k, deep, d, , f, l, hi] = tones(stone);
    ctx.fillStyle = '#00000030'; ctx.fillRect(p.x + 3, p.y + 3, p.w + 2, p.h + 2);
    ctx.fillStyle = k; ctx.fillRect(p.x - 1, p.y - 1, p.w + 2, p.h + 4);
    ctx.fillStyle = d; ctx.fillRect(p.x, p.y + p.h, p.w, 3);
    ctx.fillStyle = f; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = hi; ctx.fillRect(p.x, p.y, p.w, 1); ctx.fillRect(p.x, p.y, 1, p.h);
    ctx.fillStyle = l; ctx.fillRect(p.x + 3, p.y + 3, p.w - 6, 1); ctx.fillRect(p.x + 3, p.y + 3, 1, p.h - 6);
    ctx.fillStyle = deep; ctx.fillRect(p.x + 3, p.y + p.h - 4, p.w - 6, 1); ctx.fillRect(p.x + p.w - 4, p.y + 3, 1, p.h - 6);
    panels = [{ x: p.x + 10, y: p.y + 6, w: p.w - 20, h: p.h - 12 }];
  } else {
    const shape = h.shape === 'unknown' ? 'tablet' : h.shape === 'statue' ? 'column' : h.shape;
    const s = silhouette(shape, die);
    // Cool shadow cast onto the grass behind the right edge.
    fillMask(ctx, (px, py) => s.mask(px - 5, py - 4) && py < dieBottom, { ...die, w: die.w + 6, h: die.h + 4 }, () => '#3a4f38');
    if (shape === 'slant' || shape === 'bevel' || shape === 'pillow') {
      // A wedge: the polished face tips back, leaving a narrow lit top.
      const [k, , d, m, f, l, hi] = tones(stone);
      ctx.fillStyle = k; ctx.fillRect(die.x - 1, die.y - 9, die.w + 2, die.h + 10);
      ctx.fillStyle = h.finish === 'rough' ? m : l; ctx.fillRect(die.x + 4, die.y - 8, die.w - 8, 8);
      ctx.fillStyle = hi; ctx.fillRect(die.x + 4, die.y - 8, die.w - 8, 1);
      ctx.fillStyle = d; ctx.fillRect(die.x, die.y - 8, 4, die.h + 8); ctx.fillRect(die.x + die.w - 4, die.y - 8, 4, die.h + 8);
      ctx.fillStyle = f;
    }
    stoneBody(ctx, s.mask, die, stone, h.finish ?? 'polished', random);
    if (shape === 'companion') {
      // Joints either side of the column, and the flowers set into its top.
      const cw = Math.round(die.w * .16 / 2) * 2, mid = die.x + (die.w - cw) / 2, rise = Math.round(die.h * .12);
      const [k, , , , , l] = tones(stone);
      ctx.fillStyle = k;
      ctx.fillRect(mid, die.y + rise, 1, die.h - rise);
      ctx.fillRect(mid + cw - 1, die.y + rise, 1, die.h - rise);
      ctx.fillStyle = l;
      ctx.fillRect(mid + 1, die.y + rise, 1, die.h - rise);
      if (h.flowers?.length) bouquet(ctx, mid + cw / 2, die.y + 2, h.flowers, random, .6);
    }
    panels = s.panels;
    if (uprights.has(h.shape) && hasBase) panels = [{ x: baseBox.x + 10, y: dieBottom + 6, w: baseBox.w - 20, h: baseBox.h - 10 }];
    // Companion names side by side, unless the columns would be too narrow.
    const count = Math.min(h.panels ?? 1, 3);
    const gap = 8, each = (panels[0].w - gap * (count - 1)) / count;
    if (panels.length === 1 && count > 1 && each >= 52) {
      const [p] = panels;
      panels = Array.from({ length: count }, (_, i) => ({ x: p.x + i * (each + gap), y: p.y, w: each, h: p.h }));
    }
    // A cut border on rock-faced and polished tablets alike.
    if (h.finish !== 'rough' && ['tablet','serpentine','round','segment','peak','book','double'].includes(shape) && !dark.has(stone)) {
      const [, deep] = tones(stone);
      for (const p of panels) {
        ctx.fillStyle = deep;
        ctx.fillRect(p.x - 4, p.y + p.h + 4, p.w + 8, 1);
      }
    }
  }

  const photos = h.photo ?? 0;
  const groups = panels.length;
  for (let i = 0; i < Math.min(photos, groups || 1); i++) {
    const p = panels[photos === 1 && groups === 2 ? 0 : i];
    const cx = photos === 1 && groups === 2 ? die.x + die.w / 2 : p.x + p.w / 2;
    photo(ctx, Math.round(cx), Math.round(p.y + 12));
    p.y += 26; p.h -= 26;
  }
  // On a statue marker a recorded figure is the statue itself.
  const figures: Record<string, string> = { angel: 'statue-angel', mary: 'statue-mary', 'mary-statue': 'statue-mary', jesus: 'statue-jesus' };
  const statue = h.shape === 'statue' && !h.extras?.some(e => e.startsWith('statue'))
    && h.motifs?.find(([name]) => figures[name]);
  const recipe = statue ? { ...h, extras: [figures[statue[0]], ...(h.extras ?? [])], motifs: h.motifs!.filter(m => m !== statue) } : h;
  for (const [name, at] of recipe.motifs ?? []) {
    if (!motifs[name] && name !== 'vine') continue;
    if (name === 'vine' || at === 'border') {
      for (const p of panels) {
        for (let x = p.x; x < p.x + p.w; x += 10) carve(ctx, 'vine', x + 5, p.y - 4, stone);
      }
      continue;
    }
    const rows = motifs[name] ?? motifs.vine;
    const between = at === 'center' && groups > 1;
    const big = !between && name !== 'emblem' && rows[0].length <= 18 && rows.length <= 17 && die.h >= 84 && die.w >= 130 ? 2 : 1;
    const half = rows[0].length * big / 2 + 4, rise = rows.length * big / 2 + 2;
    const target = panels[0] ?? die;
    const spots = place(at, target, die, groups, half, rise);
    const last = panels[groups - 1];
    if (at === 'both' && groups > 1) spots.splice(1, 1, [last.x + last.w - half, last.y + last.h * .42]);
    if ((at === 'right' || at === 'top-right') && groups > 1) spots[0][0] = last.x + last.w - half;
    spots.forEach(([x, y], i) => {
      const drawn = carve(ctx, name, x, y, stone, big, at === 'both' && i === 1);
      for (const p of panels) {
        if (at === 'left' || at === 'top-left' || (at === 'both' && i === 0)) {
          if (x - drawn.w / 2 < p.x + p.w / 2 && x > p.x - 20) { const cut = x + drawn.w / 2 + 2 - p.x; p.x += cut; p.w -= cut; }
        } else if (at === 'right' || at === 'top-right' || (at === 'both' && i === 1)) {
          if (x + drawn.w / 2 > p.x + p.w / 2 && x < p.x + p.w + 20) p.w = x - drawn.w / 2 - 2 - p.x;
        } else if (at === 'center' && groups > 1) {
          // Between the names: trim whichever side the carving overlaps.
          if (p.x < x && p.x + p.w > x - drawn.w / 2 - 2) p.w = x - drawn.w / 2 - 2 - p.x;
          else if (p.x >= x && p.x < x + drawn.w / 2 + 2) { const cut = x + drawn.w / 2 + 2 - p.x; p.x += cut; p.w -= cut; }
        } else if (y < p.y + p.h / 2) {
          const cut = y + drawn.h / 2 + 2 - p.y;
          if (cut > 0) { p.y += cut; p.h -= cut; }
        }
      }
    });
  }
  const vstone = h.vaseStone && h.vaseStone !== 'unknown' ? h.vaseStone : h.baseStone && h.baseStone !== 'unknown' ? h.baseStone : stone;
  const flowers = h.flowers ?? [];
  const sideX = (side: number) => side < 0 ? (die.x + baseBox.x) / 2 : (die.x + die.w + baseBox.x + baseBox.w) / 2;
  const vh = Math.max(22, Math.min(34, Math.round(die.h * .3)));
  if (h.vases === 'both' || h.vases === 'left') vase(ctx, Math.round(sideX(-1)), hasBase ? dieBottom : top, vstone, flowers, random, vh);
  if (h.vases === 'both' || h.vases === 'right') vase(ctx, Math.round(sideX(1)), hasBase ? dieBottom : top, vstone, flowers.slice().reverse(), random, vh);
  // A centre vase stands on the tomb nearer the viewer, clear of the lettering.
  if (h.vases === 'center' && h.shape !== 'companion') vase(ctx, W / 2, flat ? top + 18 : H + 4, vstone, flowers, random, Math.round(vh * .8));
  if ((!h.vases || h.vases === 'none') && flowers.length) bouquet(ctx, die.x + die.w - 12, top - 2, flowers, random);
  extras(ctx, recipe, die, top, random);
  // With no room left on the stone, the names go on the tomb in front.
  if (!panels.some(p => p.w >= 24 && p.h >= 12)) panels = [{ x: 36, y: top + 5, w: W - 72, h: H - top - 9 }];
  return {
    canvas,
    light: !dark.has(stone),
    panels: panels.map(p => ({ x: p.x / W, y: p.y / H, w: Math.max(0, p.w) / W, h: Math.max(0, p.h) / H })),
  };
}

// The same recipe at walking scale: a face-on silhouette a few pixels high.
const markers: Record<string, string[]> = {
  tablet: ['kkkkkkkkk','khhhhhhwk','kwffffffk','kwffffffk','kwffffffk','kwffffffk','kdddddddk','kkkkkkkkk'],
  serpentine: ['...kkk...','.kkhhhkk.','khhffffwk','kwffffffk','kwffffffk','kwffffffk','kdddddddk','kkkkkkkkk'],
  round: ['..kkkkk..','.khhhhwk.','khffffffk','kwffffffk','kwffffffk','kwffffffk','kdddddddk','kkkkkkkkk'],
  segment: ['.kkkkkkk.','khhhhhhwk','kwffffffk','kwffffffk','kwffffffk','kwffffffk','kdddddddk','kkkkkkkkk'],
  peak: ['....k....','...khk...','..khffk..','.khffffk.','kwffffffk','kwffffffk','kwffffffk','kdddddddk','kkkkkkkkk'],
  gothic: ['....k....','...khk...','..khffk..','.kwffffk.','kwffffffk','kwffffffk','kwffffffk','kdddddddk','kkkkkkkkk'],
  heart: ['.kk...kk.','khhk.khwk','khfffffwk','kwffffffk','.kwffffk.','..kwffk..','...kdk...','....k....'],
  'double-heart': ['.kk.kk.kk.kk.','khhkhhkhhkhwk','kwfffffffffwk','.kwffffkffffk','..kwfk..kwfk.','...kk....kk..'],
  cross: ['...kkk...','...khk...','kkkkhkkkk','khhhfhhwk','kkkkfkkkk','...kfk...','...kfk...','...kdk...','...kkk...'],
  'cross-top': ['....k....','...khk...','..kkfkk..','kkkkfkkkk','khhhhhhwk','kwffffffk','kwffffffk','kdddddddk','kkkkkkkkk'],
  celtic: ['...kkk...','..kkhkk..','kkkhfhkkk','khhffffwk','kkkkfkkkk','..kkfkk..','...kfk...','...kdk...','...kkk...'],
  slant: ['kkkkkkkkk','khhhhhhhk','kwffffffk','kwffffffk','kdddddddk','kkkkkkkkk'],
  bevel: ['kkkkkkkkk','khhhhhhhk','kwffffffk','kdddddddk','kkkkkkkkk'],
  pillow: ['.kkkkkkk.','khhhhhhhk','kwffffffk','kdddddddk','.kkkkkkk.'],
  book: ['kk.....kk','khkk.kkhk','kwfhkhffk','kwffkffwk','kwffkffwk','kwffkffwk','kddddddk.','kkkkkkkkk'],
  double: ['kkkk.kkkk','khhk.khwk','kwfk.kwfk','kwfk.kwfk','kwfk.kwfk','kdddkdddk','kkkkkkkkk'],
  companion: ['....kkk....','....khk....','kkkkkfkkkkk','khhhkfkhhwk','kwffkfkwffk','kwffkfkwffk','kdddkdkdddk','kkkkkkkkkkk'],
  wave: ['......kk.','.....khwk','...kkhffk','.kkhffffk','khffffffk','kwffffffk','kdddddddk','kkkkkkkkk'],
  teardrop: ['...kkk...','..khhwk..','.khfffwk.','kwffffffk','kwffffffk','kwffffffk','kdddddddk','kkkkkkkkk'],
  oval: ['..kkkkk..','.khhhhwk.','khffffffk','kwffffffk','kwffffffk','.kwffffk.','..kkkkk..'],
  obelisk: ['....k....','...khk...','...kfk...','..khfwk..','..kwffk..','..kwffk..','..kwffk..','.kdddddk.','kkkkkkkkk'],
  column: ['..kkkkk..','..khhwk..','..kwffk..','..kwffk..','..kwffk..','..kwffk..','.kdddddk.','kkkkkkkkk'],
  statue: ['...kkk...','..khhwk..','..khfwk..','.khffffk.','.kwffffk.','.kwffffk.','kwffffffk','kdddddddk','kkkkkkkkk'],
};
markers.custom = markers.tablet;

export function walkingMarker(h: Headstone) {
  const rows = markers[h.shape] ?? (h.shape === 'flat' || h.shape === 'none' ? null : markers.tablet);
  if (!rows) return null;
  const narrow = h.width === 'narrow' ? -2 : h.width === 'wide' ? 2 : 0;
  const tall = h.height === 'tall' ? 2 : h.height === 'low' ? -1 : 0;
  // Stretch the middle column and row so width and height classes read.
  const widen = (row: string) => {
    const m = Math.floor(row.length / 2);
    if (narrow < 0) return row.slice(0, m - 1) + row.slice(m, m + 1) + row.slice(m + 2);
    return row.slice(0, m) + row[m].repeat(narrow + 1) + row.slice(m + 1);
  };
  let grid = rows.map(widen);
  if (tall > 0) grid = [...grid.slice(0, 3), ...Array(tall).fill(grid[3]), ...grid.slice(3)];
  if (tall < 0 && grid.length > 6) grid = [...grid.slice(0, 2), ...grid.slice(3)];
  const [k, deep, , m, f, l, hi] = tones(h.stone === 'unknown' ? 'gray' : h.stone);
  const colors: Record<string, string> = { k, d: deep, f, w: dark.has(h.stone) ? l : m, h: hi };
  return { grid, colors };
}
