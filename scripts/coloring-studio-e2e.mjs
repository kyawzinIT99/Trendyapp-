#!/usr/bin/env node
// Phone-width (390x844) Chrome E2E check for Trendy Coloring Book Studio (/coloring/).
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PICTURES } from '../src/coloring/catalog.js';
import { gifts } from '../src/gift/offers.js';

const BASE = process.argv[2] || 'http://127.0.0.1:4173/coloring/';
const OUT = path.resolve(process.argv[3] || path.join(tmpdir(), 'cs-e2e'));
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  const profile = mkdtempSync(path.join(tmpdir(), 'cs-chrome-'));
  const proc = spawn(CHROME, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    const timer = setTimeout(() => reject(new Error('Chrome did not start')), 20000);
    proc.stderr.on('data', (d) => {
      buf += d.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    proc.on('exit', (code) => reject(new Error(`Chrome exited ${code}: ${buf.slice(-400)}`)));
  });
  process.on('exit', () => proc.kill()); // never leave a browser running after a failed test
  return { proc, wsUrl, profile };
}

function cdpClient(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
    } else if (msg.method) {
      listeners.forEach((fn) => fn(msg));
    }
  };
  const ready = new Promise((r) => { ws.onopen = r; });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    id += 1;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  return { ready, send, on: (fn) => listeners.push(fn), close: () => ws.close() };
}

