import fs from 'node:fs';
const data=JSON.parse(fs.readFileSync('review/slabs.json'));
fs.writeFileSync('review/slabs.html',`<!doctype html><meta charset="utf-8"><title>Holy Rosary · Slab review</title>
<style>body{margin:0;background:#11252a;color:white;font:16px system-ui}header{position:sticky;top:0;left:0;padding:12px;background:#11252a}canvas{display:block;cursor:crosshair}label{margin-right:20px}</style>
<header><b>Holy Rosary</b> · USGS NAIP · Surface estimates only
<label><input id="show" type="checkbox" checked>Edges</label>
<label><input id="weak" type="checkbox" checked>Amber weaker matches</label>
<label><input id="fill" type="checkbox">Stone shade</label>
Zoom <input id="zoom" type="range" min="40" max="300" value="100">
<br><output id="readout">Hover for position, length × width, clockwise angle from east and brightness.</output></header>
<canvas width="3040" height="2080"></canvas>
<script>
const data=${JSON.stringify(data)}, c=document.querySelector('canvas'),ctx=c.getContext('2d'),im=new Image();
function draw(){
 c.style.width=zoom.value*30.4+'px';
 ctx.drawImage(im,0,0);
 for(const [x,y,l,w,r,g,q] of data){
  if(q<32&&!weak.checked) continue;
  ctx.save();ctx.translate(x*8,(990-y)*8);ctx.rotate(r*Math.PI/180);
  ctx.strokeStyle=q<32?'#ff9b14':'#006e76';ctx.lineWidth=.85;
  ctx.fillStyle='rgb('+g+','+g+','+g+')';
  if(fill.checked)ctx.fillRect(-l*4,-w*4,l*8,w*8);
  if(show.checked)ctx.strokeRect(-l*4,-w*4,l*8,w*8);
  ctx.restore();
 }
}
im.onload=draw;im.src='site8.jpg';
document.querySelectorAll('input').forEach(el=>el.oninput=draw);
c.onpointermove=e=>{
 const x=e.offsetX*380/c.clientWidth,y=990-e.offsetY*260/c.clientHeight;
 let best=Infinity,hit;
 for(const p of data){
  if(!weak.checked&&p[6]<32)continue;
  const d=Math.hypot(p[0]-x,p[1]-y);
  if(d<best){best=d;hit=p}
 }
 readout.value=best<1.8?hit[0]+' E, '+hit[1]+' N (m) · '+hit[2]+' × '+hit[3]+' m · '+hit[4]+'° · '+hit[5]+'/255 · edge score '+hit[6]:'No nearby candidate';
};
</script>`);
