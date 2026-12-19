// Pale stone reliefs. Keep the shading close to the white masonry.
const palette: Record<string, string> = {
  k: '#534963', s: '#858297', m: '#b8b6c2', w: '#e8e4da', h: '#fffae7',
};

const robed = [
  '...kkk...',
  '..khhwk..',
  '..kwsmk..',
  '..khwmk..',
  '.khmwmkk.',
  '.kwmswwk.',
  'khwmhwmsk',
  'kwmwhsmsk',
  'kmwhmmwsk',
  '.ksmwwsk.',
  '.khwwmsk.',
  '.khwmwsk.',
  '.kwwmwsk.',
  'khwwmwmsk',
  'khwmwwmsk',
  'kwwmwmmsk',
  '.kmmsssk.',
  'kkkkkkkkk',
];

const corpus = [
  '.......sss.......',
  '......swwms......',
  'hh....smwms....hh',
  'mhhww.smsms.wwhhm',
  '.smwhhwmwmwhhwms.',
  '...smwwhhwwwms...',
  '.....smwhhwms....',
  '......swhwms.....',
  '......smwwms.....',
  '.......swms......',
  '......smwwms.....',
  '......shhhws.....',
  '.....shwmwms.....',
  '.....smswmms.....',
  '......swmsws.....',
  '......swwms......',
  '.......swms......',
  '.......smws......',
  '.......swms......',
  '.......swwms.....',
];

export function drawRelief(ctx: CanvasRenderingContext2D, kind: 'statue' | 'corpus', x: number, y: number) {
  const rows = kind === 'statue' ? robed : corpus;
  const left = x - Math.floor(rows[0].length/2);
  rows.forEach((row, j) => {
    for (let i=0; i<row.length; i++) {
      if (row[i] === '.') continue;
      ctx.fillStyle = palette[row[i]];
      ctx.fillRect(left+i, y+j, 1, 1);
    }
  });
}