const results = [];
const check = (label, ok, detail = '') => {
  results.push({ label, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
};

async function main() {
  const { proc, wsUrl, profile } = await launch();
  const cdp = cdpClient(wsUrl);
  await cdp.ready;
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const s = (method, params) => cdp.send(method, params, sessionId);
  const consoleErrors = [];
  cdp.on((msg) => {
    if (msg.sessionId !== sessionId) return;
    if (msg.method === 'Log.entryAdded' && /Content Security Policy/.test(msg.params.entry.text) && !msg.params.entry.text.includes('https://test-only.supabase.co')) consoleErrors.push(msg.params.entry.text);
    if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push(msg.params.exceptionDetails.text);
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error' && !String(msg.params.args[0]?.value).startsWith('INFO:')) consoleErrors.push(msg.params.args.map((a) => a.value).join(' '));
  });
  await s('Runtime.enable');
  await s('Log.enable');
  await s('Page.enable');
  // The published build has no preview switch, so ?clubPreview=1 gets a short local VIP pass here instead.
  await s('Page.addScriptToEvaluateOnNewDocument', { source: `
    if (location.search.includes('clubPreview=1')) localStorage.setItem('trendy_club_member_v1', JSON.stringify({ memberCode: 'E2E-PREVIEW', planId: 'club-monthly', status: 'active', renewsAt: new Date(Date.now() + 3600000).toISOString() }));
    else if ((localStorage.getItem('trendy_club_member_v1') || '').includes('E2E-PREVIEW')) localStorage.removeItem('trendy_club_member_v1');` });
  await s('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await s('Emulation.setTouchEmulationEnabled', { enabled: true });
  const dl = path.join(OUT, 'downloads');
  mkdirSync(dl, { recursive: true });
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl, eventsEnabled: true });

  const evaluate = async (expr) => {
    const r = await s('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const waitFor = async (expr, timeoutMs = 20000, label = expr) => {
    const t0 = Date.now();
    for (;;) {
      if (await evaluate(expr)) return Date.now() - t0;
      if (Date.now() - t0 > timeoutMs) throw new Error(`Timed out waiting for ${label}`);
      await sleep(150);
    }
  };
  const clickText = (text) => evaluate(`(() => { const b = [...document.querySelectorAll('button')].find((el) => el.textContent.includes(${JSON.stringify(text)})); if (!b) throw new Error('no button ${text}'); b.click(); return true; })()`);
  const typeInto = async (selector, text) => {
    await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.focus(); el.select?.(); return true; })()`);
    await s('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
    await s('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
    if (text) await s('Input.insertText', { text });
  };
  const screenshot = async (file) => {
    await evaluate('window.scrollTo(0, 0)');
    await sleep(100);
    const { data } = await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
  };
  const waitDownload = async (ext, renameTo) => {
    const t0 = Date.now();
    for (;;) {
      const f = readdirSync(dl).find((n) => n.endsWith(ext) && !n.endsWith('.crdownload'));
      if (f) {
        const target = path.join(OUT, renameTo);
        renameSync(path.join(dl, f), target);
        return { file: target, bytes: statSync(target).size };
      }
      if (Date.now() - t0 > 60000) throw new Error(`download ${ext} not found`);
      await sleep(200);
    }
  };

  const scenarios = [
    { id: 'en-future', name: 'Leo', age: '9', lang: 'English', theme: 'future-worlds', paper: 'a4', tracing: 'off', checkIdx: [0, 1, 3, 7], full: true },
    { id: 'en-toys', name: 'Mia', age: '8', lang: 'English', theme: 'toys-cartoons', paper: 'a4', tracing: 'off', checkIdx: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], full: true },
    { id: 'mm-places', name: 'မောင်ဇော်ဝင်း', age: '10', lang: 'မြန်မာ', theme: 'places-buildings', paper: 'a4', tracing: 'off', checkIdx: [0, 1, 3, 5], sample: true, full: true, png: true },
    { id: 'en-trendy-letter', name: 'Mia Thompson', age: '12', lang: 'English', theme: 'trendy-vibes', paper: 'letter', tracing: 'off', checkIdx: [0, 1, 2, 5], sample: false, full: true, png: false },
    { id: 'mega-bilingual-noage', name: 'Aung Kyaw Zin Htet Naing Oo Lwin', age: '', lang: 'Both', theme: 'mega-allstars', paper: 'a4', tracing: 'on', checkIdx: [0, 1, 7, 11], sample: false, full: true, png: false },
  ];

  await s('Page.navigate', { url: BASE });
  await waitFor(`!!document.querySelector('#books .studio-section-title button')`, 20000, 'story library toggle');
  await evaluate(`document.querySelector('#books .studio-section-title button').click()`);
  await waitFor(`document.querySelectorAll('.studio-books a').length === ${gifts.length} && !!document.querySelector('a[download][href="/five-colouring-adventures.pdf"]')`, 20000, 'studio library');
  await evaluate(`document.querySelector('#pictures button').click()`);
  await waitFor(`document.querySelectorAll('.studio-pictures a').length === ${PICTURES.length} && document.documentElement.scrollWidth <= innerWidth`, 5000, 'mobile picture library');
  check('[contact] footer offers Telegram and email only', await evaluate(`!!document.querySelector('footer a[href*="TrendyAppShop_bot"]') && !/whatsapp|\\bLINE\\b|viber/i.test(document.body.innerText)`));
  await evaluate(`document.querySelector('[data-testid="header-vip-btn"]').click()`);
  await waitFor(`!!document.querySelector('#pack-unlock-code') && document.documentElement.scrollWidth <= innerWidth`, 5000, 'header vip unlock code form on phone');
  check('[header-vip] top VIP Code pill opens unlock box without overflow', await evaluate(`!!document.querySelector('#pack-unlock-code') && document.documentElement.scrollWidth <= innerWidth`));

  // Verify Free Demo gate on Full PDF before switching to Club VIP preview
  await s('Page.navigate', { url: new URL('?book=1', BASE).href });
  await waitFor(`document.readyState === 'complete' && document.querySelector('.cs-paper')?.dataset.artReady === 'true'`, 20000, 'demo book ready');
  await typeInto('.cs-field input[type=text]', 'Mia');
  await waitFor(`!document.querySelector('[data-testid="dl-full-pdf"]').disabled`, 5000, 'demo pdf button enabled');
  await evaluate(`document.querySelector('[data-testid="dl-full-pdf"]').click()`);
  await waitFor(`!!document.querySelector('[data-testid="club-gate"]') && document.documentElement.scrollWidth <= innerWidth`, 5000, 'coloring demo club gate');
  check('[demo-gate] Full Book PDF opens Club VIP gate cleanly', await evaluate(`!!document.querySelector('[data-testid="club-gate"]')`));

  for (const sc of scenarios) {
    await s('Page.navigate', { url: new URL('?book=1&clubPreview=1', BASE).href });
    await waitFor(`document.readyState === 'complete' && !!document.querySelector('.cs-canvas')`, 20000, 'page load');
    await waitFor(`document.querySelector('.cs-paper').dataset.artReady === 'true' && document.querySelector('.cs-paper').dataset.layoutIssues !== 'pending'`, 20000, 'fonts + art');

    await evaluate(`document.querySelector('[data-theme-btn=${JSON.stringify(sc.theme)}]').click()`);
    await evaluate(`document.querySelector('[data-paper-btn=${JSON.stringify(sc.paper)}]').click()`);
    await evaluate(`document.querySelector('[data-tracing-btn=${JSON.stringify(sc.tracing)}]').click()`);
    await typeInto('.cs-field input[type=text]', sc.name);
    await typeInto('.cs-age input', sc.age);
    await clickText(sc.lang);
    await waitFor(`document.querySelector('.cs-paper').dataset.artReady === 'true'`, 15000, 'theme art ready');
    await sleep(150);

    const noHoriz = await evaluate(`document.documentElement.scrollWidth <= window.innerWidth`);
    check(`[${sc.id}] no horizontal overflow at 390px`, noHoriz);

    const allIssues = [];
    for (const idx of sc.checkIdx) {
      await evaluate(`document.querySelector('[data-page-idx="${idx}"]').click()`);
      await waitFor(`document.querySelector('.cs-paper').dataset.artReady === 'true'`, 15000, `page ${idx} art`);
      await sleep(120);
      const iss = await evaluate(`document.querySelector('.cs-paper').dataset.layoutIssues`);
      if (iss) allIssues.push(`p${idx}:${iss}`);
    }
    check(`[${sc.id}] pages fit safely without overflow`, allIssues.length === 0, allIssues.join(' | '));
    await evaluate(`document.querySelector('[data-page-idx="0"]').click()`);
    await waitFor(`document.querySelector('.cs-paper').dataset.artReady === 'true'`, 15000, 'cover art');
    await sleep(120);
    await screenshot(`${sc.id}-page-390.png`);

    if (sc.png) {
      await clickText('This Page PNG');
      const png = await waitDownload('.png', `${sc.id}-cover.png`);
      check(`[${sc.id}] PNG downloaded`, png.bytes > 20000, `${(png.bytes / 1024).toFixed(0)} KB`);
    }

    if (sc.sample) {
      await evaluate(`document.querySelector('[data-testid="dl-sample-pdf"]').click()`);
      const pdf2 = await waitDownload('.pdf', `${sc.id}-sample-2p.pdf`);
      await waitFor(`!!document.querySelector('[data-testid="pdf-ready"]')`, 60000, '2p pdf ready');
      check(`[${sc.id}] 2-page free sample PDF exported`, pdf2.bytes > 20000, `${(pdf2.bytes / 1024).toFixed(0)} KB`);
    }

    if (sc.full) {
      await evaluate(`document.querySelector('[data-testid="dl-full-pdf"]').click()`);
      const pdfFull = await waitDownload('.pdf', `${sc.id}-full.pdf`);
      await waitFor(`!!document.querySelector('[data-testid="pdf-ready"]')`, 90000, 'full pdf ready');
      const readyText = await evaluate(`document.querySelector('[data-testid="pdf-ready"]').textContent`);
      check(`[${sc.id}] Full PDF exported`, pdfFull.bytes > 100000, `${(pdfFull.bytes / 1e6).toFixed(2)} MB · ${readyText}`);
    }
  }

  await clickText('Paint Live');
  await waitFor('!!document.querySelector(".paint-sheet img")');
  const tapCenter = async (selector = '.paint-sheet canvas') => {
    const center = await evaluate(`(() => {
      const c = document.querySelector('${selector}');
      c.scrollIntoView({block: 'center', behavior: 'instant'});
      const r = c.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await s('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [center] });
    await s('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const centerColor = (selector = '.paint-sheet canvas') => evaluate(`(() => {
    const c = document.querySelector('${selector}');
    return Array.from(c.getContext('2d').getImageData(c.width/2, c.height/2, 1, 1).data).join(',');
  })()`);
  const tool = (label) => evaluate(`document.querySelector('.paint [aria-label="${label}"]').click()`);
  await tool('Brush');
  check('Paint controls fit the screen', await evaluate('document.documentElement.scrollWidth <= window.innerWidth'));
  await tool('Red');
  await tapCenter();
  const painted = await centerColor();
  check('Brush tap paints a dot', painted !== '255,255,255,255');
  await tool('Eraser');
  await tapCenter();
  check('Eraser tap clears a dot', await centerColor() === '255,255,255,255');
  await tool('Undo');
  check('Undo restores dot', await centerColor() === painted);
  const swatches = new Set();
  for (const palette of ['Bright', 'Pastel', 'Earth', 'Jewel']) {
    await evaluate(`[...document.querySelectorAll('.paint-palettes button')].find(b => b.textContent === '${palette}').click()`);
    await waitFor(`document.querySelector('.paint-palettes [aria-pressed=true]').textContent === '${palette}'`);
    const values = await evaluate('[...document.querySelectorAll(".paint-swatches button")].map(b => b.style.backgroundColor)');
    values.forEach(value => swatches.add(value));
  }
  check('Four palettes have 64 distinct colors', swatches.size === 64);
  await evaluate(`[...document.querySelectorAll('.paint-palettes button')].find(b => b.textContent === 'Cyber').click()`);
  await waitFor(`document.querySelector('.paint-palettes [aria-pressed=true]').textContent === 'Cyber'`);
  const cyberValues = await evaluate('[...document.querySelectorAll(".paint-swatches button")].map(b => b.style.backgroundColor)');
  cyberValues.forEach(value => swatches.add(value));
  check('Five palettes have 80 distinct colors', swatches.size === 80);
  check('Paint Cyber controls fit 390px', await evaluate('document.documentElement.scrollWidth <= window.innerWidth'));
  await evaluate(`[...document.querySelectorAll('.paint-palettes button')].find(b => b.textContent === 'Jewel').click()`);
  await waitFor(`document.querySelector('.paint-palettes [aria-pressed=true]').textContent === 'Jewel'`);
  await tool('Emerald');
  await tapCenter();
  check('Jewel brush draws emerald', await centerColor() === '0,161,93,255');
  await tool('Ruby');
  await tool('Pick color from drawing');
  await tapCenter();
  check('Eyedropper restores emerald', await evaluate('document.querySelector(".paint-custom input").value === "#00a15d"'));
  await tool('Undo');
  check('Sampling adds no stroke', await centerColor() === painted);
  const tapRatio = async (rx, ry) => {
    const pt = await evaluate(`(() => {
      const r = document.querySelector('.paint-sheet canvas').getBoundingClientRect();
      return { x: r.left + r.width * ${rx}, y: r.top + r.height * ${ry} };
    })()`);
    await s('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
    await s('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const pixelAtRatio = (rx, ry) => evaluate(`(() => {
    const c = document.querySelector('.paint-sheet canvas');
    return Array.from(c.getContext('2d').getImageData(Math.floor(c.width * ${rx}), Math.floor(c.height * ${ry}), 1, 1).data).join(',');
  })()`);
  await evaluate(`[...document.querySelectorAll('.paint-palettes button')].find(b => b.textContent === 'Cyber').click()`);
  await waitFor(`document.querySelector('.paint-palettes [aria-pressed=true]').textContent === 'Cyber'`);
  await tool('Laser Cyan');
  await tool('Neon glow brush');
  await tapCenter();
  const neonCenter = await centerColor();
  check('Neon glow brush paints center', neonCenter !== painted);
  await tool('Undo');
  check('Undo clears Neon glow brush', await centerColor() === painted);
  await tool('Rainbow brush');
  await tapCenter();
  check('Rainbow brush paints center', await centerColor() !== painted);
  await tool('Undo');
  await tool('Sparkle brush');
  await tapCenter();
  check('Sparkle brush paints center', await centerColor() !== painted);
  await tool('Undo');
  const leftBefore = await pixelAtRatio(0.25, 0.25);
  const rightBefore = await pixelAtRatio(0.75, 0.25);
  await tool('Neon glow brush');
  await tool('Mirror symmetry');
  await tapRatio(0.25, 0.25);
  const leftAfter = await pixelAtRatio(0.25, 0.25);
  const rightAfter = await pixelAtRatio(0.75, 0.25);
  check('Mirror symmetry paints both sides', leftAfter !== leftBefore && rightAfter !== rightBefore);
  await screenshot('paint-futuristic-390.png');
  await tool('Undo');
  check('Undo clears mirrored stroke', await pixelAtRatio(0.25, 0.25) === leftBefore && await pixelAtRatio(0.75, 0.25) === rightBefore);
  await tool('Mirror symmetry');
  check('Phone canvas fills width cleanly', await evaluate('document.querySelector(".paint-sheet").getBoundingClientRect().width >= 340'));
  await tool('Zoom in');
  check('Zoom in sets 1.75x scale', await evaluate('document.querySelector("[aria-label=\\"Reset zoom\\"]").textContent === "1.75×"'));
  const zoomBefore = await centerColor();
  await tapCenter();
  check('Zoomed canvas paints accurately', await centerColor() !== zoomBefore);
  await tool('Undo');
  check('Undo restores zoomed canvas', await centerColor() === zoomBefore);
  await tool('Reset zoom');
  check('Reset zoom returns to 1x', await evaluate('document.querySelector("[aria-label=\\"Reset zoom\\"]").textContent === "1×"'));
  const toolbarFits = () => evaluate(`(() => {
    const bar = document.querySelector('.paint-viewbar');
    const bounds = bar.getBoundingClientRect();
    return bar.scrollWidth <= bar.clientWidth && [...bar.querySelectorAll('a,button')].every(button => {
      const rect = button.getBoundingClientRect();
      return rect.width > 0 && rect.left >= bounds.left && rect.right <= bounds.right
        && rect.top >= bounds.top && rect.bottom <= bounds.bottom;
    });
  })()`);
  check('Paint toolbar includes Expand without scrolling', await toolbarFits());
  await tool('Expand picture');
  await sleep(150);
  check('Expand picture opens large canvas cleanly', await evaluate('!!document.querySelector(".paint.is-expanded") && document.querySelector(".paint-sheet").getBoundingClientRect().width >= 360 && document.documentElement.scrollWidth <= window.innerWidth'));
  check('Home, Save and Done fit without scrolling', await toolbarFits());
  check('Expanded painting stays square', await evaluate(`(() => {
    const rect = document.querySelector('.paint-sheet').getBoundingClientRect();
    return Math.abs(rect.width - rect.height) <= 1;
  })()`));
  await screenshot('paint-expanded-390.png');
  await tool('Exit expanded view');
  await sleep(150);
  check('Exit expanded view restores normal layout', await evaluate('!document.querySelector(".paint.is-expanded")'));
  await evaluate(`document.querySelector('[aria-label="Save painting"]').click()`);
  const drawing = await waitDownload('.png', 'painted.png');
  check('Painted PNG downloaded', drawing.bytes > 20000);

  await s('Page.navigate', { url: new URL('../gift/?theme=sea&lang=en', BASE).href });
  await waitFor('!!document.querySelector(".controls .primary")');
  check('Gift needs a name', await evaluate('document.querySelector(".primary").disabled'));
  await typeInto('.controls input', 'TestNickname');
  await typeInto('.controls textarea', 'TestMessage');
  await waitFor('!document.querySelector(".primary").disabled');
  check('Telegram shares only the public theme link', await evaluate(`(() => {
    const link = new URL(document.querySelector('footer a').href);
    return link.searchParams.get('url') === 'https://trendyshop.app/stories/en/sea/?via=telegram'
      && !/TestNickname|TestMessage/.test(link.href);
  })()`));
  await clickText('Download gift PDF');
  const giftPdf = await waitDownload('.pdf', 'gift.pdf');
  check('Gift PDF downloaded', giftPdf.bytes > 100000);
  await clickText('Card PNG');
  const giftPng = await waitDownload('.png', 'gift-card.png');
  check('Gift card downloaded', giftPng.bytes > 20000);
  await evaluate('document.querySelector(".secondary a").click()');
  await waitFor('!!document.querySelector(".paint-sheet img")');
  check('Ocean story opens turtle painting', await evaluate('document.querySelector(".paint-sheet img").src.endsWith("ocean-turtle.png")'));
  // Navigation arrows skip VIP pictures. Choose a locked picture directly.
  await tool('Browse pictures');
  await evaluate(`document.querySelector('.gallery-grid .paint-vip-pill').closest('button').click()`);
  await waitFor('!!document.querySelector("[data-testid=club-gate]")', 5000, 'vip scene gate');
  check('Locked VIP painting opens Club gate in Demo mode', await evaluate('!!document.querySelector("[data-testid=club-gate]")'));
  await evaluate(`(() => { const u = new URL(location.href); u.searchParams.set('clubPreview', '1'); location.href = u.href; })()`);
  await waitFor('document.querySelector(".paint-sheet img")?.src.endsWith("ocean-turtle.png")', 15000, 'story club preview');
  await tool('Next picture');
  await waitFor('document.querySelector(".paint-sheet img")?.src.endsWith("reef-bottle.png")');
  check('Painting follows the story', await evaluate('document.querySelector(".paint-story").textContent.includes("bottle")'));
  await tool('Browse pictures');
  check(`Gallery contains ${PICTURES.length} unique pictures`, await evaluate(`new Set([...document.querySelectorAll(".gallery-grid img")].map(img => img.src)).size === ${PICTURES.length}`));

  // Verify storefront home drawer links to both ./birthday/ and ./coloring/
  {
    const homeUrl = new URL('../', BASE).toString();
    await s('Page.navigate', { url: homeUrl });
    await waitFor(`document.readyState === 'complete' && !!document.querySelector('button[aria-label="Open menu"]')`, 20000, 'storefront load');
    await evaluate(`document.querySelector('button[aria-label="Open menu"]').click()`);
    await waitFor(`!!document.querySelector('a[href="./birthday/"]') && !!document.querySelector('a[href="./coloring/"]')`, 5000, 'drawer links');
    const cLabel = await evaluate(`document.querySelector('a[href="./coloring/"]').textContent.trim()`);
    check('[storefront] menu drawer links to ./coloring/', cLabel.includes('Coloring Book') || cLabel.includes('ဆေးရောင်ခြယ်'), cLabel);
  }

  // The owner page asks for the password first, then opens the code form filled in from the Telegram link.
  {
    const adminUrl = new URL('?admin=1&mode=club&plan=club-yearly&name=Khin%20May&ref=CLUB-TEST', BASE).href;
    await s('Page.navigate', { url: adminUrl });
    await waitFor(`document.readyState === 'complete' && !!document.querySelector('[data-testid="admin-secret-input"]')`, 15000, 'owner sign-in');
    const locked = await evaluate(`!document.querySelector('[data-testid="admin-inquiry"], [data-testid="owner-tab-sales"]')`);
    await typeInto('[data-testid="admin-secret-input"]', `TRENDY_PACKS_ADMIN_SECRET=${'0123456789abcdef'.repeat(4)}`);
    await waitFor(`!document.querySelector('.own-signin button').disabled`, 5000, 'pasted password accepted');
    await evaluate(`document.querySelector('.own-signin button').click()`);
    await waitFor(`!!document.querySelector('[data-testid="admin-inquiry"]')`, 5000, 'owner code form');
    const adminOk = locked && await evaluate(`(() => document.querySelector('[data-testid="admin-duration-select"]')?.value === '365'
      && document.querySelector('[data-testid="admin-name-input"]')?.value === 'Khin May'
      && document.querySelector('[data-testid="admin-owner-issue"]')?.disabled === true
      && !!document.querySelector('[data-testid="owner-tab-members"]')
      && document.documentElement.scrollWidth <= window.innerWidth
      && !document.querySelector('[data-testid="admin-issue-submit"]'))()`);
    check('[owner-page] locked until the password, pre-fills the code form & fits phone', adminOk);
    await evaluate(`document.querySelector('[data-testid="admin-mode-translate"]').click()`);
    await sleep(100);
    const noGift = await evaluate(`!document.querySelector('[data-testid="admin-gift-translate"], [data-testid="admin-issue-submit"]')`);
    await evaluate(`document.querySelector('[data-testid="admin-free-gift"]').click()`);
    await sleep(100);
    check('[owner-page] Translate minutes need the free gift tick, then a code can be made', noGift
      && await evaluate(`document.querySelector('[data-testid="admin-gift-translate"]')?.disabled === false`));
  }

  {
    await s('Page.navigate', { url: new URL('?draw=1&lang=en', BASE).href });
    await waitFor(`!!document.querySelector('.draw-canvas')`, 15000, 'drawing studio');
    const pixel = () => centerColor('.draw-canvas-ink');
    const press = async (selector, index = 0) => {
      await evaluate(`document.querySelectorAll('${selector}')[${index}].click()`);
      await sleep(50);
    };
    const width = () => evaluate(`document.querySelector('.draw-canvas').getBoundingClientRect().width`);
    const normal = await width();
    await press('.draw-expand-btn');
    check('Expanded canvas grows and fits', await width() > normal && await evaluate('document.documentElement.scrollWidth <= innerWidth'));
    await press('.draw-expand-btn');
    const foil = await pixel();
    await tapCenter('.draw-canvas-top');
    const scratched = await pixel();
    await press('.draw-foil-chip', 1);
    check('Changing foil keeps scratches', scratched !== foil && await pixel() === scratched);
    await press('.draw-modes button', 2);
    const blank = await pixel();
    await tapCenter('.draw-canvas-top');
    const ink = await pixel();
    // Chrome's canvas backends can round translucent crayon layers differently.
    const savedInk = () => evaluate("localStorage.getItem('trendy-drawing-v1:draw')");
    const originalDraft = await savedInk();
    const sameInk = async () => {
      const actual = (await pixel()).split(',').map(Number);
      return !!originalDraft && await savedInk() === originalDraft &&
        ink.split(',').every((value, i) => Math.abs(Number(value) - actual[i]) <= 5);
    };
    await press('.draw-modes button', 0);
    check('Switching modes restores scratch layer', await pixel() === scratched);
    await press('.draw-qbtn[title^=Undo]');
    check('Undo restores foil independently', await pixel() === foil);
    await press('.draw-modes button', 2);
    check('Free drawing is independent', ink !== blank && await sameInk());
    await press('.draw-qbtn[title=Clear]');
    check('Clear removes ink', await pixel() === blank);
    await press('.draw-qbtn[title^=Undo]');
    check('Undo restores cleared drawing', await sameInk());
    await s('Page.navigate', { url: new URL('?draw=1&lang=my', BASE).href });
    await waitFor(`location.search.includes('lang=my') && !!document.querySelector('.draw-canvas')`, 15000, 'drawing reload');
    check('Draft survives reopening in Burmese', await sameInk());
    if (['127.0.0.1', 'localhost'].includes(new URL(BASE).hostname)) {
      await press('.draw-modes button', 1);
      const guide = "document.querySelector('.draw-trace-bg')";
      await waitFor(`${guide}?.naturalWidth > 0`);
      check('First tracing guide is embedded', await evaluate(`${guide}.src.startsWith('data:')`));
      const togglePicture = () => evaluate("[...document.querySelectorAll('.draw-panel .draw-tool-btn')].find((b) => ['Hide', 'Show', 'ဖျောက်', 'ပြ'].includes(b.textContent.trim())).click()").then(() => sleep(50));
      const selectGuide = index => evaluate(`(() => {
        const el = document.querySelector('select[aria-label="Pick Trendy picture"]');
        const pictures = [...el.options].filter((o) => !['photo', '__upload__'].includes(o.value));
        el.selectedIndex = pictures[${index}].index;
        el.dispatchEvent(new Event('change', {bubbles:true}));
      })()`);
      await evaluate(`window.guideAttempts = 0;
        const original = window.fetch;
        window.fetch = (url, opts) => {
          if (String(url).includes('ocean-submarine') && ++window.guideAttempts === 1) {
            return Promise.reject(new Error('Simulated connection loss'));
          }
          return original(url, opts);
        };`);
      await selectGuide(1);
      await waitFor("!!document.querySelector('progress.draw-guide-status')");
      check('No blank PNG while a guide loads', await evaluate("document.querySelector('.draw-dl-btn').disabled"));
      await waitFor(`${guide}?.src.startsWith('blob:') && ${guide}.naturalWidth > 0`, 6000, 'guide retry');
      check('Tracing recovers from a failed download', await evaluate('window.guideAttempts === 2'));
      await tapCenter('.draw-canvas-top');
      const stroke = await pixel();
      await togglePicture();
      await evaluate('window.fetch = () => Promise.reject(new Error("Offline"))');
      await togglePicture();
      await waitFor(`${guide}?.naturalWidth > 0`, 5000, 'cached guide offline');
      check('Offline guide keeps its strokes', await pixel() === stroke);
      await selectGuide(2);
      await waitFor(`!!document.querySelector('button.draw-guide-status')`, 5000, 'missing guide recovery');
      check('No blank PNG after a failed guide', await evaluate("document.querySelector('.draw-dl-btn').disabled"));
      await tapCenter('.draw-canvas-top');
      const offlineStroke = await pixel();
      await evaluate('window.fetch = original');
      await press('button.draw-guide-status');
      await waitFor(`${guide}?.naturalWidth > 0`, 5000, 'manual picture retry');
      check('Retry preserves work drawn while offline', offlineStroke !== '0,0,0,0' && await pixel() === offlineStroke);
      check('PNG enabled after recovery', await evaluate("!document.querySelector('.draw-dl-btn').disabled"));
      const upload = async name => {
        const { root } = await s('DOM.getDocument');
        const { nodeId } = await s('DOM.querySelector', { nodeId: root.nodeId, selector: '.draw-studio > input[type=file]' });
        const photo = "document.querySelector('.draw-layer-img')";
        const previous = await evaluate(`${photo}?.src`);
        await s('DOM.setFileInputFiles', { nodeId, files: [path.resolve('public', name)] });
        await waitFor(`${photo}?.naturalWidth > 0 && ${photo}.src !== ${JSON.stringify(previous ?? '')} && !document.querySelector('.draw-dl-btn').disabled`);
      };
      await upload('cover-castle.jpg');
      await press('.draw-inspector-tabs button', 0);
      await press('.draw-qbtn[title^=Brush]');
      await press('[data-testid=draw-brush-pen]');
      await tapCenter('.draw-canvas-top');
      const firstInk = await pixel();
      await upload('cover-mermaid.jpg');
      check('Different photo has no inherited strokes', firstInk !== '0,0,0,0' && await pixel() === '0,0,0,0');
      await upload('cover-castle.jpg');
      check('Original photo restores its own draft', await pixel() === firstInk);
      const picture = () => evaluate("document.querySelector('.draw-layer-img')?.src");
      const inspector = (i) => press('.draw-inspector-tabs button', i);
      await inspector(1);
      const beforeCut = await picture();
      await press('.draw-ai-cutout-btn');
      await waitFor("document.querySelector('.draw-ai-cutout-btn').disabled", 5000, 'background remover starts');
      await waitFor("!document.querySelector('.draw-ai-cutout-btn').disabled", 40000, 'background remover ends');
      check('Photo background remover runs on the device', !consoleErrors.length, consoleErrors.join(' | ').slice(0, 300) + ((await picture()) === beforeCut ? 'no subject found' : 'cutout made'));
      await inspector(2);
      const filters = await evaluate("document.querySelectorAll('.draw-preset-chip').length");
      for (let i = 0; i < filters; i++) { await press('.draw-preset-chip', i); await sleep(150); }
      await waitFor("!document.querySelectorAll('.draw-dl-btn')[1].disabled", 20000, 'filters finish');
      check('Every photo filter can be chosen', filters > 3 && !consoleErrors.length, `${filters} filters`);
      for (let i = 3; i < 5; i++) { await inspector(i); check(`Drawing panel ${i + 1} opens and fits`, await evaluate("!!document.querySelector('.draw-panel') && document.documentElement.scrollWidth <= innerWidth")); }
      await press('.draw-dl-btn', 1);
      const png = await waitDownload('.png', 'drawing-studio.png');
      check('Drawing PNG downloaded', png.bytes > 20000, `${(png.bytes / 1024).toFixed(0)} KB`);
    }
  }

  // Simulate checkout and clipboard denial in a fresh local browser, without contacting Stripe.
  if (['127.0.0.1', 'localhost'].includes(new URL(BASE).hostname)) {
    await s('Page.addScriptToEvaluateOnNewDocument', { source: `
      const originalFetch = window.fetch;
      window.fetch = (url, opts) => {
        if (!String(url).endsWith('/functions/v1/trendy-paid-packs')) return originalFetch(url, opts);
        const { action } = JSON.parse(opts.body);
        const membership = { planId: 'club-monthly', status: 'active', renewsAt: new Date(Date.now() + 86400000).toISOString() };
        if (action === 'verify_stripe') return Response.json({ ok: true, status: 'sent' });
        if (action === 'redeem') return Response.json({ membership, packs: [] });
        return Response.json({ packs: [] });
      };
      Object.defineProperty(navigator, 'userAgent', { value: 'Android FB_IAB' });
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw Error('Denied'); } } });
      document.execCommand = () => false;
    ` });
    // The code reaches a buyer only by email, so start as a customer without VIP.
    await evaluate("localStorage.removeItem('trendy_club_member_v1')");
    await s('Page.navigate', { url: new URL('?session_id=cs_test_local_only&via=facebook', BASE).href });
    await waitFor(`document.body.innerText.includes('Check your checkout email')`, 10000, 'payment confirmed notice');
    check('VIP checkout return points to the email, clears payment parameters and shows no code', await evaluate(`
      location.search === '?via=facebook' && !/(CLUB|TRN)-[A-Z0-9]{4}/.test(document.body.innerText) && !!document.querySelector('.studio-books .studio-tier-vip')`));
    await evaluate(`document.querySelector('[data-testid="copy-studio-link"]').click()`);
    await waitFor(`!!document.querySelector('[data-testid="in-app-browser-banner"] input')`, 3000, 'manual copy fallback');
    check('Manual copy omits checkout data', await evaluate(`
      document.querySelector('[data-testid="in-app-browser-banner"] input').value === location.href`));
    await evaluate(`(() => {
      const el = document.querySelector('input[placeholder^="CLUB-"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, 'CLUB-TEST-ONLY');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await sleep(100);
    await evaluate(`document.querySelector('input[placeholder^="CLUB-"]').closest('form').requestSubmit()`);
    const active = `!!document.querySelector('.studio-books') && !document.querySelector('.studio-books .studio-tier-vip')`;
    await waitFor(active, 10000, 'emailed code unlocks VIP');
    check('Emailed code unlocks every VIP book', true);
    await s('Page.navigate', { url: new URL('?via=store', BASE).href });
    await waitFor(`location.search === '?via=store' && ${active}`, 10000, 'VIP session after navigation');
    check('VIP persists on return', await evaluate(active));
  }

  check('no page errors', consoleErrors.length === 0, consoleErrors.join(' | '));
  cdp.close();
  proc.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed. Output: ${OUT}`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
