import { readFileSync, writeFileSync } from 'node:fs';

const json = file => JSON.parse(readFileSync(file, 'utf8'));
const map = json('game/public/generated/kaplan.json');
const detail = json('world/holy-rosary-detail.json');
const h1 = json('world/holy-rosary-h1.json');
const points = line => line.map(([x,y]) => [x-1800,1000-y].join(',')).join(' ');
const blocks = [...detail.blocks,...detail.sparse].map(([w,s,e,n]) =>
  '<rect x="'+w+'" y="'+s+'" width="'+(e-w)+'" height="'+(n-s)+'"/>').join('');
const routes = map.roads.filter(r => r.points.some(([x,y]) => x>=1800 && x<=2180 && y<=270))
  .map(r => '<polyline points="'+points(r.points)+'"/>').join('');
const junctions = h1.junctions.map(({coordinates:[x,y]}) =>
  '<circle cx="'+x+'" cy="'+y+'" r="1.6"/>').join('');
const walks = detail.walks.map(([x,y,u,v]) =>
  '<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'"/>').join('');

writeFileSync('review/holy-rosary.html', `<!doctype html><meta charset="utf-8">
<title>Holy Rosary | Alignment</title>
<style>body{background:#10232b;color:#f5efd9;font:16px system-ui;margin:2% auto;width:min(96%,1140px)}
label{margin-right:1em}svg{display:block;width:100%;margin:16px 0;cursor:crosshair}output{float:right}</style>
<h2>Holy Rosary · Kaplan</h2>
<output id="coords">Hover for local metres</output>
<label><input type="checkbox" checked data-layer="roads">Cyan roads</label>
<label><input type="checkbox" checked data-layer="blocks">Gold blocks & walks</label>
<label><input type="checkbox" checked data-layer="boundary">Boundary & junctions</label>
<label>Overlay <input id="fade" type="range" value="85"></label>
<svg viewBox="0 0 380 260">
<image href="site.jpg" width="380" height="260"/>
<g id="layers" transform="translate(0 990) scale(1 -1)" opacity=".85" fill="none">
<g id="blocks" stroke="#ffce39" stroke-width=".65">${blocks}${walks}</g>
<g id="roads" stroke="#22faff" stroke-width=".65">${routes}</g>
<g id="boundary"><polygon points="${points(map.cemetery)}" stroke="white" stroke-width=".7"/>
<g fill="#fa4646" stroke="white" stroke-width=".45">${junctions}</g></g></g></svg>
USGS NAIP · Overture Maps / © OpenStreetMap contributors · North up · 380 × 260 m · Blocks are approximate.
<script>
const g=document.querySelector('#layers');
document.querySelector('#fade').oninput=e=>g.style.opacity=e.target.value/100;
for(const box of document.querySelectorAll('[data-layer]')) box.onchange=()=>
 document.getElementById(box.dataset.layer).style.display=box.checked?'':'none';
document.querySelector('svg').onpointermove=e=>{
 const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.getScreenCTM().inverse());
 document.querySelector('output').value=p.x.toFixed(1)+' E, '+p.y.toFixed(1)+' N (m)';
};
</script>`);
