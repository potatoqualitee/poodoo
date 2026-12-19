import { drawRelief } from './devotional';

type Context = CanvasRenderingContext2D;
function brush(ctx: Context, x: number, y: number) {
  return (color: string, dx: number, dy: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x+dx,y+dy,w,h);
  };
}
const ink = '#483c50', ivory = '#fff4da', shade = '#8b8291', stone = '#d7c7b9';

export function flag(ctx: Context, x: number, y: number) {
  const b = brush(ctx,x,y);
  b('#466233',-3,0,15,4);
  b(ink,-5,-5,11,8);
  b(shade,-4,-4,9,6);
  b(stone,-4,-4,6,5);
  b(ivory,-4,-5,9,2);
  b(ink,-1,-68,3,63);
  b('#ddd8cb',0,-68,1,63);
  b('#f9c45d',-1,-70,3,3);
  for (const [dx,dy,w] of [[-25,2,7],[-18,1,5],[-13,0,6],[-7,1,6]]) {
    b(ink,dx,-66+dy,w,15);
    for (let i=0;i<13;i++) b(i%2 ? ivory : '#bd4243',dx,-65+dy+i,w,1);
  }
  b('#32416a',-12,-64,11,7);
  for (let i=0;i<3;i++) for (let j=0;j<4;j++) b(ivory,-11+j*2+i%2,-63+i*2,1,1);
}

export function sign(ctx: Context, x: number, y: number) {
  const b = brush(ctx,x,y);
  for (const i of [-8,7]) {
    b('#476436',i,0,6,2);
    b(ink,i,-17,3,18);
    b(ivory,i,-17,2,17);
  }
  b('#55605c',-6,-15,14,9);
  b('#efeada',-6,-14,14,7);
  b('#344e44',-5,-12,12,3);
  b('#344e44',-3,-13,8,5);
  b(ivory,-3,-12,8,3);
}

export function pairedCrosses(ctx: Context, x: number, y: number) {
  const b = brush(ctx,x,y);
  b(ink,-11,-10,23,15);
  b(shade,-10,-9,21,13);
  b(stone,-10,-9,19,10);
  b(ivory,-10,-9,20,2);
  for (const dx of [-5,5]) {
    b(ink,dx-3,-9,7,5);
    b(shade,dx-2,-9,5,4);
    b(ink,dx-2,-19,5,11);
    b(ink,dx-4,-17,9,4);
    b(stone,dx-1,-18,3,10);
    b(ivory,dx-3,-16,7,2);
    b(ivory,dx-1,-18,1,10);
  }
}

function flowers(ctx: Context, x: number, y: number, color: string) {
  const b = brush(ctx,x,y);
  b(ink,-2,-3,5,4);
  b('#c59969',-1,-3,2,3);
  b('#294e40',-4,-6,8,3);
  b('#678538',-2,-8,5,4);
  b(color,-3,-7,3,3);
  b(color,1,-9,3,4);
  b('#ffe7ac',-1,-8,2,2);
  b('#ffb454',1,-5,2,2);
}

// The raised northern terrace, glass-fronted hall and outdoor banks each
// occupy an existing blocked roof. Cache the masonry at native resolution.
const buildings = new Map<string, HTMLCanvasElement>();
export function building(ctx: Context, west: number, north: number, x: number, y: number, w: number, h: number) {
  const key = [west,north,w,h].join(',');
  let tile = buildings.get(key);
  if (!tile) {
    tile = document.createElement('canvas');
    tile.width = w+16;
    tile.height = h+60;
    const c = tile.getContext('2d')!;
    c.translate(8,52);
    if (west === 160 && north === 939) terrace(c,w,h);
    else if (west === 154 && north === 826) hall(c,w,h);
    else vaults(c,w,h,west === 136 && north === 826);
    buildings.set(key,tile);
  }
  ctx.drawImage(tile,x-8,y-h-52);
}

function terrace(c: Context, w: number, h: number) {
  const b = brush(c,0,0);
  b(ink,0,-12,w,h+12);
  b('#ad8875',1,-11,w-2,h+10);
  for (let r=0;r<3;r++) {
    b('#765654',1,h-4-r*4,w-2,1);
    for(let i=5+(r%2)*7;i<w;i+=14) b('#89655a',i,h-7-r*4,1,3);
  }
  b('#c3a797',1,-11,w-2,h-1);
  for (let row=0;row<10;row++) {
    for (let col=0;col<8;col++) {
      const x=3+col*20, y=-9+row*23;
      if ((col===3 || col===4) && row>2) continue;
      b('#ebd5bb',x,y,19,22);
      b('#fff0d6',x,y,19,2);
      b('#907574',x+4,y+12,11,5);
      b('#b19989',x+5,y+12,9,4);
      const n = (col*13+row*7+col*row)%11;
      if (n<5) flowers(c,x+9,y+8,['#e85a51','#ffa048','#ffb3cb',ivory,'#a681c8'][n]);
    }
  }
  b('#eddcc8',63,60,39,h-72);
  for(let i=75;i<h-12;i+=25) b('#c3ad9f',63,i,39,1);
  b(ivory,1,h-13,w-2,3);
  b(ink,66,50,27,13);
  b(shade,67,51,25,11);
  b(stone,70,44,19,15);
  b(ivory,70,44,19,4);
  drawRelief(c,'statue',79,26);
}

