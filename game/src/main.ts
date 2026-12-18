import '@fontsource/jersey-10/latin-400.css';
import './style.css';
import './pwa';

const cover = document.querySelector<HTMLElement>('#cover')!;
const atlas = document.querySelector<HTMLElement>('#atlas')!;
const open = document.querySelector<HTMLButtonElement>('#open')!;
const town = document.querySelector<HTMLButtonElement>('#town')!;
const rosary = document.querySelector<HTMLButtonElement>('#rosary')!;
const back = document.querySelector<HTMLButtonElement>('#back')!;
const error = document.querySelector<HTMLElement>('#error')!;
let showView: ((zoom: boolean) => void) | undefined;

function selectView(zoom: boolean) {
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
back.onclick = () => {
  atlas.hidden = true;
  cover.hidden = false;
  open.focus({ preventScroll: true });
};
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !atlas.hidden) back.click();
  if (event.key === 'Enter' && document.activeElement === document.body && !cover.hidden) open.click();
});
