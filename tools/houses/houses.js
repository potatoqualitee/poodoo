// Classic script so that the editor also works directly from disk, offline.
const Houses = (() => {
  'use strict';
  const examples = [
    {
      id: 'h001',
      seed: 35,
      roof: 'Gable left',
      surface: 'Slate',
      walls: 'Mint',
      accent: 'Coral',
      bays: ['Awning', 'Awning', 'Door'],
      porch: 'None',
      parking: 'None',
      truck: false,
      garden: 'Hedge',
      repair: false,
      setback: 9,
    },
    {
      id: 'h002',
      seed: 16,
      roof: 'Hip',
      surface: 'Walnut',
      walls: 'Brick',
      accent: 'Cypress',
      bays: ['Pair', 'Door', 'Shutters', 'Shutters', 'Pair'],
      porch: 'None',
      parking: 'Left',
      truck: true,
      garden: 'Pots',
      repair: true,
      setback: 34,
    },
    {
      id: 'h003',
      seed: 48,
      roof: 'Side gable',
      surface: 'Tin',
      walls: 'Butter',
      accent: 'Marine',
      bays: ['Shutters', 'Window', 'Door', 'Window'],
      porch: 'Right',
      parking: 'None',
      truck: false,
      garden: 'Pots',
      repair: false,
      setback: 2,
    },
  ];

  const ink = '#22283f',
    seam = '#464459',
    cream = '#fff0d3',
    trim = '#dac5b6';
  // Each material goes from its shaded return to a small sunlit edge.
  const walls = {
    Mint: ['#58777a', '#77a198', '#aed2af', '#d0e7be'],
    Ivory: ['#9a8181', '#c4aca2', '#f4e3ce', '#fff2dd'],
    Butter: ['#ac7460', '#d3a266', '#f8ce79', '#ffe49a'],
    Brick: ['#926057', '#b38261', '#dfb784', '#f3ce99'],
    Sky: ['#586580', '#7c94a7', '#a1bfcf', '#c6dfdd'],
    Peach: ['#9f625b', '#c68069', '#eeaa7e', '#ffd198'],
  };
  const roofs = {
    Slate: ['#39374e', '#47475e', '#5b627d', '#707996', '#8994ad'],
    Walnut: ['#4c3542', '#674443', '#8b5749', '#a86b50', '#c6805a'],
    Tin: ['#454359', '#6b6b82', '#9394a6', '#b4b4be', '#d5d1ce'],
    Gulf: ['#24324b', '#33466a', '#426187', '#5484a1', '#83a9bf'],
  };
  const accents = {
    Coral: ['#763547', '#ad3c43', '#df5945', '#ff9562'],
    Cypress: ['#184348', '#24624d', '#518639', '#93b23b'],
    Marine: ['#203753', '#2a556d', '#337e89', '#75b8b2'],
    Ochre: ['#864938', '#bc6c32', '#eb9d37', '#ffd460'],
  };
  const options = {
    roof: ['Gable left', 'Gable right', 'Hip', 'Side gable'],
    surface: Object.keys(roofs),
    walls: Object.keys(walls),
    accent: Object.keys(accents),
    porch: ['None', 'Left', 'Right', 'Full'],
    parking: ['None', 'Left', 'Right'],
    garden: ['None', 'Hedge', 'Pots'],
    bay: ['Door', 'Window', 'Pair', 'Awning', 'Shutters', 'Wall'],
  };
  const spans = [36, 40, 44, 48, 52, 56, 60];
  const bayWidths = (h) => h.widths ?? h.bays.map(() => spans[0]);

  function validate(batch) {
    if (batch?.version !== 1 || !Array.isArray(batch.houses) || !batch.houses.length)
      throw Error('Choose a version 1 house collection.');
    const ids = new Set();
    for (const [i, h] of batch.houses.entries()) {
      const bad = (field) => {
        throw Error('House ' + (i + 1) + ' has an invalid ' + field + '.');
      };
      if (typeof h?.id !== 'string' || !/^h[0-9]{3,8}$/.test(h.id) || ids.has(h.id)) bad('or duplicate ID');
      ids.add(h.id);
      if (Object.keys(h).some((k) => !Object.hasOwn(examples[0], k) && !['refs','widths','lowerCover'].includes(k)))
        bad('field');
      if (
        h.refs !== undefined &&
        (!Array.isArray(h.refs) ||
          !h.refs.every((ref) => typeof ref === 'string' && /^p[0-9]{3,8}$/.test(ref)))
      )
        bad('reference ID');
      for (const [key, values] of Object.entries(options))
        if (key !== 'bay' && !values.includes(h[key])) bad(key);
      if (
        !Array.isArray(h.bays) ||
        h.bays.length < 2 ||
        h.bays.length > 6 ||
        !h.bays.every((b) => options.bay.includes(b)) ||
        h.bays.filter((b) => b === 'Door').length !== 1
      )
        bad('front. Use 2–6 bays with one door');
      if (h.widths !== undefined && (!Array.isArray(h.widths) || h.widths.length !== h.bays.length ||
          !h.widths.every(width => spans.includes(width)))) bad('bay width');
      if (h.lowerCover !== undefined && (typeof h.lowerCover !== 'boolean' || (h.lowerCover && h.parking === 'None')))
        bad('carport roof');
      if (typeof h.repair !== 'boolean') bad('repair');
      if (typeof h.truck !== 'boolean' || (h.truck && h.parking === 'None')) bad('pickup location');
      if (!Number.isInteger(h.seed) || h.seed < 0 || h.seed > 99999) bad('seed');
      if (!Number.isInteger(h.setback) || h.setback < 0 || h.setback > 36) bad('setback');
    }
    return batch.houses;
  }

  const treeLeaves = ['#173e3c', '#275b42', '#448239', '#7fa534', '#b4c638'];
  const plantLeaves = ['#143f3c', '#275e45', '#518334', '#87ae37', '#b6cb45'];
  const grass = ['#69a134', '#acc435', '#528536', '#3c793d', '#235642'];
  const glass = ['#485470', '#647791', '#8fa2b2', '#c9d2cd'];
  // The same light falls on the building, the lot and the visitor. Keep the
  // daylight fills as material samples, with separate ramps for sky and plants.
  const lighting = {
    dawn: {
      sky: ['#252644', '#716f99', '#ffdfb5'],
      pigment: 0.65,
      leaves: ['#172e46', '#204957', '#326962', '#649569', '#b9bb74'],
      grass: ['#56876a', '#9eb675', '#41736a', '#345563', '#233d50'],
      glass: ['#343958', '#636588', '#d09091', '#ffd0a0'],
      ridge: '#ffcb91',
    },
    day: null,
    evening: {
      sky: ['#291b43', '#845379', '#ffbb82'],
      pigment: 0.55,
      leaves: ['#19233c', '#224341', '#446039', '#938137', '#edaa46'],
      grass: ['#586e41', '#cc9c42', '#43593c', '#344348', '#232d3f'],
      glass: ['#302747', '#594679', '#b85672', '#ff9862'],
      ridge: '#ff9959',
    },
    night: {
      sky: ['#101534', '#39477e', '#92aed6'],
      pigment: 0.28,
      leaves: ['#0c1933', '#102943', '#163d52', '#205767', '#377478'],
      grass: ['#214759', '#35717a', '#183a50', '#122e49', '#0d203d'],
      glass: ['#131f40', '#1d3056', '#344c7c', '#5574a0'],
      ridge: '#778ed0',
    },
  };
  const times = Object.keys(lighting);

  function palette(time) {
    const light = lighting[time];
    if (!light) return (fill) => fill;
    const colors = new Map([[ink, light.sky[0]]]);
    function ramp(samples, shades) {
      samples.forEach((fill, i) => colors.set(fill, shades[i]));
    }
    ramp(treeLeaves, light.leaves);
    ramp(plantLeaves, light.leaves);
    ramp(grass, light.grass);
    colors.set('#3c7438', light.grass[3]);
    ramp(glass, light.glass);

    // Interpolate shadow, midtone and highlight by value, then restore some
    // material color. Resolve each distinct paint once, even on a tiled roof.
    const rgb = (hex) => hex.slice(1).match(/../g).map((v) => parseInt(v, 16));
    const sky = light.sky.map(rgb);
    return (fill) => {
      if (!colors.has(fill)) {
        const [r, g, b] = rgb(fill);
        const value = (3 * r + 6 * g + b) / 10;
        const level = Math.max(0, Math.min(2, (value - 40) / 100));
        const i = level < 1 ? 0 : 1;
        const channels = [r, g, b].map((c, j) => {
          const lit = sky[i][j] + (sky[i + 1][j] - sky[i][j]) * (level - i);
          const v = Math.round(lit + (c - value) * light.pigment);
          return Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0');
        });
        colors.set(fill, '#' + channels.join(''));
      }
      return colors.get(fill);
    };
  }
  const palettes = new Map(times.map((time) => [time, palette(time)]));

  // Draw only integral, axis-aligned runs. Slopes keep their steps in an SVG editor at any zoom.
  function drawing(time) {
    const parts = [];
    const ambient = palettes.get(time);
    if (!ambient) throw Error('Unknown time of day.');
    function paint(x, y, w, h, fill, opacity = 1) {
      const alpha = opacity === 1 ? '' : ` fill-opacity="${opacity}"`;
      if (w > 0 && h > 0) parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${alpha}/>`);
    }
    function rect(x, y, w, h, fill) {
      paint(x, y, w, h, ambient(fill));
    }
    function group(name, paint, x = 0, y = 0) {
      parts.push(`<g id="${name}" transform="translate(${x} ${y})">`);
      paint();
      parts.push('</g>');
    }
    function svg(width, height) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${parts.join('')}</svg>`;
    }
    function place(sprite, x, y, prefix) {
      parts.push(
        sprite.svg.replace('<svg ', `<svg x="${x}" y="${y}" `).replaceAll('id="', 'id="' + prefix + '-'),
      );
    }
    return { rect, paint, group, place, svg, time, lamps: time === 'evening' || time === 'night' };
  }

  // Local variation by coordinate avoids re-rolling the whole facade after a small edit.
  function noise(x, y, seed) {
    let n = Math.imul(x + 347, 374761393) + Math.imul(y + seed, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return (n ^ (n >>> 16)) >>> 0;
  }
  const port = 60;
  function geometry(h) {
    const widths = bayWidths(h);
    const edges = [4];
    for (const width of widths) edges.push(edges.at(-1) + width);
    const centers = widths.map((width, i) => edges[i] + width / 2);
    const w = edges.at(-1) + 4;
    const left = h.parking === 'Left' ? -port : 0,
      right = w + (h.parking === 'Right' ? port : 0);
    const door = centers[h.bays.indexOf('Door')];
    const raised = h.porch !== 'None';
    const start = h.porch === 'Right' ? edges.at(-3) : 0;
    const end = h.porch === 'Left' ? edges[2] : w;
    const x = 8 - left,
      y = 62;
    return {
      w,
      centers,
      left,
      right,
      door,
      lampSide: raised && end >= door && end - door < 22 ? -1 : 1,
      raised,
      start,
      end,
      x,
      y,
      width: right - left + 16,
      height: y + (raised ? 75 : 65),
    };
  }

  // Compare the built form even when paint, glazing treatments or lot details differ.
  function structure(h) {
    return { ...h, walls: 'Ivory', surface: 'Slate', accent: 'Marine', garden: 'None',
      seed: 0, truck: false, repair: false, setback: 16,
      bays: h.bays.map(b => ['Shutters', 'Awning'].includes(b) ? 'Window' : b) };
  }
  function layoutKey(h) {
    const basic = structure(h);
    const g = geometry(h);
    const openings = basic.bays.flatMap((type,i) => type === 'Wall' ? [] : [[g.centers[i],type]]);
    const roof = h.roof === 'Gable left' ? 40 : h.roof === 'Gable right' ? g.w - 40 : h.roof;
    const porch = g.raised ? [g.start,g.end] : null;
    const parking = h.parking === 'Left' ? -1 : h.parking === 'Right' ? 1 : 0;
    const signature = (...parts) => JSON.stringify([g.w,!!h.lowerCover,...parts]);
    return [
      signature(roof,porch,parking,openings),
      signature(typeof roof === 'number' ? g.w - roof : roof, porch && [g.w-g.end,g.w-g.start],
        -parking,openings.reverse().map(([x,type]) => [g.w-x,type])),
    ].sort()[0];
  }

  function facade(d, h, g) {
    const { rect: r } = d,
      { w, raised } = g,
      [deep, line, body, light] = walls[h.walls];
    r(0, -5, w, raised ? 65 : 58, ink);
    if (raised) {
      r(2, 48, w - 4, 10, '#34334b');
      for (let x = 3; x < w - 5; x += 18) {
        r(x, 52, 7, 8, ink);
        r(x + 1, 53, 5, 6, '#876a64');
        r(x + 1, 55, 3, 4, '#c59f80');
      }
    }
    r(2, -3, w - 4, 52, body);
    if (h.walls === 'Brick') {
      for (let y = 0; y < 49; y += 4) {
        r(2, y, w - 4, 1, line);
        for (let x = 2 + (y % 8 ? 5 : 0); x < w - 2; x += 10) {
          r(x, y, 1, 4, line);
          if (noise(x, y, h.seed) % 6 === 0) r(x + 1, y + 1, Math.min(w - 3 - x, 8), 2, light);
        }
      }
    } else {
      for (let y = 1; y < 49; y += 6) {
        r(2, y, w - 4, 1, line);
        r(2, y + 1, w - 4, 1, light);
      }
      r(2, 0, 3, 49, light);
      r(w - 5, 0, 3, 49, line);
    }
    r(2, 0, w - 4, 4, deep);
    r(2, 4, w - 4, 2, line);
    r(2, 48, w - 4, 2, deep);
    if (raised) {
      r(g.start, 0, g.end - g.start, 49, ink);
      r(g.start + 2, 1, g.end - g.start - 4, 46, deep);
      for (let y = 16; y < 47; y += 6) r(g.start + 2, y, g.end - g.start - 4, 1, seam);
      r(g.start, 0, g.end - g.start, 16, '#3b3a51');
      r(g.start, 47, g.end - g.start, 7, ink);
      r(g.start + 1, 47, g.end - g.start - 2, 3, '#b68b73');
      r(g.start + 1, 50, g.end - g.start - 2, 1, cream);
      r(g.start + 1, 51, g.end - g.start - 2, 2, '#785951');
    }
  }

  // Keep the same room lit after sundown, with a second one earlier
  // in the evening on wider fronts. Never put a light on a blank wall.
  function litRooms(h, time) {
    const rooms = h.bays.map((type, i) => ({ type, i, rank: noise(i, 0, h.seed) }))
      .filter(({ type }) => type !== 'Wall' && type !== 'Door')
      .sort((a, b) => a.rank - b.rank);
    const count = time === 'evening' && rooms.length >= 3 ? 2 : 1;
    return rooms.slice(0, count).map(({ i }) => i);
  }

  function windowBay(d, h, type, i, lit) {
    const { rect: r, paint, group } = d,
      a = accents[h.accent];
    const wide = type === 'Pair',
      width = wide ? 30 : 20,
      x = -width / 2;
    r(x + 2, 11, width, 27, walls[h.walls][0]);
    r(x, 8, width, 28, ink);
    r(x + 2, 10, width - 4, 24, trim);
    r(x + 3, 11, width - 6, 21, '#30354f');
    if (lit) {
      group('light-' + (i + 1), () => {
        paint(x + 4, 12, width - 8, 19, '#db6940');
        paint(x + 5, 14, width - 10, 16, '#ffab46');
        paint(x + 7, 14, width - 14, 14, '#ffcd60');
        paint(x + 7, 15, width - 14, 5, '#ffefa9');
      });
    } else {
      r(x + 4, 12, width - 8, 19, glass[0]);
      r(x + 4, 14, width - 8, 6, glass[1]);
      r(x + 4, 18, width - 8, 2, glass[2]);
      r(x + 4, 20, width - 8, 1, glass[3]);
    }
    r(x + 3, 21, width - 6, 2, ink);
    r(x + 3, 22, width - 6, 1, trim);
    if (wide) {
      r(-2, 10, 4, 24, ink);
      r(-1, 10, 2, 24, trim);
    } else if (!lit) {
      for (const y of [26, 28, 30]) r(x + 4, y, width - 8, 1, '#878597');
    }
    r(x + 1, 33, width - 2, 2, cream);
    if (lit) {
      paint(x + 3, 33, width - 6, 1, '#f8ae69');
      paint(x + 1, 10, width - 2, 24, '#ff962e', 0.18);
      paint(x - 2, 35, width + 4, 4, '#ff8744', 0.18);
      paint(x + 1, 39, width - 2, 2, '#ff8744', 0.09);
    }
    if (type === 'Shutters') {
      for (const u of [x - 6, -x]) {
        r(u, 8, 6, 27, ink);
        r(u + 1, 9, 4, 25, a[1]);
        r(u + 1, 9, 1, 24, a[2]);
        for (let y = 11; y < 34; y += 3) r(u + 2, y, 3, 1, a[0]);
      }
    }
    if (type === 'Awning')
      group('shade-' + (i + 1), () => {
        r(-14, 14, 30, 7, ink);
        r(-15, 13, 30, 5, a[0]);
        for (let y = 0; y < 11; y++) {
          const half = 12 + Math.floor(y / 3);
          r(-half - 2, 5 + y, half * 2 + 4, 1, ink);
          if (y < 2) continue;
          r(-half, 5 + y, half * 2, 1, a[2]);
          for (let j = -2; j <= 2; j++) {
            const u = Math.floor((j * half) / 2.5);
            r(u - 2, 5 + y, 2, 1, a[1]);
            r(u, 5 + y, 1, 1, a[3]);
          }
        }
        for (let u = -15; u < 15; u += 6) {
          r(u, 16, 6, 2, a[1]);
          r(u + 1, 18, 4, 1, a[0]);
        }
      });
  }

  function entrance({ rect: r, paint, group, lamps }, h, { raised, lampSide }) {
    const a = accents[h.accent];
    r(-11, 6, 22, 43, ink);
    r(-9, 8, 18, 39, cream);
    r(-7, 9, 14, 38, ink);
    r(-6, 10, 12, 35, a[0]);
    r(-6, 11, 11, 33, a[1]);
    r(-6, 11, 1, 33, a[2]);
    r(-5, 12, 10, 17, ink);
    r(-4, 13, 8, 15, '#414660');
    r(-4, 20, 8, 6, '#59657e');
    r(-4, 25, 8, 2, '#8092a4');
    r(-5, 30, 10, 1, a[3]);
    r(-4, 33, 8, 9, a[0]);
    r(-3, 34, 7, 7, a[1]);
    r(4, 29, 3, 3, ink);
    r(4, 29, 2, 2, '#ffc554');
    if (lamps) {
      group('entry-light', () => {
        // Move the lamp and its reflections together if a post blocks the latch side.
        const lamp = (x, y, w, h, color, opacity) =>
          paint(lampSide === 1 ? x : -x - w, y, w, h, color, opacity);
        lamp(4, 11, 7, 19, '#ff7842', 0.18);
        lamp(7, 13, 4, 13, '#ff7842', 0.28);
        // A single translucent pass per wall pixel keeps a separate entry PNG
        // identical to the assembled export after 8-bit alpha rounding.
        lamp(11, 11, 7, 2, '#ff7842', 0.18);
        lamp(11, 13, 7, 3, '#ff7842', 0.41);
        lamp(11, 16, 7, 7, '#ff8b35', 0.67);
        lamp(11, 23, 7, 3, '#ff7842', 0.41);
        lamp(11, 26, 7, 4, '#ff7842', 0.18);
        r(lampSide === 1 ? 12 : -17, 14, 5, 2, ink);
        r(lampSide === 1 ? 13 : -16, 22, 3, 1, ink);
        lamp(13, 16, 3, 6, '#ffad45');
        lamp(13, 17, 3, 4, '#ffefa9');
        lamp(7, 14, 2, 20, '#e99a5c');
        lamp(7, 16, 2, 8, '#ffd785');
        lamp(3, 14, 1, 12, '#dc8457');
        paint(4, 29, 2, 2, '#ffcd60');
      });
    }
    const n = raised ? 4 : 3;
    r(-14, 47, 28, 5 * n + 2, ink);
    for (let i = 0; i < n; i++) {
      const y = 48 + 5 * i;
      r(-12, y, 24, 2, i === 0 ? cream : '#e6c6a5');
      r(-12, y + 2, 24, 2, '#9b7f75');
      r(7, y + 2, 5, 2, '#7f6666');
      if (lamps) paint(lampSide === 1 ? -3 - i : -12 + i, y, 15, 2, ['#ffcc7e', '#e69c65', '#c17c63', '#a16b65'][i]);
    }
  }

  function carport({ rect: r }, h, { w }) {
    const x = h.parking === 'Left' ? -port : w;
    r(x, -4, port, 58, ink);
    r(x + 2, 1, port - 4, 52, '#36364b');
    r(x + 3, 10, port - 6, 29, '#47475b');
    r(x + 2, 41, port - 4, 13, '#6e6977');
    for (const post of [x, x + port - 6]) {
      r(post, 0, 6, 56, ink);
      r(post + 1, 0, 4, 54, '#9f8c82');
      r(post + 1, 4, 2, 50, trim);
      r(post + 1, 1, 4, 4, seam);
    }
    if (h.lowerCover) {
      for (let i = 0; i < 20; i++) {
        const overhang = Math.floor(i / 5);
        r(x - overhang, -16 + i, port + 2 * overhang, 1, ink);
        if (i < 2) continue;
        r(x + 2 - overhang, -16 + i, port - 4 + 2 * overhang, 1, '#b4b4be');
        for (let u = 6; u < port; u += 8) {
          const rib = x + u + (u < port / 2 ? -overhang : overhang);
          r(rib, i - 16, 1, 1, '#6b6b82');
          r(rib + 1, i - 16, 1, 1, '#d5d1ce');
        }
      }
      r(x - 4, 3, port + 8, 6, ink);
      r(x - 2, 4, port + 4, 3, trim);
      r(x - 2, 4, port + 4, 1, cream);
    }
  }

  function pickup(r, u) {
    r(u + 1, 49, 39, 4, '#37354a');
    for (const dx of [3, 30]) {
      r(u + dx, 41, 7, 11, ink);
      r(u + dx + 1, 47, 5, 3, '#393851');
    }
    r(u + 6, 18, 28, 15, ink);
    r(u + 4, 21, 32, 14, ink);
    r(u + 7, 20, 26, 4, '#e38566');
    r(u + 6, 22, 28, 12, '#b44846');
    r(u + 8, 23, 24, 9, ink);
    r(u + 9, 24, 22, 7, '#414762');
    r(u + 9, 24, 22, 2, '#79849a');
    r(u, 30, 40, 17, ink);
    r(u + 2, 31, 36, 13, '#a13e43');
    r(u + 2, 32, 36, 2, '#fa9163');
    r(u + 7, 34, 26, 7, '#cf5649');
    r(u + 17, 35, 6, 2, '#613440');
    for (const dx of [2, 35]) {
      r(u + dx, 35, 3, 6, '#832f44');
      r(u + dx, 39, 3, 2, cream);
    }
    r(u + 2, 43, 36, 3, '#9d98a2');
    r(u + 2, 43, 36, 1, trim);
    r(u + 15, 42, 10, 4, seam);
    r(u + 16, 43, 8, 3, cream);
  }
  function roof(d, h, g) {
    const { rect: r, group } = d,
      c = roofs[h.surface],
      hip = h.roof === 'Hip';
    const l = (h.lowerCover ? 0 : g.left) - 5,
      end = (h.lowerCover ? g.w : g.right) + 5,
      w = end - l;
    const rise = hip ? 36 : 44;
    for (let i = 0; i < rise; i++) {
      const y = i - rise - 4;
      const cut = hip ? Math.max(0, 40 - i * 2) : 0;
      const x = l + cut,
        len = w - 2 * cut;
      r(x - 1, y, len + 2, 1, ink);
      if (i < 2) continue;
      const course = Math.floor(i / 6),
        lap = i % 6;
      r(x + 1, y, len - 2, 1, c[lap === 0 ? 1 : 3]);
      if (h.surface === 'Tin') {
        r(x + 1, y, len - 2, 1, c[3]);
        for (let u = l + 3; u < end; u += 7) {
          const t = u + Math.floor((i * (u - l - w / 2)) / (w * 4));
          if (t > x && t < end - cut - 2) {
            r(t, y, 1, 1, c[1]);
            r(t + 1, y, 1, 1, c[4]);
          }
        }
      } else {
        for (let u = l + (course % 2 ? 6 : 0); u < end; u += 12) {
          if (u <= x || u >= end - cut - 1) continue;
          const tile = Math.min(11, end - cut - u - 2);
          r(u, y, 1, 1, c[1]);
          if (lap === 1 || (lap && noise(u, course, h.seed) % 7 === 0)) r(u + 1, y, tile, 1, c[2]);
        }
      }
      if (hip) {
        const a = l + 45 - Math.floor(i * 1.25),
          b = end - (a - l);
        r(x + 1, y, a - x, 1, c[lap ? 2 : 1]);
        r(b, y, end - cut - b - 1, 1, c[lap ? 1 : 0]);
        for (const z of [a, b - 3]) {
          r(z, y, 3, 1, c[0]);
          r(z, y, 1, 1, c[4]);
        }
      }
    }
    const ridge = hip ? 40 : 0;
    r(l + ridge + 1, -rise - 2, w - ridge * 2 - 2, 2, c[4]);
    r(l + ridge + 1, -rise, w - ridge * 2 - 2, 1, c[1]);
    const light = lighting[d.time];
    if (light) {
      d.paint(l + ridge + 1, -rise - 2, w - ridge * 2 - 2, 1, light.ridge);
      if (d.time !== 'night') {
        for (let i = 2; i < rise - 1; i++) {
          const inset = hip ? Math.max(0, 40 - i * 2) : 0;
          const x = d.time === 'dawn' ? l + inset + 1 : end - inset - 3;
          d.paint(x, i - rise - 4, 2, 1, light.ridge);
        }
      }
    }
    if (h.repair)
      group('repair', () => {
        const u = hip ? end - 53 : h.roof === 'Gable right' ? l + 10 : end - 31;
        for (let j = 0; j < 14; j++) {
          const dx = u + Math.floor(j / 3),
            y = -26 + j;
          r(dx, y, 15, 1, j % 5 === 0 ? '#736b7a' : '#b29d93');
          for (const m of [2, 9]) r(dx + m, y, 1, 1, '#897d86');
        }
      });
    r(l - 1, -5, w + 2, 7, ink);
    r(l + 1, -4, w - 2, 3, trim);
    r(l + 1, -4, w - 2, 2, cream);
    if (!h.roof.startsWith('Gable')) return;
    const cx = h.roof === 'Gable left' ? 40 : g.w - 40;
    group(
      'cross-gable',
      () => {
        const [dark, line, body, light] = walls[h.walls];
        // The short ridge comes forward over the eave. Both roof planes recede by 22px.
        for (let j = -44; j <= 44; j++) {
          const t = Math.floor((Math.abs(j) * 2) / 3);
          r(j, t - 56, 1, 30, ink);
          r(j, t - 54, 1, 25, j < 0 ? c[3] : c[2]);
          for (let k = 0; k < 4; k++) r(j, t - 52 + 6 * k, 1, 1, j < 0 ? c[2] : c[1]);
          if (j % 7 === 0) r(j, t - 54, 1, 24, c[1]);
          r(j, t - 34, 1, 9, ink);
          r(j, t - 31, 1, 4, j <= 0 ? cream : trim);
          if ((d.time === 'dawn' && j < 0) || (d.time === 'evening' && j > 0))
            d.paint(j, t - 31, 1, 2, light.ridge);
          if (t < 27) {
            r(j, t - 25, 1, 27 - t, body);
            for (let y = -22; y < 2; y += 5) if (y > t - 24) r(j, y, 1, 1, line);
            r(j, t - 25, 1, 2, j < 0 ? line : dark);
          }
        }
        r(-3, -57, 7, 24, ink);
        r(-1, -55, 3, 21, c[2]);
        r(-1, -55, 1, 21, c[4]);
        r(-6, -16, 12, 12, ink);
        r(-5, -15, 10, 10, light);
        r(-4, -14, 8, 8, seam);
        for (const y of [-13, -11, -9, -7]) r(-3, y, 6, 1, trim);
      },
      cx,
      0,
    );
  }

  function porch(d, h, g) {
    const { rect: r } = d,
      { start, end, door } = g,
      w = end - start;
    for (const x of [start, end - 5]) {
      r(x, 5, 5, 47, ink);
      r(x + 1, 10, 3, 40, trim);
      r(x + 1, 11, 2, 38, cream);
      r(x - 1, 45, 7, 7, ink);
      r(x, 46, 5, 5, '#b5927a');
    }
    for (const [a, b] of [
      [start + 5, Math.min(end - 5, door - 15)],
      [Math.max(start + 5, door + 15), end - 5],
    ]) {
      if (b - a < 6) continue;
      for (let x = a + 2; x < b - 1; x += 5) {
        r(x, 37, 2, 11, '#443e52');
        r(x, 38, 1, 9, trim);
      }
      r(a, 35, b - a, 4, ink);
      r(a, 36, b - a, 2, cream);
      r(a, 46, b - a, 2, trim);
    }
    r(start - 3, -4, w + 6, 15, ink);
    for (let i = 0; i < 11; i++) {
      const side = Math.floor(i / 5);
      r(start - side, -3 + i, w + 2 * side, 1, '#9b9baa');
      for (let j = 3; j < w; j += 6) {
        const dx = start + j + (j < w / 2 ? -side : side);
        r(dx, -3 + i, 1, 1, '#66657c');
        r(dx + 1, -3 + i, 1, 1, '#c4c0bf');
      }
    }
    r(start - 2, 7, w + 4, 2, cream);
  }

  function plant(d, x, y, pot, seed) {
    const { rect: r } = d;
    if (pot) {
      r(x - 6, y - 9, 12, 9, ink);
      r(x - 5, y - 8, 10, 6, '#a74e3f');
      r(x - 4, y - 8, 5, 6, '#e87c49');
      r(x - 7, y - 10, 14, 4, ink);
      r(x - 6, y - 9, 12, 2, '#f3a955');
      y -= 9;
    }
    const hue = plantLeaves;
    const lift = seed % 3;
    r(x - 7, y - 12 - lift, 14, 12 + lift, hue[0]);
    r(x - 9, y - 9 - lift, 18, 7 + lift, hue[0]);
    r(x - 5, y - 14 - lift, 9, 5, hue[0]);
    r(x - 7, y - 9 - lift, 14, 7 + lift, hue[1]);
    r(x - 6, y - 11 - lift, 12, 7, hue[2]);
    for (const [a, b] of [
      [-6, -8],
      [-3, -11],
      [1, -10],
      [3, -7],
      [-2, -6],
    ]) {
      const offset = noise(a, b, seed) % 3;
      r(x + a, y + b - lift + offset, 4, 3, hue[3]);
      r(x + a + 1, y + b - lift + offset - 1, 2, 2, hue[4]);
    }
    if (pot) {
      for (const [a, b] of [
        [-5, -10],
        [-1, -13],
        [3, -9],
      ]) {
        r(x + a, y + b, 3, 3, '#e54844');
        r(x + a + 1, y + b, 2, 1, '#ffb25d');
      }
    }
  }

  function house(h, time = 'day', layer = '') {
    const d = drawing(time),
      g = geometry(h),
      lit = d.lamps ? litRooms(h, time) : [],
      layers = [];
    function group(name, draw, x, y) {
      layers.push(name);
      if (!layer || layer === name) d.group(name, draw, x, y);
    }
    d.group(
      'house',
      () => {
        if (h.parking !== 'None') group('carport', () => carport(d, h, g));
        if (h.truck) group('pickup', () => pickup(d.rect, (h.parking === 'Left' ? -port : g.w) + 10));
        group('facade', () => facade(d, h, g));
        h.bays.forEach((type, i) => {
          if (type === 'Wall' || type === 'Door') return;
          const x = g.centers[i];
          group('window-' + (i + 1), () => windowBay(d, h, type, i, lit.includes(i)), x, 0);
        });
        group('entry', () => entrance(d, h, g), g.door, 0);
        group('roof', () => roof(d, h, g));
        if (g.raised) group('porch', () => porch(d, h, g));
        if (h.garden !== 'None')
          group('plants', () => {
            if (h.garden === 'Hedge') {
              for (let x = 10; x < g.w - 6; x += 16)
                if (Math.abs(x - g.door) >= 24) plant(d, x, 57, false, x + h.seed);
            } else {
              const dir = g.door < g.w / 2 ? 1 : -1;
              plant(d, g.door + dir * 25, g.raised ? 64 : 57, true, h.seed);
              if (h.bays.length >= 5) plant(d, g.door - dir * 25, 57, true, h.seed + 1);
            }
          });
      },
      g.x,
      g.y,
    );
    if (layer && !layers.includes(layer)) throw Error('Unknown house layer.');
    return { svg: d.svg(g.width, g.height), layers, ...g };
  }
  function tree(d, x, y, seed) {
    const { rect: r } = d;
    r(x - 17, y - 4, 38, 5, '#3c7438');
    r(x - 13, y - 1, 39, 4, '#3c7438');
    r(x - 9, y - 56, 20, 56, ink);
    r(x - 6, y - 49, 13, 47, '#573e41');
    r(x - 6, y - 47, 8, 44, '#895341');
    for (let i = 0; i < 5; i++) {
      r(x - 10 - i, y - 5 + i, 22 + 2 * i, 2, ink);
      r(x - 7 - i, y - 7 + i, 14 + 2 * i, 2, '#573e41');
      r(x - 7 - i, y - 7 + i, 8, 2, '#895341');
    }
    for (let i = 0; i < 30; i++) {
      const t = y - 16 - i;
      r(x - i - 8, t, 10, 1, ink);
      r(x - i - 8, t - 4, 9, 1, '#865039');
      r(x + i - 2, t, 11, 1, ink);
      r(x + i - 2, t - 4, 10, 1, '#664243');
    }
    const leaves = treeLeaves;
    // Short, uneven clusters at the edge of larger patches of shade.
    function clump(cx, cy, s, color) {
      r(cx - 2 * s, cy - s, s * 4, s * 2, color);
      r(cx - s, cy - 2 * s, s * 2, s * 4, color);
      r(cx - s - 2, cy - s - 2, s * 2 + 4, s * 2 + 4, color);
    }
    const lobes = [
      [-67, -51],
      [-49, -47],
      [-23, -42],
      [0, -50],
      [28, -43],
      [49, -54],
      [68, -61],
      [-56, -70],
      [-34, -68],
      [0, -70],
      [26, -71],
      [52, -77],
    ];
    for (let i = 0; i < 3; i++) {
      for (const [a, b] of lobes) {
        const u = x + a,
          v = y + b + (noise(a, b, seed) % 10) - 5 * i;
        clump(u, v, 10 - i, leaves[i]);
        for (let j = 0; j < 10; j++) {
          const n = noise(a + j, b, seed);
          clump(u + (n % 32) - 16, v + ((n >> 8) & 31) - 14, 5 - i, leaves[i]);
        }
        if (i === 2)
          for (let j = 0; j < 9; j++) {
            const n = noise(j, b, seed);
            clump(u + (n % 29) - 17, v + ((n >> 7) & 15) - 9, 4, leaves[3]);
            if (n % 4 === 1) {
              const dx = u + (n % 29) - 19,
                dy = v + ((n >> 7) & 15) - 11;
              r(dx - 2, dy, 7, 4, leaves[4]);
              r(dx, dy - 2, 4, 6, leaves[4]);
            }
          }
      }
    }
  }

  // A 24 by 32 front-facing scale figure, preview only. Feet at (12,32).
  function visitor({ rect: r, lamps, paint }) {
    r(4, 29, 18, 3, '#395844');
    for (const x of [6, 13]) {
      r(x, 21, 5, 11, ink);
      r(x + 1, 24, 3, 5, '#4e6182');
      r(x, 29, 5, 1, '#95524a');
    }
    r(4, 16, 16, 8, ink);
    r(6, 14, 12, 11, ink);
    r(5, 17, 14, 4, '#e7553d');
    r(7, 15, 10, 8, '#f77c42');
    r(7, 16, 2, 6, '#ffb647');
    r(5, 21, 2, 2, '#eeaa71');
    r(17, 21, 2, 2, '#eeaa71');
    r(4, 5, 16, 9, ink);
    r(6, 4, 12, 12, ink);
    r(6, 8, 12, 5, '#c57550');
    r(7, 7, 10, 7, '#f2ac6e');
    r(8, 9, 2, 3, ink);
    r(14, 9, 2, 3, ink);
    r(4, 2, 16, 6, ink);
    r(7, 0, 10, 2, ink);
    r(6, 3, 12, 4, '#993e39');
    r(7, 2, 9, 3, '#ec5339');
    r(3, 5, 16, 3, ink);
    r(4, 5, 13, 2, '#ff9651');
    if (lamps) {
      // The visitor stands directly under the wall lamp.
      paint(7, 2, 9, 3, '#c84d48');
      paint(4, 5, 13, 2, '#ec8351');
      paint(14, 2, 3, 1, '#ffc274');
      paint(7, 8, 10, 6, '#ffae6e', 0.62);
      for (const x of [8, 14]) r(x, 9, 2, 3, ink);
      paint(7, 16, 10, 7, '#eb6041', 0.58);
      paint(15, 16, 2, 5, '#ffa356');
    }
  }

  function street(list, scaleFigure = false, time = 'day') {
    const d = drawing(time),
      { rect: r } = d,
      houses = list.map((h) => house(h, time));
    const lots = houses.map((g) => (list.length === 1 ? Math.max(336, g.width + 36) : g.width + 36));
    const width = lots.reduce((a, b) => a + b),
      height = 236,
      curb = 209;
    r(0, 0, width, height, grass[0]);
    for (let x = 6; x < width; x += 27) {
      const y = 9 + (noise(x, 0, 22) % 190);
      for (const [a, b] of [
        [-4, -2],
        [0, -4],
        [4, -2],
      ]) {
        r(x + a, y + b, 2, 3, grass[1]);
        r(x + a - Math.sign(a), y + b + 3, 2, 1, grass[2]);
      }
    }
    let base = 0;
    for (const [i, h] of list.entries()) {
      const g = houses[i],
        lot = lots[i],
        ox = base + Math.floor((lot - g.width) / 2),
        oy = 118 - h.setback - g.y;
      const x = ox + g.x,
        y = oy + g.y,
        door = x + g.door,
        corner = x + g.left;
      const drive = x + (h.parking === 'Left' ? -port / 2 : g.w + port / 2);
      if (i === 0) tree(d, base + Math.floor((lot - g.width) / 2) + 9, 82, h.seed);
      if (i === list.length - 1) tree(d, base + lot - Math.floor((lot - g.width) / 2) - 18, 90, h.seed + 8);
      if (i === 1) tree(d, base + 8, 77, h.seed);
      if (time === 'dawn' || time === 'evening') {
        const direction = time === 'dawn' ? 1 : -1;
        for (let j = 0; j < 7; j++)
          r(corner + direction * j * 3, y + 34 + j * 6, g.right - g.left, 6, grass[3]);
      }
      r(corner - 3, y + 1, g.right - g.left + 13, 59, grass[3]);
      r(corner + 1, y + 11, g.right - g.left + 5, g.raised ? 55 : 48, grass[4]);
      function concrete(u, v, w, len) {
        r(u - 1, v, w + 2, len, '#777073');
        r(u, v, w, len, '#bba9a4');
        r(u, v, 2, len, '#d7c1af');
        for (let j = v + 24; j < curb; j += 28) r(u, j, w, 1, '#8e7f81');
      }
      if (h.parking === 'None') concrete(door - 12, y + 56, 24, curb - y - 56);
      else {
        const walk = y + (g.raised ? 77 : 71);
        r(Math.min(drive, door) - 10, walk - 8, Math.abs(door - drive) + 20, 18, '#807479');
        r(Math.min(drive, door) - 10, walk - 7, Math.abs(door - drive) + 20, 16, '#bba9a4');
        r(door - 10, y + 54, 20, walk - y - 50, '#bba9a4');
        concrete(drive - 23, y + 46, 46, curb - y - 46);
      }
      if (d.lamps) {
        // Only the street owns the pool on the walk. The sprite stays transparent.
        const foot = y + (g.raised ? 69 : 64);
        const pool = (x, y, w, h, color, opacity) =>
          d.paint(door + (g.lampSide === 1 ? x : -x - w), y, w, h, color, opacity);
        pool(-14, foot - 5, 33, 12, '#ff9043', 0.1);
        pool(-9, foot, 23, 10, '#ff9043', 0.14);
        pool(-4, foot, 15, 6, '#ff9043', 0.24);
        pool(1, foot, 8, 3, '#ffae61', 0.32);
      }
      base += lot;
    }
    r(0, curb, width, 27, '#4f536b');
    r(0, curb + 2, width, 4, '#d6bead');
    r(0, curb + 6, width, 1, seam);
    for (let i = 14; i < width; i += 44) r(i, curb + 16, 20, 4, '#b0a2a3');
    // Finish the ground on every lot before placing any buildings or visitors.
    base = 0;
    houses.forEach((g, i) => {
      const x = base + Math.floor((lots[i] - g.width) / 2),
        y = 118 - list[i].setback - g.y;
      d.place(g, x, y, list[i].id);
      if (scaleFigure)
        d.group('visitor-' + i, () => visitor(d), x + g.x + g.door - 12, y + g.y + (g.raised ? 45 : 39));
      base += lots[i];
    });
    return { svg: d.svg(width, height), width, height };
  }
  async function png(art, zoom = 1) {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([art.svg], { type: 'image/svg+xml' }));
    try {
      img.src = url;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = art.width * zoom;
      canvas.height = art.height * zoom;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/png');
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return { examples, options, times, spans, bayWidths, structure, layoutKey, validate, drawing, house, street, png };
})();
