// Native pixel layers for the long ranch. Coordinates start at the ridge's
// bounding box. The facade meets the lawn at y=82, the front step at (130,86).
type Context = CanvasRenderingContext2D;
const ink = '#231e3c', trim = '#ffe4ba';

function paint(ctx: Context) {
  return (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
}

function tinRoof(ctx: Context) {
  const box = paint(ctx);
  // Shallow hipped ends, a continuous rolled edge across the open bay.
  for (let y = 0; y < 38; y++) {
    const inset = Math.floor((37 - y) * 1.15);
    box(ink, inset, y, 296 - 2 * inset, 1);
    if (y < 2) continue;
    const edge = inset + 3;
    box('#b2c2d0', edge, y, 296 - 2 * edge, 1);
    box('#d7dad8', edge, y, 2 + Math.floor(y / 2), 1);
    box('#8593b1', 294 - edge - Math.floor(y / 2), y, 2 + Math.floor(y / 2), 1);
    for (let seam = 51; seam < 255; seam += 16) {
      const x = seam + Math.round((seam - 148) * y / 174);
      box('#8b9bb4', x, y, 1, 1);
      box('#cbd4d9', x + 1, y, 1, 1);
    }
  }
  box('#e4e0d4', 42, 2, 212, 2);
  box('#94a3bb', 8, 34, 280, 2);
  box(ink, 0, 37, 296, 7);
  box(trim, 2, 39, 292, 3);
  box('#c48d80', 2, 41, 292, 1);
  box('#fff3cb', 3, 39, 145, 1);
}

function windowBay(ctx: Context, x: number, wide = false) {
  const box = paint(ctx);
  const w = wide ? 34 : 24, h = wide ? 27 : 13;
  box('#a64340', x + 2, 46, w + 16, h + 1);
  box(ink, x, 43, w + 16, h + 2);
  for (const side of [x + 2, x + w + 9]) {
    box('#3c3a68', side, 45, 5, h - 2);
    box('#555184', side, 48, 1, h - 5);
  }
  x += 8;
  box('#f5ccab', x, 44, w, h);
  box(wide ? '#414371' : '#6796aa', x + 1, 45, w - 2, h - 2);
  box(wide ? '#303158' : '#477192', x + 1, 45, w - 2, 3);
  box(wide ? '#5d6596' : '#9ad2d8', x + 1, 49, w - 2, wide ? 6 : 1);
  box(wide ? '#515184' : '#94c9d2', x + 1, 45 + (h >> 1), w - 2, (h >> 1) - 2);
  box(trim, x + (w >> 1) - 1, 44, 2, h);
  box(trim, x, 44 + (h >> 1), w, 2);
  box('#fff2d6', x, 43 + h, w, 1);
}

function facade(ctx: Context) {
  const box = paint(ctx);
  box(ink, 4, 41, 224, 42);
  box('#dc6047', 6, 44, 217, 36);
  box('#ef7650', 6, 49, 214, 27);
  box('#ac4340', 6, 44, 217, 4);
  box('#b5463c', 6, 78, 217, 3);
  for (const [x, y] of [[56,62],[204,68],[10,73],[107,51],[169,75]]) {
    box('#c24f3c', x+3, y, 7, 3);
    box('#b64738', x, y+3, 6, 2);
    box('#d65b42', x+7, y+3, 7, 2);
    box('#fb8a5e', x+1, y+5, 6, 1);
  }
  windowBay(ctx, 12);
  windowBay(ctx, 70);
  windowBay(ctx, 149, true);
  // Cream screen door and low concrete sill.
  box(ink, 120, 43, 20, 39);
  box(trim, 122, 45, 16, 34);
  box('#464369', 124, 47, 12, 30);
  box('#343256', 124, 47, 12, 4);
  box('#595683', 124, 64, 12, 11);
  box(trim, 122, 61, 16, 2);
  box('#b16848', 122, 61, 2, 3);
  box(ink, 118, 79, 24, 8);
  box('#f5c99d', 120, 81, 20, 2);
  box('#af8380', 120, 83, 20, 2);
}

function buick(ctx: Context) {
  // Rear elevation. The tan vinyl wraps around both sides of the dark glass.
  const box = paint(ctx);
  box('#30243f', 244, 79, 34, 4);
  for (const x of [248, 267]) {
    box(ink, x, 75, 6, 7);
    box('#443954', x + 1, 77, 4, 3);
  }
  for (let y = 0; y < 9; y++) {
    const x = 251 - Math.floor(y / 3), w = 521 - 2 * x;
    box(ink, x, 60 + y, w, 1);
    if (y > 0) box('#dfaa70', x + 1, 60 + y, w - 2, 1);
    if (y > 2) box('#242343', x + 3, 60 + y, w - 6, 1);
  }
  box('#ffe3a8', 252, 61, 17, 1);
  box('#484572', 254, 63, 12, 1);
  box(ink, 247, 68, 27, 11);
  box(ink, 245, 70, 31, 8);
  box('#77233e', 247, 70, 27, 6);
  box('#a23549', 248, 69, 25, 2);
  box('#d15958', 249, 69, 18, 1);
  for (const x of [247, 265]) {
    box('#451e3a', x, 72, 9, 3);
    box('#ef5343', x, 72, 9, 2);
    box('#ffb067', x, 72, 7, 1);
  }
  box('#8a8ca7', 247, 76, 27, 2);
  box('#ded4c6', 247, 76, 27, 1);
  box(ink, 256, 72, 9, 5);
  box('#ffebbe', 258, 73, 5, 3);
}

function carport(ctx: Context) {
  const box = paint(ctx);
  box(ink, 221, 42, 70, 41);
  box('#713744', 228, 47, 56, 29);
  box('#46283f', 228, 45, 56, 7);
  box('#5a3045', 228, 52, 56, 3);
  box('#534057', 228, 76, 56, 6);
  box('#796678', 230, 79, 52, 4);
  for (const x of [223, 284]) {
    box('#c24c3e', x, 44, 5, 37);
    box('#fa875b', x, 49, 3, 31);
  }
  for (const x of [231, 274]) {
    box('#532b3e', x, 61, 6, 2);
    box('#532b3e', x + 2, 64, 5, 2);
  }
  box('#39243d', 240, 53, 14, 24);
  box('#b3a5a9', 241, 54, 12, 22);
  box('#e3d7c8', 242, 55, 10, 20);
  box('#46314a', 242, 65, 2, 2);
  buick(ctx);
}

function shrub(ctx: Context, x: number, y: number) {
  const box = paint(ctx);
  const colors: Record<string, string> = { d:'#163e39', s:'#286142', m:'#55872d', l:'#99bc26', h:'#d1d933' };
  const rows = [
    '      ddddd', '    ddmlllmdd', '   dmlhhlllmmd', '  dllhlllmmllsd',
    ' dlllmlmmlllmsd', ' dmlmmmlllmmmmsd', 'dmmmlmmmmmmssssd', 'dsmmmmmssmssssd',
    ' dssssssssssdd', '  ddddddddddd',
  ];
  rows.forEach((row, i) => {
    for (let j = 0; j < row.length; j++) if (row[j] !== ' ') box(colors[row[j]], x + j*2, y + i*2, 2, 2);
  });
}

export function brickHouse() {
  const sprite = document.createElement('canvas');
  sprite.width = 296;
  sprite.height = 87;
  const ctx = sprite.getContext('2d')!;
  facade(ctx);
  carport(ctx);
  tinRoof(ctx);
  shrub(ctx, 15, 65);
  shrub(ctx, 73, 66);
  shrub(ctx, 142, 65);
  return sprite;
}
