'use strict';
const byId = (id) => document.getElementById(id);
const photos = new Map();
let collection = structuredClone(Houses.examples);
let index = 0,
  mode = 'house',
  time = 'day',
  dirty = false,
  photoUrl;
const current = () => collection[index];
const first = () => Math.floor(index / 3) * 3;
const neighbors = () => collection.slice(first(), first() + 3);
const uri = (art) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art.svg);

for (const value of Houses.times) {
  const button = document.createElement('button');
  button.dataset.time = value;
  button.textContent = value[0].toUpperCase() + value.slice(1);
  button.onclick = () => {
    time = value;
    render();
  };
  byId('times').append(button);
}

function render() {
  const h = current();
  const sprite = Houses.house(h, time);
  const layer = byId('layer');
  const selected = mode === 'sprite' ? layer.value : '';
  layer.replaceChildren(new Option('Whole house', ''), ...sprite.layers.map(name =>
    new Option(name.replace('-', ' '), name, false, name === selected)));
  const layout = mode === 'layout';
  const street = mode === 'street' || layout;
  const list = layout ? neighbors().map(Houses.structure) : neighbors();
  const scene = mode === 'sprite'
    ? (layer.value ? Houses.house(h, time, layer.value) : sprite)
    : Houses.street(street ? list : [h], byId('visitor').checked, time);
  byId('visitor').disabled = mode === 'sprite';
  byId('layoutHelp').hidden = !layout;
  const key = Houses.layoutKey(h);
  const twins = collection.filter(item => h !== item && Houses.layoutKey(item) === key);
  byId('matches').hidden = twins.length === 0;
  byId('matches').textContent = twins.length
    ? 'Same or mirrored layout as ' + twins.map(t => t.id).join(', ') +
      '. Check the original views for differences in span, openings or parking.'
    : '';
  byId('stage').className = street ? 'street' : mode;
  byId('stage').dataset.time = time;
  byId('scene').src = uri(scene);
  byId('scene').alt = (street ? 'Comparison street' : 'House ' + h.id + ' ' + layer.value) + ' · ' + time;
  byId('size').textContent = sprite.width + ' × ' + sprite.height + ' px sprite';
  for (const button of document.querySelectorAll('[data-view]'))
    button.setAttribute('aria-pressed', mode === button.dataset.view);
  for (const button of byId('times').children)
    button.setAttribute('aria-pressed', time === button.dataset.time);
  byId('count').textContent = index + 1 + ' / ' + collection.length;
  byId('back').disabled = first() === 0;
  byId('next').disabled = first() + 3 >= collection.length;
  byId('cards').replaceChildren(
    ...neighbors().map((item, i) => {
      const button = document.createElement('button');
      button.setAttribute('aria-pressed', h === item);
      const img = new Image();
      img.alt = '';
      img.src = uri(item === h ? sprite : Houses.house(item, time));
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
  const h = current(), bays = h.bays;
  const widths = Houses.bayWidths(h);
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
      const field = document.createElement('div');
      const width = chooser('Width ' + (i + 1), Houses.spans, widths[i], value => {
        widths[i] = Number(value);
        if (widths.every(w => w === Houses.spans[0])) delete h.widths;
        else h.widths = widths;
      });
      field.append(label, width);
      return field;
    }),
  );
}

function select(next) {
  index = next;
  const h = current();
  byId('layer').value = '';
  byId('id').textContent = h.id;
  byId('remove').disabled = collection.length === 1;
  byId('repair').checked = h.repair;
  byId('truck').checked = h.truck;
  byId('truck').disabled = h.parking === 'None';
  byId('lowerCover').checked = !!h.lowerCover;
  byId('lowerCover').disabled = h.parking === 'None';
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
  const cover = byId('cover');
  byId('materials').replaceChildren(
    ...Object.entries(fields).map(([key, title]) =>
      chooser(title, Houses.options[key], h[key], (value) => {
        h[key] = value;
        if (key === 'parking') {
          byId('truck').disabled = value === 'None';
          byId('lowerCover').disabled = value === 'None';
          if (value === 'None') {
            byId('truck').checked = h.truck = false;
            byId('lowerCover').checked = false;
            delete h.lowerCover;
          }
        }
      }),
    ),
  );
  byId('materials').append(pickup, cover);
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
  current().widths?.push(Houses.spans[0]);
  editBays();
  dirty = true;
  render();
};
byId('less').onclick = () => {
  const bays = current().bays;
  const remove = bays.at(-1) === 'Door' ? -2 : -1;
  bays.splice(remove, 1);
  current().widths?.splice(remove, 1);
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
byId('lowerCover').onchange = (e) => {
  if (e.target.checked) current().lowerCover = true;
  else delete current().lowerCover;
  dirty = true;
  render();
};
byId('layer').onchange = () => {
  mode = 'sprite';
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
async function exportSprite(format) {
  const layer = byId('layer').value;
  const name = current().id + (layer ? '-' + layer : '') + (time === 'day' ? '' : '-' + time);
  const sprite = Houses.house(current(), time, layer);
  download(name + '.' + format, format === 'svg' ? uri(sprite) : await Houses.png(sprite));
}
byId('svg').onclick = () => exportSprite('svg');
byId('png').onclick = () => exportSprite('png');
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
