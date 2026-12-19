import { stones } from './cemetery';
import grid from '../../world/generated/holy-rosary-tiles.json';
import detail from '../../world/holy-rosary-detail.json';
import Phaser from 'phaser';

type Point = [number, number];
interface TownMap {
  width: number;
  height: number;
  roads: { points: Point[]; width: number; class: string }[];
  buildings: Point[][];
  cemetery: Point[];
}

// Draw the extract once. The camera can inspect it without reprocessing geometry.
function draw(ctx: CanvasRenderingContext2D, map: TownMap) {
  function path(points: Point[]) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
  }
  ctx.fillStyle = '#244846';
  ctx.fillRect(0, 0, map.width, map.height);
  path(map.cemetery);
  ctx.fillStyle = '#789e50';
  ctx.fill();
  ctx.strokeStyle = '#ffe185';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.translate(1800, 1000);
  ctx.scale(1, -1);
  const [west,north] = grid.origin_northwest_m;
  const scale = grid.cell_metres/16;
  for (const {x,y,length,width,angle,gray} of stones) {
    ctx.save();
    ctx.translate(west+x*scale,north-y*scale);
    ctx.rotate(-angle*Math.PI/180);
    ctx.fillStyle = `rgb(${gray},${gray},${gray})`;
    ctx.fillRect(-length*scale/2,-width*scale/2,length*scale,width*scale);
    ctx.restore();
  }
  ctx.strokeStyle = '#ffebc4';
  ctx.lineWidth = 1.5;
  for (const [x,y,u,v] of detail.walks) {
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(u,v);
    ctx.stroke();
  }
  ctx.fillStyle = '#dd8f70';
  for (const [w,s,e,n] of detail.roofs) ctx.fillRect(w,s,e-w,n-s);
  ctx.restore();
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const border of [true, false]) {
    for (const road of map.roads) {
      path(road.points);
      ctx.lineWidth = road.width + (border ? 3 : 0);
      ctx.strokeStyle = border ? '#183336' : road.class === 'primary' ? '#ffc564' : '#f7e4b7';
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#dd8f70';
  for (const building of map.buildings) {
    path(building);
    ctx.fill();
  }
}

export function createAtlas(map: TownMap) {
  const size = 1200;
  const target = document.querySelector<HTMLElement>('#map')!;
  const scale = document.querySelector<HTMLElement>('#scale')!;
  const xs = map.cemetery.map(([x]) => x);
  const ys = map.cemetery.map(([, y]) => y);
  const midX = (Math.min(...xs) + Math.max(...xs)) / 2;
  const midY = (Math.min(...ys) + Math.max(...ys)) / 2;

  return new Promise<(zoom: boolean | null) => void>((resolve, reject) => {
    new Phaser.Game({
      parent: target, width: size, height: size, type: Phaser.CANVAS,
      banner: false, audio: { noAudio: true }, fps: { limit: 24 },
      scene: {
        create(this: Phaser.Scene) {
          const texture = this.textures.createCanvas('kaplan', map.width, map.height);
          if (!texture) return reject(new Error('Cannot create map texture'));
          draw(texture.context, map);
          texture.refresh();
          this.add.image(0, 0, 'kaplan').setOrigin(0);
          const camera = this.cameras.main;
          camera.setBounds(0, 0, map.width, map.height);
          resolve((zoom) => {
            // The walk has its own canvas and animation loop.
            if (zoom === null) return this.game.loop.sleep();
            const span = zoom ? 400 : map.width;
            const height = zoom ? size : Math.round(size * map.height / map.width);
            this.scale.resize(size, height);
            target.style.aspectRatio = size + ' / ' + height;
            camera.setZoom(Math.min(size / span, height / (zoom ? 400 : map.height)));
            camera.centerOn(zoom ? midX : map.width / 2, zoom ? midY : map.height / 2);
            target.setAttribute('aria-label', zoom ? 'Holy Rosary Cemetery and nearby roads' : 'North-up map of Kaplan');
            scale.textContent = zoom ? '400 m across' : (span / 1000) + ' km across';
            this.game.loop.wake();
          });
        },
      },
    });
  });
}
