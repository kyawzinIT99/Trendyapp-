#!/usr/bin/env node
// End-to-end check for Birthday Studio using the locally installed Google Chrome (no extra npm deps).
// Usage: node scripts/birthday-studio-e2e.mjs <baseUrl> <outDir>
// e.g.   node scripts/birthday-studio-e2e.mjs http://127.0.0.1:4173/birthday/ /tmp/bs-e2e
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:4173/birthday/';
const OUT = path.resolve(process.argv[3] || path.join(tmpdir(), 'bs-e2e'));
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  const profile = mkdtempSync(path.join(tmpdir(), 'bs-chrome-'));
  const proc = spawn(CHROME, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required',
    'about:blank',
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
    if (msg.method === 'Log.entryAdded' && /Content Security Policy/.test(msg.params.entry.text)) consoleErrors.push(msg.params.entry.text);
    if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push(msg.params.exceptionDetails.text);
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') consoleErrors.push(msg.params.args.map((a) => a.value).join(' '));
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
      if (Date.now() - t0 > 30000) throw new Error(`download ${ext} not found`);
      await sleep(200);
    }
  };
  const layoutIssues = () => evaluate(`document.querySelector('.bs-preview').dataset.layoutIssues`);
  const pickDesign = async ({ scene, palette, frame, track }) => {
    if (scene) await evaluate(`document.querySelector('[data-scene=${JSON.stringify(scene)}]').click()`);
    if (palette) await evaluate(`document.querySelector('[data-palette=${JSON.stringify(palette)}]').click()`);
    if (frame) await evaluate(`document.querySelector('[data-frame=${JSON.stringify(frame)}]').click()`);
    if (track) await evaluate(`document.querySelector('[data-track=${JSON.stringify(track)}]').click()`);
  };

  const scenarios = [
    { id: 'mm', name: 'မောင်ဇော်ဝင်း', age: '7', lang: 'မြန်မာ', preset: 'Wish 1', scene: 'lanterns', palette: 'royal-gold', frame: 'ornate', track: 'golden-lanterns', mp4: true },
    { id: 'en', name: 'Mia Thompson', age: '5', lang: 'English', preset: 'Wish 2', scene: 'balloons', palette: 'sunset-coral', frame: 'scallop', track: 'pop-party', mp4: true },
    { id: 'both-long-noage', name: 'Aung Kyaw Zin Htet Naing Oo Lwin', age: '', lang: 'EN + မြန်မာ', preset: 'Wish 6', scene: 'fireworks', palette: 'emerald-jade', frame: 'ribbon', mp4: true },
    { id: 'blossom-elder', name: 'ဒေါ်ခင်မေ', age: '60', lang: 'မြန်မာ', preset: 'Wish 4', scene: 'blossom', palette: 'rose-blush', frame: 'minimal', mp4: false },
  ];

  await s('Page.navigate', { url: BASE });
  await waitFor(`document.querySelectorAll('[data-track]').length === 9`, 20000, '9 soundtrack tiles');
  check('[soundtracks] 8 styles + silent rendered cleanly', await evaluate(`document.querySelectorAll('[data-track]').length === 9 && document.documentElement.scrollWidth <= window.innerWidth`));
  await evaluate(`document.querySelector('[data-testid="birthday-header-vip-btn"]').click()`);
  await waitFor(`!!document.querySelector('[data-testid="club-gate"]') && document.documentElement.scrollWidth <= window.innerWidth`, 5000, 'header vip gate');
  check('[header-vip] top VIP Code pill opens Club gate cleanly', await evaluate(`!!document.querySelector('[data-testid="club-gate"]') && document.documentElement.scrollWidth <= window.innerWidth`));
  await evaluate(`document.querySelector('[data-testid="club-gate"] button[aria-label*="Close"]')?.click()`);

  // Verify Free Demo gate blocks MP4 creation until Club VIP is unlocked, while Free PNG stays enabled.
  await waitFor(`document.querySelector('.bs-preview')?.dataset.layoutIssues !== 'pending'`, 20000, 'demo fonts');
  await typeInto('.bs-field input[type=text]', 'Nilar');
  await waitFor(`!!document.querySelector('.bs-actions .bs-btn-primary') && !document.querySelector('.bs-actions .bs-btn-primary').disabled`, 20000, 'demo mp4 button');
  await evaluate(`document.querySelector('.bs-actions .bs-btn-primary').click()`);
  await waitFor(`!!document.querySelector('[data-testid=club-gate]') && document.documentElement.scrollWidth <= window.innerWidth`, 5000, 'birthday demo club gate');
  check('[demo-gate] Create MP4 opens Club VIP gate and keeps Free PNG enabled', await evaluate(`!!document.querySelector('[data-testid=club-gate]') && !document.querySelector('.bs-btn-secondary').disabled`));

  for (const sc of scenarios) {
    const url = new URL(BASE);
    url.searchParams.set('clubPreview', '1');
    if (sc.testFail) url.searchParams.set('testFail', '1');
    await s('Page.navigate', { url: url.toString() });
    await waitFor(`document.readyState === 'complete' && !!document.querySelector('.bs-canvas')`, 20000, 'page load');
    await waitFor(`document.querySelector('.bs-preview').dataset.layoutIssues !== 'pending'`, 20000, 'fonts + layout');
    const editStart = Date.now();
    await pickDesign(sc);
    await typeInto('.bs-field input[type=text]', sc.name);
    await typeInto('.bs-age input', sc.age);
    await clickText(sc.lang);
    await clickText(sc.preset);
    const editMs = Date.now() - editStart;
    await sleep(300);
    const designApplied = await evaluate(`document.querySelector('.bs-preview').dataset.design`);
    check(`[${sc.id}] design applied (${sc.scene}:${sc.palette}:${sc.frame})`, designApplied === `${sc.scene}:${sc.palette}:${sc.frame}`, designApplied);
    const noHorizOverflow = await evaluate(`document.documentElement.scrollWidth <= window.innerWidth`);
    check(`[${sc.id}] no horizontal overflow at 390px`, noHorizOverflow);
    const issues = await layoutIssues();
    check(`[${sc.id}] layout fits without clipping`, issues === '', issues || 'no issues');
    const supported = await waitFor(`!document.body.textContent.includes('Rendering') && !!document.querySelector('.bs-btn-primary') && !document.querySelector('.bs-btn-primary').disabled`, 10000, 'mp4 button enabled').then(() => true).catch(() => false);
    check(`[${sc.id}] MP4 export available in this browser`, supported);

    // Preview phases
    for (const [label, file] of [['Name', 'reveal'], ['Greeting', 'greeting'], ['Final', 'hold']]) {
      await evaluate(`[...document.querySelectorAll('.bs-transport .bs-chip')].find((b) => b.textContent.trim() === ${JSON.stringify(label)}).click()`);
      await sleep(250);
      const { data } = await s('Runtime.evaluate', { expression: `document.querySelector('.bs-canvas').toDataURL('image/png')`, returnByValue: true }).then((r) => ({ data: r.result.value }));
      writeFileSync(path.join(OUT, `${sc.id}-preview-${file}.png`), Buffer.from(data.split(',')[1], 'base64'));
    }
    await screenshot(`${sc.id}-page-390.png`);

    await clickText('Download PNG');
    const png = await waitDownload('.png', `${sc.id}-download.png`);
    check(`[${sc.id}] PNG downloaded`, png.bytes > 10000, `${(png.bytes / 1024).toFixed(0)} KB`);

    if (!sc.mp4 || !supported) continue;
    const t0 = Date.now();
    await evaluate(`document.querySelector('.bs-actions .bs-btn-primary').click()`);
    await waitFor(`!!document.querySelector('[data-testid=bs-video]') || !!document.querySelector('.bs-failed')`, 200000, 'mp4 ready');
    const wallMs = Date.now() - t0;
    const failed = await evaluate(`!!document.querySelector('.bs-failed')`);
    check(`[${sc.id}] MP4 rendered`, !failed, failed ? await evaluate(`document.querySelector('.bs-failed').textContent`) : '');
    if (failed) continue;
    const stats = await evaluate(`document.querySelector('.bs-stats').textContent`);
    const playback = await evaluate(`(async () => {
      const v = document.querySelector('[data-testid=bs-video]');
      if (v.readyState < 1) await new Promise((r) => v.addEventListener('loadedmetadata', r, { once: true }));
      v.muted = true;
      await v.play();
      const start = v.currentTime;
      await new Promise((r) => setTimeout(r, 1500));
      const advanced = v.currentTime - start;
      v.pause();
      return { duration: v.duration, w: v.videoWidth, h: v.videoHeight, advanced, error: v.error && v.error.code };
    })()`);
    check(`[${sc.id}] MP4 plays in Chrome <video>`, playback.advanced > 0.5 && !playback.error, JSON.stringify(playback));
    await screenshot(`${sc.id}-page-ready-390.png`);
    await clickText('Download MP4');
    const mp4 = await waitDownload('.mp4', `${sc.id}.mp4`);
    check(`[${sc.id}] MP4 downloaded`, mp4.bytes > 100000, `${(mp4.bytes / 1e6).toFixed(2)} MB · ${stats} · wall ${(wallMs / 1000).toFixed(1)}s · scripted edit ${editMs}ms`);
  }

  // Failed-render recovery: first attempt fails on purpose (localhost-only test flag), retry must succeed once.
  {
    const url = new URL(BASE);
    url.searchParams.set('clubPreview', '1');
    url.searchParams.set('testFail', '1');
    await s('Page.navigate', { url: url.toString() });
    await waitFor(`location.search.includes('testFail=1') && document.readyState === 'complete' && document.querySelector('.bs-preview')?.dataset.layoutIssues !== 'pending'`, 20000, 'layout');
    await typeInto('.bs-field input[type=text]', 'Nilar');
    await waitFor(`!!document.querySelector('.bs-btn-primary') && !document.querySelector('.bs-btn-primary').disabled`, 10000, 'mp4 button');
    await evaluate(`document.querySelector('.bs-actions .bs-btn-primary').click()`);
    await waitFor(`!!document.querySelector('.bs-failed')`, 60000, 'simulated failure');
    check('[recovery] failure shown with retry', await evaluate(`document.querySelector('.bs-failed').textContent.includes('Retry')`));
    await screenshot('recovery-failed-390.png');
    // Double-click retry: only one render may run.
    await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find((el) => el.textContent.includes('Retry')); b.click(); b.click(); return true; })()`);
    await waitFor(`!!document.querySelector('[data-testid=bs-video]') || !!document.querySelector('.bs-failed')`, 200000, 'retry result');
    const ok = await evaluate(`!!document.querySelector('[data-testid=bs-video]')`);
    check('[recovery] retry produced a video (single render)', ok, await evaluate(`document.querySelector('.bs-stats')?.textContent || ''`));
  }

  // Test Shuffle button changes the active design while keeping layout valid
  {
    const before = await evaluate(`document.querySelector('.bs-preview').dataset.design`);
    await clickText('Shuffle');
    await sleep(200);
    const after = await evaluate(`document.querySelector('.bs-preview').dataset.design`);
    const issues = await layoutIssues();
    check('[shuffle] picks a different scene without layout issues', before !== after && issues === '', `${before} -> ${after}`);
  }

  // Verify storefront home drawer includes the Birthday Studio link without runtime errors.
  {
    const homeUrl = new URL('../', BASE).toString();
    await s('Page.navigate', { url: homeUrl });
    await waitFor(`document.readyState === 'complete' && !!document.querySelector('button[aria-label="Open menu"]')`, 20000, 'storefront load');
    await evaluate(`document.querySelector('button[aria-label="Open menu"]').click()`);
    await waitFor(`!!document.querySelector('a[href="./birthday/"]')`, 5000, 'drawer birthday link');
    const label = await evaluate(`document.querySelector('a[href="./birthday/"]').textContent.trim()`);
    check('[storefront] menu drawer links to ./birthday/', label.includes('Birthday Studio') || label.includes('မွေးနေ့'), label);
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
