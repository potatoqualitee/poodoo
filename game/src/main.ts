import '@fontsource/jersey-10/latin-400.css';
import './style.css';
import './pwa';
import { createWalk } from './walk';

const cover = document.querySelector<HTMLElement>('#cover')!;
const atlas = document.querySelector<HTMLElement>('#atlas')!;
const open = document.querySelector<HTMLButtonElement>('#open')!;
const visit = document.querySelector<HTMLAnchorElement>('#visit')!;
const town = document.querySelector<HTMLButtonElement>('#town')!;
const rosary = document.querySelector<HTMLButtonElement>('#rosary')!;
const back = document.querySelector<HTMLButtonElement>('#back')!;
const error = document.querySelector<HTMLElement>('#error')!;
const walkButton = document.querySelector<HTMLButtonElement>('#walk')!;
const heights = document.querySelector<HTMLButtonElement>('#heights')!;
const walking = document.querySelector<HTMLElement>('#walking')!;
const map = document.querySelector<HTMLElement>('#map')!;
let walk: ReturnType<typeof createWalk> | undefined;
let showView: ((zoom: boolean | null) => void) | undefined;

function cemeteryLink() {
  return /^#holy-rosary(?:\/(\d{1,5},\d{1,5})(?:\/(\d{1,3}))?)?$/.exec(location.hash);
}

function leaveCemetery() {
  if (cemeteryLink()) history.replaceState(null, '', location.pathname + location.search);
}

function selectView(zoom: boolean) {
  leaveCemetery();
  walk?.(false);
  walking.hidden = true;
  map.hidden = false;
  walkButton.setAttribute('aria-pressed', 'false');
  heights.setAttribute('aria-pressed', 'false');
  showView?.(zoom);
  town.setAttribute('aria-pressed', String(!zoom));
  rosary.setAttribute('aria-pressed', String(zoom));
}

open.hidden = visit.hidden = false;
open.onclick = async () => {
  open.disabled = true;
  open.textContent = 'Loading…';
  error.hidden = true;
  try {
    if (!showView) {
      const [engine, response] = await Promise.all([
        import('./atlas'),
        fetch('/generated/kaplan.json'),
      ]);
      if (!response.ok) throw new Error('Missing map');
      showView = await engine.createAtlas(await response.json());
    }
    cover.hidden = true;
    atlas.hidden = false;
    if (cemeteryLink()) {
      enterWalk('rosary', true);
      walkButton.focus({ preventScroll: true });
    } else {
      selectView(false);
      town.focus({ preventScroll: true });
    }
  } catch (reason) {
    console.error(reason);
    error.hidden = false;
    error.textContent = 'Map unavailable. Run npm run map and try again.';
  } finally {
    open.disabled = false;
    open.textContent = 'Explore map';
  }
};

town.onclick = () => selectView(false);
rosary.onclick = () => selectView(true);
walkButton.onclick = () => enterWalk('rosary');
heights.onclick = () => enterWalk('heights');
function enterWalk(scene: 'rosary' | 'heights', startWide = false) {
  if (!walk) {
    const canvas = document.createElement('canvas');
    canvas.id = 'walk-canvas';
    canvas.setAttribute('role', 'img');
    walking.append(canvas);
    walk = createWalk(canvas, startWide);
  }
  map.hidden = true;
  showView?.(null);
  walking.hidden = false;
  town.setAttribute('aria-pressed', 'false');
  rosary.setAttribute('aria-pressed', 'false');
  const home = scene === 'heights';
  if (home) leaveCemetery();
  else if (!cemeteryLink()) history.replaceState(null, '', visit.hash);
  walkButton.setAttribute('aria-pressed', String(!home));
  heights.setAttribute('aria-pressed', String(home));
  if (home) document.querySelector<HTMLElement>('#scale')!.textContent = 'Coastal Heights';
  document.querySelector<HTMLElement>('#walk-hint')!.textContent = home
    ? 'Walk up to the house or down the drive.' : 'Tap to walk · Estimated layout';
  const link = cemeteryLink();
  walk(scene, link?.[1], Number(link?.[2]));
}
back.onclick = () => {
  leaveCemetery();
  walk?.(false);
  showView?.(null);
  atlas.hidden = true;
  cover.hidden = false;
  open.focus({ preventScroll: true });
};
function followCemeteryLink() {
  if (cemeteryLink()) {
    if (atlas.hidden) open.click();
    else enterWalk('rosary');
  } else if (walkButton.getAttribute('aria-pressed') === 'true' && !atlas.hidden) {
    back.click();
  }
}
window.addEventListener('hashchange', followCemeteryLink);
followCemeteryLink();
document.addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]')) return;
  if (event.key === 'Escape' && !atlas.hidden) back.click();
  if (event.key === 'Enter' && document.activeElement === document.body && !cover.hidden) open.click();
});
