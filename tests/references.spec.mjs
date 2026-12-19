import { expect, test } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

test('browse the reference atlas offline and keep possible views unconfirmed', async ({page,context}, info) => {
  const issues = [];
  page.on('pageerror', e => issues.push(e.message));
  page.on('request', r => { if (/^https?:/.test(r.url())) issues.push('Network request'); });
  await context.setOffline(true);
  await mkdir(info.outputPath('pipeline'), {recursive:true});
  await mkdir(info.outputPath('references/kaplan'), {recursive:true});
  await page.screenshot({path:info.outputPath('references/kaplan/fixture.jpg')});
  const data = {
    counts:{ buildings:2, aerials:1, street_photos:2, without_possible_views:1 },
    bounds:{ min_x:-100, max_x:100, min_y:-100, max_y:100 },
    roads:[{id:'r', name:'Example Road',width_m:6,points:[[-100,-20],[100,-20]]}],
    views:[{id:'k00000-h010',heading:10,camera_m:[0,-20],fov:100,road:'r',image:'fixture.jpg',date:'2025-01'},
      {id:'k00000-h190',heading:190,camera_m:[0,-20],fov:100,road:'r',image:'fixture.jpg',date:'2025-01'}],
    buildings:[{id:'12345678-0001',key:'12345678',center:[0,0],footprint:[[-5,-5],[5,-5],[5,5],[-5,5]],
      aerial:{image:'fixture.jpg',bounds_m:[-25,-25,25,25],footprint_px:[[1,10],[9,10],[9,100],[1,100]]},
      possible_views:[{view:'k00000-h010',distance_m:20}]},
      {id:'88888888-0002',key:'88888888',center:[50,0],footprint:[[45,-5],[55,-5],[55,5],[45,5]],
       aerial:null,possible_views:[]}],
  };
  const template = await readFile(new URL('../pipeline/references.html',import.meta.url),'utf8');
  const source=info.outputPath('pipeline/references.html');
  await writeFile(source,template);
  const file=info.outputPath('references/kaplan/index.html');
  await writeFile(file,template.replace('<!--CATALOG-->',() => JSON.stringify(data)));
  await page.goto(pathToFileURL(source).href, {waitUntil:'commit'});
  await page.waitForURL(url=>url.pathname===pathToFileURL(file).pathname);
  await expect(page.locator('#startup')).toBeHidden();
  await expect(page.locator('#key')).toHaveText('12345678');
  await page.locator('#crop').evaluate(img=>img.decode());
  await page.locator('#photo').evaluate(img=>img.decode());
  await expect(page.locator('#googleMap')).toHaveAttribute('href', /query=30\.0031880,-92\.2860150$/);
  await expect(page.locator('#googleStreet')).toHaveAttribute('href', /viewpoint=30\.0030076,-92\.2860150&heading=0\.00&/);
  expect(await page.evaluate(()=>document.body.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('#trace').click();
  await expect(page.locator('#outline')).toBeHidden();
  await expect(page.locator('#show')).toHaveAttribute('aria-pressed','true');
  await page.locator('#show').click();
  await expect(page.locator('#show')).toHaveAttribute('aria-pressed','false');
  await page.locator('#fit').click();
  const map=page.locator('#map');
  const point=await map.evaluate(el=>{
    const {clientWidth:w,clientHeight:h}=el;
    return {x:w/2+Math.min(w-22,h-22)/4,y:h/2};
  });
  await map.click({position:point});
  await expect(page.locator('#key')).toHaveText('88888888');
  await expect(page.locator('#crop')).toBeHidden();
  await page.locator('#query').fill('example');
  await page.locator('#query').press('Enter');
  await expect(page.locator('#key')).toHaveText('12345678');
  const pending=page.waitForEvent('download');
  await page.locator('#save').click();
  const brief=JSON.parse(await readFile(await (await pending).path(),'utf8'));
  expect(brief).toMatchObject({status:'needs review',feature:data.buildings[0].id,entrance:null});
  await page.locator('#filter').selectOption('street');
  await expect(page.locator('#photo')).toBeHidden();
  await expect(page.locator('#googleStreet')).toContainText('nearby');
  await expect(page.locator('#googleStreet')).toHaveAttribute('href', /heading=68\.20&/);
  await expect(page.locator('#googleMap')).toHaveAttribute('href', /query=30\.0031880,-92\.2854968$/);
  await page.locator('#allPhotos').click();
  await page.locator('#unused').check();
  await expect(page.locator('#photos a')).toHaveCount(1);
  await expect(page.locator('#photos')).toContainText('k00000-h190');
  await page.locator('#close').click();
  expect(issues).toEqual([]);
});
