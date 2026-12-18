import '@fontsource/jersey-10/latin-400.css';
import './style.css';
import './pwa';
import { createWalk } from './walk';

const cover = document.querySelector<HTMLElement>('#cover')!;
const atlas = document.querySelector<HTMLElement>('#atlas')!;
const open = document.querySelector<HTMLButtonElement>('#open')!;
const town = document.querySelector<HTMLButtonElement>('#town')!;
const rosary = document.querySelector<HTMLButtonElement>('#rosary')!;
const back = document.querySelector<HTMLButtonElement>('#back')!;
const error = document.querySelector<HTMLElement>('#error')!;
const walkButton = document.querySelector<HTMLButtonElement>('#walk')!;
const walking = document.querySelector<HTMLElement>('#walking')!;
const map = document.querySelector<HTMLElement>('#map')!;
let walk: ((show: boolean) => void) | undefined;
let showView: ((zoom: boolean) => void) | undefined;

function selectView(zoom: boolean) {
  walk?.(false);
  walking.hidden = true;
  map.hidden = false;
  walkButton.setAttribute('aria-pressed', 'false');
  showView?.(zoom);
  town.setAttribute('aria-pressed', String(!zoom));
  rosary.setAttribute('aria-pressed', String(zoom));
}

open.hidden = false;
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
    selectView(false);
    town.focus({ preventScroll: true });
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
walkButton.onclick = () => {
  if (!walk) {
    const canvas = document.createElement('canvas');
    canvas.id = 'walk-canvas'; canvas.width = canvas.height = 320;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Walking view of Holy Rosary Cemetery');
    walking.append(canvas);
    walk = createWalk(canvas);
  }
  map.hidden = true;
  walking.hidden = false;
  town.setAttribute('aria-pressed', 'false');
  rosary.setAttribute('aria-pressed', 'false');
  walkButton.setAttribute('aria-pressed', 'true');
  document.querySelector<HTMLElement>('#scale')!.textContent = 'Walking view';
  walk(true);
};
back.onclick = () => {
  walk?.(false);
  atlas.hidden = true;
  cover.hidden = false;
  open.focus({ preventScroll: true });
};
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !atlas.hidden) back.click();
  if (event.key === 'Enter' && document.activeElement === document.body && !cover.hidden) open.click();
});
