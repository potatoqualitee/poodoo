// Browser harvester for the Vermilion Parish Library newspaper archive.
//
// Run it in an archive viewer tab (…/viewer/?fn=…), whose iframe provides PDF.js.
// The browser pane cannot reach a loopback server, so results wait in an in-page
// outbox. `__harvest.drain(ack)` returns one gzip+base64 batch; save the result
// and import it with `python -m scripts.newspapers ingest FILE`, then pass the
// batch number as `ack` on the next drain. Unacknowledged pages are re-fetched
// after a reload. Progress lives in this origin's localStorage, so calling
// `__harvest.start(phrases)` again resumes. One archive request at a time.
(() => {
  const KEY = 'poodoo-harvest-v1';
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  const state = {
    searches: saved.searches || {},   // phrase -> {total, pages:[received result pages]}
    queue: saved.queue || [],         // page ids waiting for OCR
    done: saved.done || [],           // page ids acknowledged by the local store
    failed: saved.failed || {},       // id -> attempts
  };
  const done = new Set(state.done);
  const queued = new Set(state.queue);
  const pending = new Map();          // batch number -> entries
  let outbox = [], outboxBytes = 0, batch = saved.batch || 0, running = false, stop = false, last = '', delay = 900;
  const save = () => localStorage.setItem(KEY, JSON.stringify({ ...state, done: [...done], batch }));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const push = entry => {
    const size = JSON.stringify(entry).length;
    outbox.push(entry);
    outboxBytes += size;
  };
  const archive = async (url, type = 'text') => {
    await sleep(delay);
    const response = await fetch(url, { credentials: 'same-origin' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return type === 'buffer' ? response.arrayBuffer() : response.text();
  };
  const parseHits = html => [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('.searchResultPanel')].map(panel => {
    const link = panel.querySelector('h2 a[href*="viewer"]');
    const fn = link && new URL(link.href, location.href).searchParams.get('fn');
    const meta = [...panel.querySelectorAll('.link-txt-row a')].map(a => a.textContent.trim());
    return fn && { fn, publication: link.textContent.trim(), page: (meta.find(m => m.startsWith('Page')) || '').replace(/^Page\s*:\s*/, ''),
                   snippet: panel.querySelector('p:not(.sm-txt)')?.textContent.trim() ?? '' };
  }).filter(Boolean);
  const years = doc => {
    try {
      const counts = JSON.parse(doc.querySelector('#hdnfacetFieldString').value).facet_ranges.date.counts;
      const out = {};
      for (let i = 0; i < counts.length; i += 2) if (counts[i + 1]) out[counts[i].slice(0, 4)] = counts[i + 1];
      return out;
    } catch { return null; }
  };
  const enqueue = fn => { if (!done.has(fn) && !queued.has(fn)) { queued.add(fn); state.queue.push(fn); } };
  async function search(phrase, start, end) {
    const url = '/search?k=' + encodeURIComponent('"' + phrase + '"') + '&d=' + encodeURIComponent(start + '-' + end) + '&i=f&m=between';
    const doc = new DOMParser().parseFromString(await archive(url), 'text/html');
    const total = Number(doc.querySelector('#hdnBrowseResultCount')?.value ?? NaN);
    if (!Number.isFinite(total)) throw new Error('No result count');
    const record = state.searches[phrase] ||= { total, pages: [] };
    record.total = total;
    const pages = Math.ceil(total / 10);
    if (!total) push({ kind: 'search', phrase, page: 1, total, years: years(doc), hits: [] });
    const qstr = doc.querySelector('#hdnQstr').value, rurl = doc.querySelector('#hdnRurl').value;
    for (let page = 1; page <= pages && !stop; page++) {
      if (record.pages.includes(page)) continue;
      let text = await archive('/SearchResults/SearchAsync?' + new URLSearchParams({ Qstr: qstr, RUrl: rurl, Currentpagenumber: String(page), resultCount: String(total) }));
      if (text.startsWith('"')) text = JSON.parse(text);
      const hits = parseHits(text.split('||||')[0]);
      if (!hits.length && page < pages) throw new Error('Empty result page ' + page);
      push({ kind: 'search', phrase, page, total, years: page === 1 ? years(doc) : null, hits });
      hits.forEach(hit => enqueue(hit.fn));
      record.pages.push(page);
      last = phrase + ' ' + page + '/' + pages;
      save();
    }
    record.complete = !stop;
  }
  function lines(items, height) {
    const out = [];
    let current = null;
    for (const item of items) {
      const [x, top] = [item.transform[4], height - item.transform[5]];
      const h = item.height || Math.abs(item.transform[3]) || 0;
      if (!current || Math.abs(top - current.y) > Math.max(2, h * .5)) {
        if (current) out.push(current);
        current = { x, y: top, r: x + (item.width || 0), h, t: [] };
      }
      current.t.push(item.str);
      current.x = Math.min(current.x, x);
      current.r = Math.max(current.r, x + (item.width || 0));
      current.h = Math.max(current.h, h);
    }
    if (current) out.push(current);
    return out.map(l => [Math.round(l.x), Math.round(l.y - l.h), Math.round(l.r - l.x), Math.round(l.h), l.t.join(' ').replace(/\s+/g, ' ').trim()])
      .filter(l => l[4]);
  }
  async function page(fn) {
    const html = await archive('/viewer/?fn=' + encodeURIComponent(fn) + '&df=1&dt=1');
    const pubdate = html.match(/PubdateId=(\d+)/)?.[1];
    if (!pubdate) throw new Error('No page reference');
    const data = await archive('/viewer/GetPdfFile?' + pubdate, 'buffer');
    const lib = document.querySelector('iframe')?.contentWindow?.PDFJS;
    if (!lib) throw new Error('Viewer library unavailable');
    const pdf = await lib.getDocument({ data: new Uint8Array(data) });
    const first = await pdf.getPage(1);
    const viewport = first.getViewport(1);
    const content = await first.getTextContent();
    push({ kind: 'page', id: fn, pubdate, width: Math.round(viewport.width), height: Math.round(viewport.height),
           pdf_pages: pdf.numPages, lines: lines(content.items, viewport.height) });
    pdf.destroy?.();
    last = fn;
  }
  async function run(phrases, range) {
    running = true; stop = false;
    try {
      for (const phrase of phrases) {
        if (stop) break;
        if (state.searches[phrase]?.complete) continue;
        try { await search(phrase, ...range); }
        catch (error) { push({ kind: 'fail', target: 'search', id: phrase, error: String(error?.message || error) }); }
      }
      while (!stop && state.queue.length) {
        while (outboxBytes > 9e6 && !stop) await sleep(5000);
        const fn = state.queue[0];
        try {
          await page(fn);
          state.queue.shift();
        } catch (error) {
          const tries = state.failed[fn] = (state.failed[fn] || 0) + 1;
          push({ kind: 'fail', target: 'page', id: fn, error: String(error?.message || error) });
          state.queue.shift();
          if (tries < 3) state.queue.push(fn);
          if (/HTTP (403|429|5)/.test(String(error))) await sleep(60000);
        }
        save();
      }
    } finally { running = false; save(); }
  }
  async function pack(entries) {
    const stream = new Blob([JSON.stringify(entries)]).stream().pipeThrough(new CompressionStream('gzip'));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  }
  window.__harvest = {
    start(phrases, range = ['01/01/1800', '12/31/2026'], extra = []) {
      extra.forEach(enqueue);
      if (!running) run(phrases, range);
      return this.status();
    },
    stop() { stop = true; return this.status(); },
    setDelay(ms) { delay = Math.max(500, ms); return delay; },
    status() {
      return { running, last, queue: state.queue.length, done: done.size, outbox: outbox.length, outboxBytes,
               unacked: [...pending.keys()], searches: Object.fromEntries(Object.entries(state.searches).map(([k, v]) => [k, [v.total, v.pages.length, !!v.complete]])) };
    },
    // Acknowledge the previous batch, then return the next one (≤ ~1.3 MB of base64).
    async drain(ack, budget = 3.2e6) {
      if (pending.has(ack)) {
        for (const e of pending.get(ack)) if (e.kind === 'page') done.add(e.id);
        pending.delete(ack);
        save();
      }
      for (const [n, entries] of pending) if (n !== ack) return 'H1:' + n + ':' + await pack(entries);  // resend
      const entries = [];
      let size = 0;
      while (outbox.length && (size < budget || !entries.length)) {
        const e = outbox.shift();
        const s = JSON.stringify(e).length;
        size += s; outboxBytes -= s;
        entries.push(e);
      }
      if (!entries.length) return 'EMPTY ' + JSON.stringify(this.status());
      batch += 1;
      pending.set(batch, entries);
      save();
      return 'H1:' + batch + ':' + await pack(entries);
    },
    forget(ids) { ids.forEach(id => done.add(id)); state.queue = state.queue.filter(id => !done.has(id)); save(); return this.status(); },
    reset() { localStorage.removeItem(KEY); return 'reset'; },
  };
  return window.__harvest.status();
})()