function hall(c: Context, w: number, h: number) {
  const b = brush(c,0,0);
  b(ink,0,-28,w,h+28);
  b('#b78e70',1,h-27,w-2,26);
  b('#886151',2,h-27,w-4,5);
  b('#d5b39a',2,h-21,w-4,2);
  b('#dfd1c0',1,-27,w-2,h-5);
  b('#bdadab',w-10,-24,9,h-7);
  b('#fff1cc',3,-27,w-6,4);
  b('#a69793',6,-20,w-16,2);
  b('#a69793',6,-18,2,h-24);
  b(ink,-6,h-36,w+12,9);
  b('#edd2aa',-5,h-35,w+10,5);
  b('#fff1ce',-5,h-35,w+10,2);
  b('#825e55',-5,h-30,w+10,2);
  b('#e5d7c2',10,h,w-20,4);
  for (const x of [18,w-51]) {
    b('#634856',x-4,h-26,41,26);
    b('#dcb793',x-4,h-26,3,26);
    b('#dcb793',x+34,h-26,3,26);
    b('#344157',x,h-25,33,25);
    for (let i=0;i<4;i++) {
      b('#527077',x+i*8+1,h-16,6,8);
      b('#869892',x+i*8+1,h-16,3,5);
      b('#c2b9ae',x+i*8,h-25,1,25);
    }
    b('#d6d0bc',x,h-18,33,2);
    b(ivory,x+14,h-11,1,5);
    b(ivory,x+18,h-11,1,5);
  }
  b('#354d49',w/2-1,h-22,2,13);
  b('#354d49',w/2-5,h-18,10,2);
  b('#594149',w/2-4,h-7,8,3);
  for (const x of [6,w/2-9,w-9]) {
    b('#294438',x-6,h-4,15,7);
    b('#3b6439',x-4,h-8,11,8);
    b('#728839',x-3,h-9,6,4);
    b('#a8ac45',x-5,h-6,4,2);
  }
}

function vaults(c: Context, w: number, h: number, statue: boolean) {
  const b = brush(c,0,0);
  b(ink,0,-24,w,h+24);
  b('#b48c7c',1,-23,w-2,h+22);
  b('#dec5ab',2,-22,w-4,h-6);
  b('#c8aa9d',w/2,-22,w/2-2,h-6);
  b('#fff0d2',2,-23,w-4,3);
  b('#765655',1,h-26,w-2,25);
  for(let i=2;i+13<w;i+=15) for(let j=0;j<3;j++) {
    const y=h-25+j*8;
    b('#bf9987',i,y,14,7);
    b('#e5c4aa',i,y,14,1);
    b('#88635d',i+6,y+3,3,2);
    if ((i+7*j)%13<2) flowers(c,i+4,y+7,j===1?'#e96156':ivory);
  }
  b(ink,-3,h-30,w+6,5);
  b('#f9dfba',-2,h-29,w+4,3);
  if (statue) {
    b(ink,58,-28,13,12);
    b(stone,59,-27,11,10);
    b(ivory,59,-27,11,2);
    drawRelief(c,'statue',64,-45);
  }
}

export function drainage(ctx: Context, x: number, y: number, width: number) {
  const b = brush(ctx,x,y);
  b('#819245',0,-9,width,18);
  b('#627237',0,-6,width,12);
  b('#554c3b',0,-3,width,7);
  b('#889485',0,-2,width,4);
  for (let i=0;i<width-16;i+=13) {
    const d = i%5;
    b('#a19e52',i,-7-d,7,3);
    b('#456238',i+4,3,5+d,5);
    if (d<2) b('#c2c6a1',i,0,7,1);
  }
  b('#c5ad90',-42,-46,42,62);
  b('#e5d3b6',-41,-45,39,58);
  b('#95847e',-32,0,30,1);
  b('#5e554d',-4,-6,9,12);
  b('#d9cdb7',-3,-5,8,10);
  b('#433e42',0,-3,5,6);
}

export function culvert(ctx: Context, x: number, y: number) {
  const b = brush(ctx,x,y);
  b('#8c8247',-12,-6,25,11);
  b('#a87950',-9,-4,18,8);
  b('#584746',-6,-3,13,7);
  b(stone,-5,-5,11,7);
  b(ivory,-3,-6,7,2);
  b('#393542',-4,-2,9,5);
  b('#788b84',-3,2,7,2);
}

export function grate(ctx: Context, x: number, y: number) {
  const b = brush(ctx,x,y);
  b('#b5a48b',-10,-6,21,13);
  b('#e2cfb4',-9,-5,19,10);
  b('#3b393d',-7,-4,15,8);
  for(let i=-6;i<7;i+=3) b('#888584',i,-4,1,8);
}
