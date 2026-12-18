'use strict';
const byId = (id) => document.getElementById(id);
const photos = new Map();
let collection = structuredClone(Houses.examples);
let index = 0,
  mode = 'house',
  dirty = false,
  photoUrl;
const current = () => collection[index];
const first = () => Math.floor(index / 3) * 3;
const neighbors = () => collection.slice(first(), first() + 3);
const uri = (art) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art.svg);

function render() {
  const h = current();
  const sprite = Houses.house(h);
  const scene =
    mode === 'sprite'
      ? sprite
      : Houses.street(mode === 'street' ? neighbors() : [h], byId('visitor').checked);
  byId('visitor').disabled = mode === 'sprite';
  byId('stage').className = mode;
  byId('scene').src = uri(scene);
  byId('scene').alt = mode === 'street' ? 'Comparison street' : 'House ' + h.id;
  byId('size').textContent = sprite.width + ' × ' + sprite.height + ' px sprite';
  for (const button of document.querySelectorAll('[data-view]'))
    button.setAttribute('aria-pressed', mode === button.dataset.view);
  byId('count').textContent = index + 1 + ' / ' + collection.length;
  byId('back').disabled = first() === 0;
  byId('next').disabled = first() + 3 >= collection.length;
  byId('cards').replaceChildren(
    ...neighbors().map((item, i) => {
      const button = document.createElement('button');
      button.setAttribute('aria-pressed', h === item);
      const img = new Image();
      img.alt = '';
      img.src = uri(item === h ? sprite : Houses.house(item));
      button.append(img, item.id);
      button.onclick = () => select(first() + i);
      return button;
    }),
  );
}

function chooser(caption, values, value, change) {
  const label = document.createElement('label');
  const select = document.createElement('select');
  for (const option of values) select.add(new Option(option, option, false, option === value));
  select.onchange = () => {
    change(select.value);
    dirty = true;
    render();
  };
  label.append(caption, select);
  return label;
}

function editBays() {
  const bays = current().bays;
  byId('less').disabled = bays.length === 2;
  byId('more').disabled = bays.length === 6;
  byId('bays').replaceChildren(
    ...bays.map((bay, i) => {
      const choices = Houses.options.bay;
      const label = chooser('Bay ' + (i + 1), choices, bay, (value) => {
        const door = bays.indexOf('Door');
        if (value === 'Door') bays[door] = bay;
        bays[i] = value;
        editBays();
      });
      // Move the door by choosing Door at its destination. Swap the old opening back.
      if (bay === 'Door') {
        label.querySelector('select').disabled = true;
        label.title = 'Choose Door in another bay to move it.';
      }
      return label;
    }),
  );
}

function select(next) {
  index = next;
  const h = current();
  byId('id').textContent = h.id;
  byId('remove').disabled = collection.length === 1;
  byId('repair').checked = h.repair;
  byId('truck').checked = h.truck;
  byId('truck').disabled = h.parking === 'None';
  byId('setback').value = h.setback;
  const fields = {
    roof: 'Roof shape',
    surface: 'Roof material',
    walls: 'Walls',
    accent: 'Trim',
    porch: 'Porch',
    parking: 'Carport',
    garden: 'Plants',
  };
  const pickup = byId('pickup');
  byId('materials').replaceChildren(
    ...Object.entries(fields).map(([key, title]) =>
      chooser(title, Houses.options[key], h[key], (value) => {
        h[key] = value;
        if (key === 'parking') {
          byId('truck').disabled = value === 'None';
          if (value === 'None') byId('truck').checked = h.truck = false;
        }
      }),
    ),
  );
  byId('materials').append(pickup);
  editBays();
  showPhoto();
  render();
}

function showPhoto(step = 0) {
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  const set = photos.get(current());
  byId('reference').hidden = !set;
  if (!set) {
    byId('photo').removeAttribute('src');
    return;
  }
  set.index = (set.index + step + set.files.length) % set.files.length;
  photoUrl = URL.createObjectURL(set.files[set.index]);
  byId('photo').src = photoUrl;
  byId('photoCount').textContent = set.index + 1 + ' / ' + set.files.length;
}
byId('choose').onclick = () => byId('photos').click();
byId('photos').onchange = (e) => {
  const files = Array.from(e.target.files).filter((file) =>
    ['image/png', 'image/jpeg', 'image/webp', 'image/avif'].includes(file.type),
  );
  if (files.length) photos.set(current(), { files, index: 0 });
  e.target.value = '';
  showPhoto();
};
byId('clear').onclick = () => {
  photos.delete(current());
  showPhoto();
};
byId('previousPhoto').onclick = () => showPhoto(-1);
byId('nextPhoto').onclick = () => showPhoto(1);

byId('more').onclick = () => {
  current().bays.push('Window');
  editBays();
  dirty = true;
  render();
};
byId('less').onclick = () => {
  const bays = current().bays;
  bays.splice(bays.at(-1) === 'Door' ? -2 : -1, 1);
  editBays();
  dirty = true;
  render();
};
byId('repair').onchange = (e) => {
  current().repair = e.target.checked;
  dirty = true;
  render();
};
byId('truck').onchange = (e) => {
  current().truck = e.target.checked;
  dirty = true;
  render();
};
byId('setback').oninput = (e) => {
  current().setback = Number(e.target.value);
  dirty = true;
  render();
};
byId('copy').onclick = () => {
  const ids = new Set(collection.map((h) => h.id));
  let n = 1;
  while (ids.has('h' + String(n).padStart(3, '0'))) n++;
  const h = structuredClone(current());
  h.id = 'h' + String(n).padStart(3, '0');
  delete h.refs;
  collection.splice(index + 1, 0, h);
  dirty = true;
  select(index + 1);
};
byId('remove').onclick = () => {
  if (!confirm('Remove ' + current().id + ' from this collection?')) return;
  photos.delete(current());
  collection.splice(index, 1);
  dirty = true;
  select(Math.min(index, collection.length - 1));
};
for (const button of document.querySelectorAll('[data-view]'))
  button.onclick = () => {
    mode = button.dataset.view;
    render();
  };
byId('visitor').onchange = render;
byId('back').onclick = () => select(first() - 3);
byId('next').onclick = () => select(first() + 3);

function download(name, href) {
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  link.click();
}
byId('save').onclick = () => {
  const json = JSON.stringify({ version: 1, houses: collection }, null, 2);
  download('houses.json', 'data:application/json;charset=utf-8,' + encodeURIComponent(json));
  dirty = false;
};
byId('svg').onclick = () => download(current().id + '.svg', uri(Houses.house(current())));
byId('png').onclick = async () => {
  const h = current();
  download(h.id + '.png', await Houses.png(Houses.house(h)));
};
byId('open').onclick = () => byId('recipes').click();
byId('recipes').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const error = byId('error');
  try {
    const next = Houses.validate(JSON.parse(await file.text()));
    if ((dirty || photos.size) && !confirm('Replace this collection and clear the reference views?')) return;
    collection = next;
    photos.clear();
    dirty = false;
    error.hidden = true;
    select(0);
  } catch (issue) {
    error.textContent = issue instanceof SyntaxError ? 'Cannot read this recipe file.' : issue.message;
    error.hidden = false;
  }
};
window.addEventListener('beforeunload', (event) => {
  if (dirty) {
    event.preventDefault();
    event.returnValue = true;
  }
});
select(0);
