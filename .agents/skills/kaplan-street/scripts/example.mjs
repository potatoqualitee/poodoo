// A fictional block for checking native scale, occlusion and removable street signs.
// Build small integer runs, then keep the portable JSON rather than executable recipes.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderObjects, validateObjects } from './objects.mjs';
import { writeGallery } from './street.mjs';

export function corner() {
  const objects = [];
  let layer;
  const r = (x, y, w, h, color) => layer.rects.push([x, y, w, h, color]);
  function group(name) {
    layer = { name, rects: [] };
    objects.at(-1).layers.push(layer);
  }
  function sprite(kind, w, h, anchor, palette) {
    objects.push({ id: 'o9900' + (objects.length + 1), kind, refs: [], size: [w, h],
      anchor, palette: { ink: '#22283f', cream: '#fff0d3', ...palette }, layers: [] });
  }

  sprite('storefront', 188, 118, [90, 116], {
    brick: '#b05942', joint: '#99463e', chip: '#d6784f', shade: '#693747',
    trim: '#e1b080', cool: '#956e67', wood: '#264950', green: '#397069',
    pane: ['#67668b', '#405a6b', '#944f64', '#283552'],
    glass: ['#bf9fa8', '#729caa', '#f69562', '#4b5892'],
    glow: ['#85869a', '#587780', '#ffc259', '#ed9347'],
    sun: ['#f4cba3', '#a8c6c2', '#ffec9c', '#ffe09c'],
    gold: '#f5ae45', coral: '#df5938', red: '#a43832', base: '#76605d',
  });
  group('stepped-parapet');
  r(4, 14, 180, 102, 'ink');
  r(6, 16, 176, 97, 'brick');
  for (let y = 18; y < 111; y += 4) {
    r(6, y, 176, 1, 'joint');
    for (let x = 8 + y % 8; x < 175; x += 10) {
      r(x, y, 1, 4, 'joint');
      if ((x + y * 4) % 14 === 0) r(x + 1, y + 1, 7, 2, 'chip');
    }
  }
  for (const [x, y, w] of [[2, 11, 184], [28, 6, 132], [55, 1, 78]]) {
    r(x, y, w, 7, 'ink'); r(x + 2, y + 2, w - 4, 2, 'cream');
    r(x + 2, y + 4, w - 4, 2, 'cool'); r(x + 4, y + 7, w - 8, 8, 'brick');
  }
  r(7, 31, 174, 4, 'shade'); r(6, 30, 176, 2, 'chip');
  for (let x = 11; x < 180; x += 8) r(x, 32, 4, 5, 'shade');
  r(49, 12, 90, 18, 'shade'); r(50, 12, 88, 16, 'trim');
  r(52, 14, 84, 12, 'wood'); r(53, 15, 82, 9, 'green');
  for (const x of [59, 107]) r(x, 19, 22, 2, 'trim');
  for (let j = -5; j <= 5; j++) r(94 + j, 15 + Math.abs(j), 1, 11 - 2 * Math.abs(j), 'gold');
  group('display-windows');
  for (const [x,w] of [[14, 56], [110, 64]]) {
    r(x, 41, w, 69, 'ink'); r(x + 2, 44, w - 4, 64, 'wood');
    r(x + 3, 63, w - 6, 32, 'pane'); r(x + 3, 70, w - 6, 19, 'glow');
    r(x + 3, 67, w - 6, 5, 'glass');
    for (let j = 0; j < 5; j++) r(x + 11 - j * 2, 68 + j * 2, 4, 2, 'sun');
    for (let u = x + 7; u < x + w - 7; u += 13) {
      r(u, 86, 9, 5, 'wood'); r(u + 1, 84, 7, 3, 'gold');
      r(u + 3, 83, 4, 2, 'sun');
    }
    for (let u = x + 2; u < x + w - 3; u += (w - 4) / 2) {
      r(u, 60, 3, 36, 'ink'); r(u + 1, 64, 1, 31, 'trim');
      r(u + 3, 100, (w - 4) / 2 - 5, 6, 'green');
    }
    r(x, 94, w, 5, 'ink'); r(x, 94, w, 2, 'trim');
  }
  group('recessed-entry');
  r(70, 50, 40, 63, 'ink'); r(74, 54, 32, 57, 'base');
  r(77, 59, 26, 53, 'ink'); r(79, 64, 22, 46, 'green');
  r(81, 69, 18, 25, 'ink'); r(83, 71, 14, 20, 'pane'); r(83, 72, 14, 5, 'glass');
  r(86, 80, 8, 5, 'sun'); r(81, 96, 17, 11, 'wood'); r(97, 91, 2, 5, 'gold');
  r(72, 111, 36, 4, 'cool'); r(72, 111, 36, 2, 'cream');
  group('scalloped-canvas');
  r(8, 41, 172, 25, 'shade');
  for (let j = 0; j < 16; j++) {
    const x = Math.floor(j / 3);
    r(9 - x, 38 + j, 170 + 2 * x, 1, 'ink');
    if (j < 2) continue;
    r(11 - x, 38 + j, 166 + 2 * x, 1, 'coral');
    for (let k = -4; k <= 4; k++) r(89 + Math.round(k * (19 + j / 16)), 38 + j, 10, 1, 'cream');
  }
  r(3, 54, 182, 6, 'ink');
  for (let k = 0; k < 18; k++) {
    const x = 4 + k * 10;
    r(x, 54, 10, 4, k % 2 ? 'red' : 'trim');
    r(x + 1, 58, 8, 3, 'ink'); r(x + 2, 58, 6, 2, k % 2 ? 'red' : 'trim');
  }

  sprite('tree', 142, 147, [73, 145], {
    bark: '#734337', rim: '#aa6945', dark: '#432f38', under: '#173e3c',
    low: '#275b42', leaf: '#448239', tip: '#7fa534', sun: '#b4c638',
  });
  group('fork');
  for (let i = 0; i < 104; i++) {
    const x = 61 + Math.floor(Math.sin(i / 19) * 5), y = 41 + i;
    const flare = Math.max(0, i - 95);
    r(x - flare, y, 23 + flare * 2, 1, 'ink'); r(x + 2 - flare, y, 18 + flare, 1, 'dark');
    r(x + 3 - flare, y, 10 + flare, 1, 'bark'); r(x + 3 - flare, y, 3, 1, 'rim');
  }
  for (const [x, y, sign, length] of [[68,108,1,44],[63,97,-1,35],[96,78,1,29],[46,77,-1,24]]) {
    for (let i = 0; i < length; i++) {
      const u = x + sign * i, v = y - Math.floor(i * i / length);
      r(u, v - 12, 3, 17, 'ink');
    }
    for (let i = 0; i < length; i++) {
      const u = x + sign * i, v = y - Math.floor(i * i / length);
      r(u, v - 10, 2, 12, 'bark'); r(u, v - 9, 2, 2, 'rim');
    }
  }
  group('crown');
  function tuft(x, y, size, color) {
    for (let j = -size; j <= size; j++) {
      const w = size - Math.floor(Math.max(0, Math.abs(j) - size / 2) * 1.1);
      r(x - w, y + j, 2 * w + 1, 1, color);
    }
  }
  const lobes = [[23,60,21],[49,59,25],[74,47,30],[99,60,20],[120,44,19],[91,32,23],[48,34,21],[28,42,19],[63,29,19]];
  for (const [i, color] of ['under','low','leaf','tip'].entries()) {
    for (const [x, y, s] of lobes) {
      if (i < 3) tuft(x-i,y-5*i,s-i*3,color);
      for (let j = 0; j < 12; j++) {
        const a = x + ((j * 17 + y) % 31) - 16;
        const b = y - 4*i + ((j * 19 + x * 7) % 24) - 12;
        tuft(a,b,6-i,color);
        if (i === 3 && j % 3 === 0) tuft(a - 2,b - 1,2,'sun');
      }
    }
  }

  sprite('pickup', 109, 46, [54, 45], {
    tire: '#363345', rim: '#bbc2c0', dark: '#235561', blue: '#3e95a0', light: '#83c7bd',
    glass: '#355470', sky: '#7ca3b1', red: '#ce4031', amber: '#ffac48',
  });
  group('cab-and-bed');
  r(4,17,100,21,'ink'); r(6,19,96,16,'blue'); r(6,20,96,3,'light');
  r(4,17,41,3,'ink'); r(7,18,36,1,'cream');
  r(44,3,28,30,'ink'); r(46,5,25,15,'cream'); r(47,7,23,11,'glass');
  for (let i = 0; i < 13; i++) {
    r(70,5+i,3+i,1,'ink');
    if (i > 1) r(69,5+i,1+i,1,'sky');
    r(68+i,5+i,3,1,'cream');
  }
  r(44,2,29,3,'ink'); r(46,4,26,2,'cream');
  r(49,8,18,3,'sky'); r(54,7,2,11,'ink');
  r(45,19,30,16,'dark'); r(47,19,26,15,'blue'); r(47,20,26,3,'light');
  r(47,24,7,2,'ink'); r(48,24,5,1,'cream'); r(68,16,6,5,'ink'); r(69,17,4,2,'rim');
  r(6,30,95,5,'dark'); r(6,32,95,1,'cream'); r(3,22,5,9,'ink'); r(4,23,3,5,'red');
  r(98,22,6,8,'ink'); r(99,23,4,4,'cream'); r(99,27,4,2,'amber');
  for (const x of [1,97]) { r(x,31,10,6,'ink'); r(x+1,32,8,2,'rim'); }
  group('wheels');
  for (const x of [24,84]) {
    r(x-11,29,22,9,'ink'); r(x-5,25,10,19,'ink'); r(x-9,28,18,12,'ink'); r(x-7,26,14,16,'ink');
    r(x-7,30,14,9,'tire'); r(x-4,28,8,13,'tire'); r(x-5,32,10,5,'rim'); r(x-3,30,6,9,'rim');
    r(x-3,32,6,5,'dark'); r(x-2,33,3,2,'cream');
  }

  sprite('street-sign', 43, 58, [21,57], {
    steel: '#939399', edge: '#e5ddd3', green: '#19634d', deep: '#10413f',
    letter: ['#ffdeae','#fff6cd','#ffd095','#b2c9ca'],
  });
  group('post');
  r(19,1,5,56,'ink'); r(20,2,3,54,'steel'); r(20,2,1,54,'edge');
  for (let y = 21; y < 54; y += 6) r(21,y,1,2,'ink');
  group('blade');
  r(1,5,41,13,'ink'); r(2,6,39,11,'deep'); r(3,7,37,8,'green');
  r(3,6,37,1,'edge'); r(3,15,37,1,'steel');
  const letters = ['10001/11011/10101/10001/10001', '010/101/111/101/101', '111/010/010/010/111',
    '1001/1101/1011/1001/1001', '0111/1000/0110/0001/1110','111/010/010/010/010'];
  let x = 5;
  for (const [i, glyph] of letters.entries()) {
    if (i === 4) x += 2;
    const rows = glyph.split('/');
    rows.forEach((row,y) => [...row].forEach((v,u) => {
      if (v === '1') r(x+u,9+y,1,1,'letter');
    }));
    x += rows[0].length + 2;
  }

  sprite('scene', 352, 202, [0,0], {
    lawn: '#69a134', grass: '#528536', tip: '#acc435', shade: '#3c793d', contact: '#235642',
    walk: '#bba9a4', lip: '#d7c1af', seam: '#8e7f81', road: '#4f536b', stripe: '#c4aca2',
  });
  group('verge');
  r(0,0,352,202,'lawn'); r(0,165,352,37,'road'); r(324,0,28,202,'road');
  r(0,165,325,2,'ink'); r(0,165,324,1,'lip'); r(323,0,3,165,'lip');
  r(104,123,219,42,'walk'); r(298,0,25,130,'walk');
  for (let x=108; x<310; x+=26) r(x,124,1,40,'seam');
  for (let y=6; y<135; y+=26) r(298,y,24,1,'seam');
  r(282,161,39,3,'lip'); r(104,123,186,12,'seam'); r(104,123,185,5,'ink');
  for (let x=6; x<312; x+=53) r(x,195,26,3,'stripe');
  for (let y=0; y<150; y+=45) r(346,y,3,19,'stripe');
  group('ground-shadows');
  r(10,133,91,16,'shade'); r(33,140,51,13,'contact');
  r(50,181,99,5,'ink'); r(57,185,83,2,'ink');
  for (const [a,b] of [[15,124],[34,112],[86,122],[90,155],[62,131],[17,152],[285,31],[310,13]]) {
    r(a,b,6,2,'grass'); r(a+3,b-3,2,3,'tip'); r(a,b-2,2,2,'tip');
  }
  objects.at(-1).place = [['o99001',191,131],['o99002',71,148],['o99003',99,186],['o99004',297,157]];
  return objects;
}

if (import.meta.main) {
  const root = fileURLToPath(new URL('../../../../', import.meta.url));
  const objects = corner();
  validateObjects(objects, []);
  const times = ['dawn','day','evening','night'];
  const files = await renderObjects(root, objects, [], times);
  const dir = join(root, 'review', 'street-sign-study');
  mkdirSync(dir, {recursive:true});
  writeFileSync(join(dir,'objects.json'), JSON.stringify({version:1,objects},null,2));
  writeGallery(dir, {example:true}, ['objects'], objects, files, [], times);
  console.log('review/street-sign-study/index.html');
}
