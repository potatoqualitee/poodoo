// The foot of the trunk is (0, 0). Keep the exposed forks and the
// long right-hand branch legible against open grass at walking scale.
export function chickenTree() {
  const sprite = document.createElement('canvas');
  sprite.width = 124;
  sprite.height = 120;
  const ctx = sprite.getContext('2d')!;
  ctx.translate(58, 114);
  const ink = '#39243a', bark = '#885044', light = '#c5845b';
  type Joint = [x: number, y: number, width: number];
  const limbs: Joint[][] = [
    [[0,-4,11],[-3,-9,10],[-5,-19,9],[-12,-30,10],[-13,-37,9],[-10,-48,8],
      [-10,-59,8],[-15,-69,7],[-14,-80,6],[-19,-92,4],[-18,-106,2],[-15,-111,1]],
    [[-11,-29,7],[-19,-37,5],[-32,-41,4],[-42,-49,3],[-45,-59,2],[-52,-66,1]],
    [[-31,-41,3],[-44,-41,2],[-52,-46,1]],
    [[-20,-37,4],[-25,-49,3],[-33,-55,2],[-35,-63,1]],
    [[-10,-49,5],[-23,-56,4],[-27,-66,3],[-34,-71,2],[-44,-86,1]],
    [[-27,-66,3],[-38,-68,2],[-46,-75,2],[-55,-77,1]],
    [[-15,-69,5],[-22,-78,4],[-31,-82,3],[-35,-93,2],[-43,-101,1]],
    [[-31,-82,3],[-29,-95,2],[-31,-104,1]],
    [[-18,-91,3],[-24,-99,2],[-25,-108,1]],
    [[-14,-80,5],[-4,-90,4],[4,-94,3],[8,-104,2],[15,-111,1]],
    [[-3,-91,3],[-6,-99,2],[-4,-107,1]],
    [[4,-94,3],[17,-95,2],[26,-101,1]],
    [[-10,-58,7],[0,-67,6],[12,-70,5],[25,-79,4],[37,-82,3],[51,-91,2],[59,-91,1]],
    [[1,-68,4],[5,-80,3],[13,-85,2],[16,-90,1]],
    [[25,-79,3],[28,-90,2],[37,-99,1]],
    [[37,-82,3],[47,-80,2],[56,-73,1]],
    [[12,-70,4],[24,-66,3],[36,-66,2],[48,-60,1]],
    [[35,-66,2],[40,-71,1]],
    [[-10,-48,4],[0,-50,3],[9,-49,1]],
    [[-12,-32,4],[-3,-39,3],[7,-39,2],[15,-43,1]],
    [[-3,-39,2],[0,-45,1]],
  ];

  // Lay the contour under every branch before joining the warm bark.
  for (const outline of [true, false]) {
    for (const limb of limbs) {
      for (let i = 1; i < limb.length; i++) {
        const [ax, ay, a] = limb[i-1], [bx, by, b] = limb[i];
        const steps = Math.max(Math.abs(bx-ax), Math.abs(by-ay));
        for (let j = 0; j <= steps; j++) {
          const w = Math.round(a + (b-a)*j/steps);
          const x = Math.round(ax + (bx-ax)*j/steps) - (w >> 1);
          const y = Math.round(ay + (by-ay)*j/steps) - (w >> 1);
          if (outline) {
            ctx.fillStyle = ink;
            ctx.fillRect(x, y, w, w);
          } else if (w >= 3) {
            ctx.fillStyle = bark;
            ctx.fillRect(x+1, y+1, w-2, w-2);
            ctx.fillStyle = light;
            ctx.fillRect(x+1, y+1, Math.ceil(w/4), Math.ceil(w/3));
          }
        }
      }
    }
  }
  // Flared roots, bark plates and a broken sunlit edge on the leaning trunk.
  ctx.fillStyle = ink;
  ctx.fillRect(-9,-2,19,4);
  ctx.fillRect(-6,-5,13,5);
  ctx.fillStyle = bark;
  ctx.fillRect(-5,-6,9,6);
  ctx.fillRect(-7,-2,13,2);
  ctx.fillStyle = '#5c3440';
  for (const [x,y,w,h] of [[-8,-21,2,6],[-4,-12,2,5],[-15,-37,3,4],[-12,-57,2,5],[-16,-77,2,4]]) {
    ctx.fillRect(x,y,w,h);
  }
  ctx.fillRect(1,-8,3,7);
  ctx.fillRect(-3,-16,2,6);
  ctx.fillRect(-10,-29,3,7);
  ctx.fillStyle = light;
  ctx.fillRect(-6,-11,3,10);
  ctx.fillRect(-8,-18,3,8);
  ctx.fillRect(-12,-25,3,6);
  ctx.fillStyle = '#e2a36a';
  ctx.fillRect(-8,-18,2,5);
  ctx.fillRect(-6,-10,2,5);
  ctx.fillRect(-16,-32,2,4);
  ctx.fillRect(-13,-53,2,6);
  // A few clusters left on the tips of the otherwise bare crown.
  for (const [x,y] of [[-51,-65],[-47,-76],[-34,-96],[-27,-106],[-16,-110],
    [6,-102],[22,-99],[13,-86],[34,-97],[51,-91],[53,-76],[43,-63],[-32,-55]]) {
    ctx.fillStyle = '#593747';
    ctx.fillRect(x-1,y,3,4);
    ctx.fillRect(x+3,y+3,2,3);
    ctx.fillStyle = '#d9af72';
    ctx.fillRect(x-1,y,2,2);
  }
  return sprite;
}
