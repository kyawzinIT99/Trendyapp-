#!/usr/bin/env node
// Plays every English mission with real taps in the installed Google Chrome, then again with the internet cut off.
// Usage: node scripts/english-e2e.mjs http://127.0.0.1:4179/english/ /tmp/english
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DAYS, MISSIONS, nextStep, WEEKS } from '../src/english/missions.js';
import { wordsOf } from '../src/english/progress.js';
import { PACKS } from '../src/english/words.js';
import { QUICK } from '../src/english/quick.js';
import { STORIES } from '../src/english/stories.js';

const BASE = process.argv[2] || 'http://127.0.0.1:4179/english/', OUT = process.argv[3] || path.join(tmpdir(), 'english-e2e');
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let passed = 0, failed = 0;
const check = (name, ok, more = '') => { if (ok) passed += 1; else failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + more}`); };

async function browser(profile, more = []) {
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...more, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const root = await new Promise((yes, no) => { let b = ''; setTimeout(() => no(new Error('Chrome did not start')), 20000).unref(); proc.stderr.on('data', d => { b += d; const m = b.match(/listening on (ws:\S+)/); if (m) yes(m[1]); }); });
  const port = new URL(root).port;
  async function page(width, height, mobile = false) {
    const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise(r => { ws.onopen = r; });
    let id = 0; const wait = new Map(), errors = [];
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(d.params.entry.text + ' ' + (d.params.entry.url || '')); };
    const send = (method, params = {}) => new Promise((yes, no) => { const n = ++id; wait.set(n, d => d.error ? no(new Error(method + d.error.message)) : yes(d.result)); ws.send(JSON.stringify({ id: n, method, params })); });
    for (const d of ['Page', 'Runtime', 'Log']) await send(d + '.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    const run = async code => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
    const until = async (code, ms = 9000) => { const end = Date.now() + ms; while (Date.now() < end) { try { const v = await run(`(v=>v instanceof Node||v)(${code})`); if (v) return v; } catch { /* The page is changing. */ } await sleep(40); } return false; };
    const tap = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
    // A real tap: it fails if something covers the button.
    const press = async sel => {
      const p = await until(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e||e.disabled) return 0; e.scrollIntoView({block:'nearest'}); const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y); return e.contains(t)?[x,y]:0})()`, 4000);
      if (!p) throw new Error('Cannot tap ' + sel); await tap(...p);
    };
    const shot = async name => { await sleep(350); const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64')); };
    const go = async url => { await send('Page.navigate', { url }); return until(`document.querySelector('.em-list')&&document.fonts.status==='loaded'`, 15000); };
    return { run, until, press, tap, shot, go, errors, close: () => send('Page.close').catch(() => {}) };
  }
  const quit = async () => { const end = new Promise(r => proc.on('exit', r)); proc.kill('SIGTERM'); await Promise.race([end, sleep(5000)]); };
  return { page, quit };
}

async function playAll(b, tag, { width, height, mobile, missions, way = 0, wrongFirst = false, shots = false }) {
  const p = await b.page(width, height, mobile);
  try {
    for (const m of missions) {
      if (!await p.go(BASE + '?m=' + m.id)) throw new Error('page did not open');
      await p.press(`[data-testid="em-m-${m.id}"]`); await p.until(`document.querySelector('[data-testid=em-play]')`);
      let at = 0, bad = '';
      for (let n = 0; at !== null; n += 1) {
        const s = m.steps[at], art = `document.querySelector('.em-art.is-tap')`;
        await p.until(`document.querySelector('.em-panel h2')?.textContent.includes(${JSON.stringify(s.text || (s.k === 'talk' ? s.who : s.ask))})&&[...document.querySelectorAll('.em-play img')].every(i=>i.complete&&i.naturalWidth)`);
        const fit = await p.run(`(()=>{const e=document.documentElement; const st=document.querySelector('.em-stage'); return e.scrollWidth<=innerWidth+1&&st.scrollWidth<=st.clientWidth+1&&(()=>{const a=document.querySelector('.em-stage .em-art')?.getBoundingClientRect(),b=document.querySelector('.em-panel').getBoundingClientRect();return !a||a.bottom<=b.top+1||a.right<=b.left+1})()})()`);
        if (!fit) bad += ` ${at}:does not fit`;
        if (shots) await p.shot(`${tag}-${m.id}-${String(n).padStart(2, '0')}`);
        let to;
        if (s.k === 'tap' || s.k === 'paint') {
          await p.run(`${art}.scrollIntoView({block:'nearest'})`);
          if (s.k === 'paint') { await p.until(`${art}.dataset.ready==='true'`); await p.press(`.em-pots [aria-label=${s.colour}]`); }
          const [x, y] = s.k === 'paint' ? s.spots[0].at : s.spot;
          const [px, py, hx, hy] = await p.run(`(()=>{const r=${art}.getBoundingClientRect(); return [r.x+r.width*${x},r.y+r.height*${y},r.x+r.width*.93,r.y+r.height*.05]})()`);
          if (wrongFirst) { await p.tap(hx, hy); if (!await p.until(`document.querySelector('.em-note:not(.is-good)')`, 2000)) bad += ` ${at}:wrong tap was silent`; }
          await p.tap(px, py);
        } else if (s.k === 'pick' || s.k === 'talk') {
          if (wrongFirst) { await p.press(`:is(.em-options,.em-pics) button:not([data-right])`); if (!await p.until(`document.querySelector('.em-note:not(.is-good)')&&!document.querySelector('[data-testid=em-next]')`, 2000)) bad += ` ${at}:wrong answer accepted`; }
          await p.press(`:is(.em-options,.em-pics) [data-right]`);
        } else if (s.k === 'go') { to = s.options[way % s.options.length][1]; await p.press(`.em-options button:nth-child(${way % s.options.length + 1})`); }
        else if (s.k === 'build') for (const w of wordsOf(s.answer)) { const i = await p.run(`[...document.querySelectorAll('.em-tiles button')].findIndex(b=>!b.disabled&&b.textContent===${JSON.stringify(w)})+1`); await p.press(`.em-tiles button:nth-child(${i})`); await sleep(30); }
        else if (s.k === 'say') await p.press('[data-testid=em-said]');
        if (s.k !== 'go' && s.k !== 'say') { if (shots && ['paint', 'build'].includes(s.k)) await p.shot(`${tag}-${m.id}-${String(n).padStart(2, '0')}-done`); await p.press('[data-testid=em-next]'); }
        at = nextStep(m, at, to); await sleep(30);
      }
      const end = await p.until(`document.querySelector('.em-panel h2')?.textContent==='Mission complete!'`, 3000);
      if (shots) await p.shot(`${tag}-${m.id}-end`);
      const saved = await p.run(`JSON.parse(localStorage.getItem('trendy:english:v1')||'{}').done?.includes(${JSON.stringify(m.id)})`);
      check(`${tag}: ${m.title}`, end && saved && !bad, bad || 'did not finish');
    }
    check(`${tag}: no errors on the page`, !p.errors.length, p.errors.slice(0, 3).join(' | '));
  } catch (e) { check(`${tag}: finished`, false, e.message + ' ' + p.errors.slice(0, 2)); await p.shot(tag + '-stopped').catch(() => {}); }
  await p.close();
}

// The three quick games of each age, with a wrong answer first in every one.
async function playQuick(b, tag, { width, height, mobile, ages, shots = false, shared = false }) {
  const p = await b.page(width, height, mobile), bad = [], n = sel => p.until(`document.querySelector('${sel}')`, 5000);
  const fits = async at => { if (!await p.run(`(()=>{const e=document.documentElement,s=document.querySelector('.em-stage');return e.scrollWidth<=innerWidth+1&&(!s||s.scrollWidth<=s.clientWidth+1)&&[...document.querySelectorAll('.em-play button, .em-packs button, .em-packs strong')].every(b=>b.scrollWidth<=b.clientWidth+1)})()`)) bad.push(at + ' does not fit'); };
  try {
    for (const age of ages) {
      await p.go(BASE + '?age=' + age); await p.press(`[data-testid=em-${age}]`); await fits(age);
      { const story = STORIES[age]; await p.press('[data-testid=em-q-story]'); await n('[data-testid=em-story]');
        for (let i = 0; i < 4; i += 1) { await p.until(`[...document.querySelectorAll('.em-play img')].every(x=>x.complete&&x.naturalWidth)&&document.querySelector('.em-panel h2').textContent===${JSON.stringify(story.scenes[i].text)}`); await fits('story ' + i); if (shots && i === 3) await p.shot(`${tag}-${age}-story`); await p.press('[data-testid=em-next]'); }
        await p.press('.em-order [data-at="3"]'); if (await p.run(`!!document.querySelector('.em-order .is-right')`)) bad.push('the story order took a wrong picture'); for (let i = 0; i < 4; i += 1) { await p.press(`.em-order [data-at="${i}"]`); await fits('order'); if (shots && i === 1) await p.shot(`${tag}-${age}-order`); } await p.press('[data-testid=em-next]');
        for (const q of story.asks) { await p.until(`document.querySelector('.em-panel h2').textContent===${JSON.stringify(q.ask)}`); await p.press('.em-game :is(.em-pics, .em-options) button:not([data-right])'); if (await p.run(`!!document.querySelector('[data-testid=em-next]')`)) bad.push('the story took a wrong answer'); await fits('question'); if (shots && q === story.asks[0]) await p.shot(`${tag}-${age}-ask`); await p.press('.em-game [data-right]'); await p.press('[data-testid=em-next]'); }
        if (!await n('[data-testid=em-home]')) bad.push('the story did not finish'); await p.press('[data-testid=em-home]'); await p.until(`!document.querySelector('.em-play')`); }
      for (const g of QUICK[age]) {
        await p.press(`[data-testid=em-q-${g.id}]`); await n('[data-testid=em-quick]');
        for (let i = 0; i < 6; i += 1) {
          await p.until(`!document.querySelector('[data-testid=em-next]')&&[...document.querySelectorAll('.em-play img')].every(x=>x.complete&&x.naturalWidth)`); await fits(`${age} ${g.id} ${i}`); if (shots && !i) await p.shot(`${tag}-${age}-${g.id}`);
          const young = g.id === 'say' && age === 'a5';
          if (!young) { await p.press('.em-play .em-panel :is(.em-yesno, .em-pics, .em-fix, .em-options) button:not([data-right])'); if (await p.run(`!!document.querySelector('[data-testid=em-next], [data-testid=em-said]')`)) bad.push(g.id + ' took a wrong answer'); await p.press('.em-play .em-panel [data-right]'); }
          if (g.id === 'say') { await p.press('[data-testid=em-said]'); }
          if (!await n('[data-testid=em-next]')) bad.push(g.id + ' stuck'); await fits(`${age} ${g.id} ${i} answer`); if (shots && !i) await p.shot(`${tag}-${age}-${g.id}-right`);
          await p.press('[data-testid=em-next]');
        }
        if (!await n('[data-testid=em-home]')) bad.push(g.id + ' did not finish'); await p.press('[data-testid=em-home]'); await p.until(`!document.querySelector('.em-play')`);
      }
      if (!shared && (await p.run(`JSON.parse(localStorage.getItem('trendy:english:v1')).games['quick-${age}'].length`)) !== 4) bad.push(age + ' was not kept');
    }
    check(`${tag}: quick games for ${ages.join(', ')}`, !bad.length, bad.join('; ')); check(`${tag}: no errors in the quick games`, !p.errors.length, p.errors.slice(0, 3).join(' | '));
  } catch (e) { check(`${tag}: quick games finished`, false, e.message + ' ' + bad + p.errors.slice(0, 2)); await p.shot(tag + '-stopped').catch(() => {}); }
  await p.close();
}
// Every word game of the sets, wrong answers first, then a week for the youngest: each day is one picture.
async function playGames(b, tag, { width, height, mobile, packs, shots = false, week = false, shared = false }) {
  const p = await b.page(width, height, mobile), n = sel => p.until(`document.querySelector('${sel}')`, 5000), heading = t => p.until(`document.querySelector('.em-panel h2')?.textContent===${JSON.stringify(t)}`, 5000), bad = [];
  const fits = async at => { if (!await p.run(`(()=>{const e=document.documentElement,s=document.querySelector('.em-stage');return e.scrollWidth<=innerWidth+1&&(!s||s.scrollWidth<=s.clientWidth+1)&&[...document.querySelectorAll('.em-play button')].every(b=>b.scrollWidth<=b.clientWidth+1)&&(!document.querySelector('.em-play')||getComputedStyle(document.querySelector('.em-play')).backgroundColor!=='rgba(0, 0, 0, 0)')&&[...document.querySelectorAll('.em-words-board b')].every(x=>{const g=document.createRange();g.selectNodeContents(x);return g.getBoundingClientRect().width<=x.clientWidth-4})&&[...document.querySelectorAll('.em > h2, .em > p')].every(x=>x.getBoundingClientRect().left>=12)})()`)) bad.push(at + ' does not fit'); };
  try {
    await p.go(BASE); await fits('home');
    for (const pack of packs) {
      await p.press(`[data-testid=em-p-${pack.id}]`); await n('.em-board'); await p.until(`[...document.querySelectorAll('.em-play img')].every(i=>i.complete&&i.naturalWidth)`); await p.press(`[data-say="${pack.words[0].word}"]`); await fits(pack.id); if (shots) await p.shot(`${tag}-${pack.id}-board`);
      const start = async g => { await p.press(`[data-testid=em-g-${g}]`); await n('.em-game'); await p.until(`[...document.querySelectorAll('.em-play img')].every(i=>i.complete&&i.naturalWidth)`); await fits(g); if (shots && pack === packs[0]) await p.shot(`${tag}-${g}`); }, finish = async g => { if (!await heading('You did it!')) bad.push(g + ' did not finish'); await p.press('[data-testid=em-board]'); await n('.em-board'); };
      for (const g of ['listen', 'riddle']) { await start(g); for (let i = 0; i < 6; i += 1) { if (i === 0) { await p.press('.is-four button:not([data-right])'); if (await p.run(`!!document.querySelector('[data-testid=em-next]')`)) bad.push(g + ' took a wrong answer'); } await p.press('.is-four [data-right]'); await p.press('[data-testid=em-next]'); await sleep(40); } await finish(g); }
      await start('pairs'); for (const w of pack.words) { const cards = await p.run(`(()=>{return [...document.querySelectorAll('.em-cards button')].map((b,i)=>b.dataset.word===${JSON.stringify(w.word)}?i+1:0).filter(Boolean)})()`);
        for (const c of cards) await p.press(`.em-cards button:nth-child(${c})`); if (shots && pack === packs[0] && w === pack.words[2]) await p.shot(`${tag}-pairs-open`); await p.until(`document.querySelectorAll('.em-cards .is-right').length>=${(pack.words.indexOf(w) + 1) * 2}||!document.querySelector('.em-cards')`, 3000); } await finish('pairs');
      await start('spell'); for (let i = 0; i < 4; i += 1) { const word = await p.run(`(()=>{const u=document.querySelector('.is-spell .em-art img').src;return u.split('/').pop().replace('.webp','')})()`), w = pack.words.find(x => x.art === word); for (const c of w.word.replace(' ', '')) { await p.press(`.em-letters [data-letter="${c}"]:not(:disabled)`); await sleep(25); } await p.press('[data-testid=em-next]'); await sleep(60); } await finish('spell');
      await start('jigsaw'); for (let i = 0; i < 2; i += 1) { for (let to = 0; to < 9; to += 1) { const from = await p.run(`[...document.querySelectorAll('.em-jigsaw button')].findIndex(b=>+b.dataset.piece===${to})`); if (from !== to) { await p.press(`.em-jigsaw button:nth-child(${from + 1})`); await p.press(`.em-jigsaw button:nth-child(${to + 1})`); await sleep(25); } } if (shots && pack === packs[0] && !i) await p.shot(`${tag}-jigsaw-whole`); await p.press('.em-options [data-right]'); await p.press('[data-testid=em-next]'); await sleep(60); } await finish('jigsaw');
      await start('search'); for (const w of pack.words) { const word = w.word.replace(' ', ''), ends = await p.run(`(()=>{const g=[...document.querySelectorAll('.em-grid button')].map(b=>b.textContent),w=${JSON.stringify(word)};for(let c=0;c<100;c++)for(const d of [1,10]){const e=c+d*(w.length-1);if(e<100&&(d===10||Math.floor(c/10)===Math.floor(e/10))&&[...w].every((l,n)=>g[c+d*n]===l))return [c,e]}})()`);
        if (w === pack.words[0]) { await p.press(`.em-grid [data-c="${ends[0]}"]`); await p.press(`.em-grid [data-c="${ends[0] + (ends[0] % 10 < 9 ? 1 : -1)}"]`); if (await p.run(`!!document.querySelector('.em-find .is-right')`)) bad.push('search took a wrong word'); }
        for (const c of ends) await p.press(`.em-grid [data-c="${c}"]`); await sleep(25); if (shots && pack === packs[0] && w === pack.words[2]) await p.shot(`${tag}-search`); } await p.press('[data-testid=em-next]'); await finish('search');
      if (!shared && (await p.run(`JSON.parse(localStorage.getItem('trendy:english:v1')).games.${pack.id}.length`)) !== 6) bad.push(pack.id + ' was not kept'); await p.press('.em-close'); await p.until(`!document.querySelector('.em-play')`);
    }
    check(`${tag}: word games ${packs.map(x => x.name).join(', ')}`, !bad.length, bad.join('; ')); bad.length = 0;
    if (week) {
      await p.press('[data-testid=em-a5]');
      const day = async d => { await p.run(`(()=>{const k='trendy:english:v1',v=JSON.parse(localStorage.getItem(k));v.plan.a5={d:${d},on:'2020-01-01'};v.done=[...new Set([...v.done,'red-boat','three-balloons'])];localStorage.setItem(k,JSON.stringify(v))})()`); await p.go(BASE + '?age=a5'); }, d = () => p.run(`JSON.parse(localStorage.getItem('trendy:english:v1')).plan.a5.d`);
      if (shots) await p.shot(`${tag}-week-1`);
      for (const at of [1, 3, 6, 8, 10, 13]) { await day(at); await p.press('[data-testid=em-today]'); await n('[data-testid=em-challenge]'); for (let i = 0; i < 3; i += 1) { await fits('day ' + at); if (shots && at === 6 && !i) await p.shot(`${tag}-act`); await p.press(i ? '[data-testid=em-did]' : '.em-stage .em-light'); if (shots && at === 6 && !i) { await sleep(900); await p.shot(`${tag}-act-lit`); } await p.press('[data-testid=em-next]'); await sleep(60); } await p.press('[data-testid=em-home]'); if (await d() !== at + 1) bad.push('day ' + (at + 1) + ' was not ticked'); if (at < 13 && !await p.until(`document.querySelector('.em-week').textContent.includes('opens tomorrow')&&!document.querySelector('.em-week .em-main')`, 2000)) bad.push('a second day opened'); if (shots && (at === 3 || at === 6)) await p.shot(`${tag}-week-${at + 1}`); }
      if (!await p.until(`document.querySelector('.em-week p').textContent.startsWith('Week 2 is in colour! Day 15 opens tomorrow.')`, 2000)) bad.push('week 2 did not end');
      await day(5); await p.press('[data-testid=em-today]'); await n('[data-testid=em-remember]'); while (!await p.run(`!!document.querySelector('[data-testid=em-home]')`)) { await p.press('.em-options [data-right]'); await p.press('[data-testid=em-next]'); await sleep(50); } if (await d() !== 6) bad.push('Remember day was not ticked');
      await day(9); await p.press('[data-testid=em-today]'); await n('[data-testid=em-story]'); for (let i = 0; i < 4; i += 1) { await p.until(`document.querySelector('.em-panel h2').textContent===${JSON.stringify(STORIES.a5.scenes[i].text)}`); await p.press('[data-testid=em-next]'); } for (let i = 0; i < 4; i += 1) await p.press(`.em-order [data-at="${i}"]`); await p.press('[data-testid=em-next]'); for (const q of STORIES.a5.asks) { await p.until(`document.querySelector('.em-panel h2').textContent===${JSON.stringify(q.ask)}`); await p.press('.em-game [data-right]'); await p.press('[data-testid=em-next]'); } await p.press('[data-testid=em-home]'); if (await d() !== 10) bad.push('Story day was not ticked');
      await day(0); await p.press('[data-testid=em-today]'); if (!await n('[data-testid=em-tap]')) bad.push('day 1 did not start the mission'); 
      check(`${tag}: the first two weeks`, !bad.length, bad.join('; '));
    }
    check(`${tag}: no errors in the games`, !p.errors.length, p.errors.slice(0, 3).join(' | '));
  } catch (e) { check(`${tag}: games finished`, false, e.message + ' ' + bad + p.errors.slice(0, 2)); await p.shot(tag + '-stopped').catch(() => {}); }
  await p.close();
}

// Every day of weeks 3 to 13 that is not a mission, started from the day picture, with a wrong answer first. Each one must tick the day.
async function playDays(b, tag, { width, height, mobile, age, from, to, shots = false }) {
  const p = await b.page(width, height, mobile), bad = [], n = sel => p.until(`document.querySelector(${JSON.stringify(sel)})`, 5000), ready = `[...document.querySelectorAll('.em-play img')].every(x=>x.complete&&x.naturalWidth)`;
  const fits = async at => { if (!await p.run(`(()=>{const e=document.documentElement,s=document.querySelector('.em-stage');return e.scrollWidth<=innerWidth+1&&(!s||s.scrollWidth<=s.clientWidth+1)&&[...document.querySelectorAll('.em-play button, .em-week li, .em-week h2')].every(b=>b.scrollWidth<=b.clientWidth+1)})()`)) bad.push(at + ' does not fit'); };
  const next = () => p.press('[data-testid=em-next]'), first = {};
  try {
    await p.go(BASE + '?age=' + age);
    for (let at = from; at < to; at += 1) {
      const day = DAYS[age][at], kind = day.quick?.id || day.game || (day.tale ? 'story' : day.acts ? 'acts' : day.remember ? 'remember' : 'mission'), where = `day ${at + 1} ${kind}`, look = shots && !first[kind]; first[kind] = true;
      await p.run(`localStorage.setItem('trendy:english:v1',JSON.stringify({done:${JSON.stringify(MISSIONS.filter(m => m.age === age).slice(0, 6).map(m => m.id))},box:{},age:'${age}',plan:{${age}:{d:${at},on:'2020-01-01'}},games:{}}))`); await p.go(BASE + '?age=' + age);
      if (!await p.run(`document.querySelector('.em-week h2').textContent.startsWith('Day ${at + 1}: ')&&document.querySelector('[data-testid=em-week-name]').textContent==='Week ${Math.floor(at / 7) + 1} of 13: '+${JSON.stringify(WEEKS[age][Math.floor(at / 7)])}&&document.querySelectorAll('.em-week li').length===7&&document.querySelectorAll('.em-week li.is-lit').length===${at % 7}`)) bad.push(where + ' is shown wrong');
      await fits(where + ' card'); await p.press('[data-testid=em-today]');
      if (day.mission) { if (!await n('[data-testid=em-play]')) bad.push(where + ' did not open'); continue; }
      if (day.acts) { await n('[data-testid=em-challenge]'); for (const a of day.acts) { await p.until(`document.querySelector('.em-panel h2')?.textContent===${JSON.stringify(a[1])}&&${ready}`); await fits(where); if (look && a === day.acts[0]) await p.shot(`${tag}-${kind}`); await p.press('[data-testid=em-did]'); await next(); await sleep(30); } }
      else if (day.remember) { await n('[data-testid=em-remember]'); while (!await p.run(`!!document.querySelector('[data-testid=em-home]')`)) { await fits(where); await p.press('.em-options [data-right]'); await next(); await sleep(50); } }
      else if (day.tale) {
        await n('[data-testid=em-story]');
        for (const c of day.tale.scenes) { await p.until(`document.querySelector('.em-panel h2').textContent===${JSON.stringify(c.text)}&&${ready}`); await fits(where); if (look && c === day.tale.scenes[1]) await p.shot(`${tag}-${kind}`); await next(); }
        for (let i = 0; i < 4; i += 1) { await p.press(`.em-order [data-at="${i}"]`); await fits(where + ' order'); } await next();
        for (const q of day.tale.asks) { await p.until(`document.querySelector('.em-panel h2').textContent===${JSON.stringify(q.ask)}&&${ready}`); await p.press('.em-game :is(.em-pics, .em-options) button:not([data-right])'); if (await p.run(`!!document.querySelector('[data-testid=em-next]')`)) bad.push(where + ' took a wrong answer'); await fits(where + ' question'); await p.press('.em-game [data-right]'); await next(); }
      } else if (day.quick) {
        await n('[data-testid=em-quick]');
        for (let i = 0; i < 6; i += 1) {
          await p.until(`!document.querySelector('[data-testid=em-next]')&&${ready}`); await fits(where + ' ' + i); if (look && !i) await p.shot(`${tag}-${kind}`);
          if (kind !== 'say' || age !== 'a5') { await p.press('.em-play .em-panel :is(.em-yesno, .em-pics, .em-fix, .em-options) button:not([data-right])'); if (await p.run(`!!document.querySelector('[data-testid=em-next], [data-testid=em-said]')`)) bad.push(where + ' took a wrong answer'); if (look && !i) await p.shot(`${tag}-${kind}-wrong`); await p.press('.em-play .em-panel [data-right]'); }
          if (kind === 'say') await p.press('[data-testid=em-said]');
          await n('[data-testid=em-next]'); await fits(where + ' answer'); if (look && !i) await p.shot(`${tag}-${kind}-right`); await next();
        }
      } else {
        const pack = PACKS.find(k => k.id === day.pack); await n('.em-game'); await p.until(ready); await fits(where); if (look) await p.shot(`${tag}-${kind}`);
        if (kind === 'listen' || kind === 'riddle') for (let i = 0; i < 6; i += 1) { await p.press('.is-four [data-right]'); await next(); await sleep(40); }
        else if (kind === 'pairs') for (const w of pack.words) { const cards = await p.run(`[...document.querySelectorAll('.em-cards button')].map((b,i)=>b.dataset.word===${JSON.stringify(w.word)}?i+1:0).filter(Boolean)`); for (const c of cards) await p.press(`.em-cards button:nth-child(${c})`); await p.until(`document.querySelectorAll('.em-cards .is-right').length>=${(pack.words.indexOf(w) + 1) * 2}||!document.querySelector('.em-cards')`, 3000); }
        else if (kind === 'spell') for (let i = 0; i < 4; i += 1) { const art = await p.run(`document.querySelector('.is-spell .em-art img').src.split('/').pop().replace('.webp','')`), w = pack.words.find(x => x.art === art); for (const c of w.word.replace(' ', '')) { await p.press(`.em-letters [data-letter="${c}"]:not(:disabled)`); await sleep(25); } await next(); await sleep(60); }
        else if (kind === 'jigsaw') for (let i = 0; i < 2; i += 1) { for (let t = 0; t < 9; t += 1) { const f = await p.run(`[...document.querySelectorAll('.em-jigsaw button')].findIndex(b=>+b.dataset.piece===${t})`); if (f !== t) { await p.press(`.em-jigsaw button:nth-child(${f + 1})`); await p.press(`.em-jigsaw button:nth-child(${t + 1})`); await sleep(25); } } await p.press('.em-options [data-right]'); await next(); await sleep(60); }
        else { for (const w of pack.words) { const word = w.word.replace(' ', ''), ends = await p.run(`(()=>{const g=[...document.querySelectorAll('.em-grid button')].map(b=>b.textContent),w=${JSON.stringify(word)};for(let c=0;c<100;c++)for(const d of [1,10]){const e=c+d*(w.length-1);if(e<100&&(d===10||Math.floor(c/10)===Math.floor(e/10))&&[...w].every((l,n)=>g[c+d*n]===l))return [c,e]}})()`); for (const c of ends) await p.press(`.em-grid [data-c="${c}"]`); await sleep(25); } await next(); }
        if (!await n('[data-testid=em-board]')) bad.push(where + ' did not finish');
      }
      if (!await p.until(`JSON.parse(localStorage.getItem('trendy:english:v1')).plan.${age}.d===${at + 1}`, 2500)) bad.push(where + ' was not ticked');
      if (at === 90 && !await p.until(`document.querySelector('.em-week h2').textContent==='You finished all three months!'&&!!document.querySelector('[data-testid=em-week-again]')`, 2500)) bad.push('the end of three months is wrong');
      if (shots && at === 90) { await p.run(`document.querySelector('.em-play .em-close').click()`); await p.shot(`${tag}-over`); }
    }
    check(`${tag}: days ${from + 1} to ${to} for ${age}`, !bad.length, bad.slice(0, 8).join('; ')); check(`${tag}: no errors in those days`, !p.errors.length, p.errors.slice(0, 3).join(' | '));
  } catch (e) { check(`${tag}: days finished`, false, e.message + ' ' + bad + p.errors.slice(0, 2)); await p.shot(tag + '-stopped').catch(() => {}); }
  await p.close();
}
async function alone(play, tag, more, from = '', flags = []) { const dir = mkdtempSync(path.join(tmpdir(), 'english-chrome-')); if (from) cpSync(from, dir, { recursive: true, filter: f => !/Singleton/.test(f) }); const own = await browser(dir, flags); try { await play(own, tag, more); } finally { await own.quit(); rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } }

// --days plays the days of the three-month plan; without it, everything else is played.
if (process.argv.includes('--days')) {
  const shots = process.argv.includes('--shots'), far = /^https:/.test(BASE), warm = mkdtempSync(path.join(tmpdir(), 'english-chrome-'));
  if (far) { const one = await browser(warm), p = await one.page(375, 700, true); await p.go(BASE); check('one visit keeps everything', await p.until(`document.querySelector('[data-testid=em-offline]')`, 100000)); await p.close(); await one.quit(); }
  await Promise.all(Object.keys(DAYS).flatMap((age, i) => [[14, 40], [40, 66], [66, 91]].map(([from, to], k) => alone(playDays, `${age}-${k + 1}`, { ...((i + k) % 2 ? { width: 1280, height: 800 } : { width: 375, height: 700, mobile: true }), age, from, to, shots }, far ? warm : ''))));
  rmSync(warm, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  console.log(`${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
}

const profile = mkdtempSync(path.join(tmpdir(), 'english-chrome-')), first = process.argv.includes('--shots');
let b = await browser(profile);
// On the real site one visit keeps the page and every browser starts from that copy: many empty browsers at once are turned away by the host.
const far = /^https:/.test(BASE);
if (far) { const p = await b.page(375, 700, true); await p.go(BASE); check('one visit keeps everything', await p.until(`document.querySelector('[data-testid=em-offline]')`, 100000)); await p.close(); await b.quit(); }
const start = far ? profile + '-kept' : '';
if (far) { cpSync(profile, start, { recursive: true, filter: f => !/Singleton/.test(f) }); b = await browser(profile); }
try {
  const wide = { width: 1280, height: 800 }, phone = { width: 375, height: 700, mobile: true };
  // Each of these has its own storage, like another child's device, so they can run beside the missions.
  const games = Promise.all([
    ['games-phone', { ...phone, packs: PACKS.slice(4, 6), week: true }], ['games-phone-2', { ...phone, packs: [...PACKS.slice(0, 2), ...PACKS.slice(6)] }],
    ['games-computer', { ...wide, packs: PACKS.slice(2, 5) }], ['games-computer-2', { ...wide, packs: PACKS.slice(5) }], ['quick-phone', { ...phone, ages: Object.keys(QUICK) }], ['quick-computer', { ...wide, ages: Object.keys(QUICK) }],
  ].map(([tag, more]) => alone(more.ages ? playQuick : playGames, tag, { ...more, shots: first }, start)));
  games.catch(() => {});
  await Promise.all([
    ...[0, 1, 2, 3].flatMap(k => { const missions = MISSIONS.slice(k * 16, k * 16 + 16); return [alone(playAll, 'computer-' + (k + 1), { ...wide, missions, shots: first }, start), (k ? (tag, more) => alone(playAll, tag, more, start) : (...a) => playAll(b, ...a))('phone-' + (k + 1), { ...phone, missions, way: 1, wrongFirst: true, shots: first })]; }),
  ]);
  const p = await b.page(375, 700, true); await p.go(BASE);
  for (const a of ['a5', 'a8', 'a11', 'a14']) { await p.press(`[data-testid=em-${a}]`); if (await p.run('document.documentElement.scrollWidth>innerWidth')) check('phone page fits ' + a, false); }
  await p.shot('home-phone');
  await p.press('[data-testid=em-again]'); for (let i = 0; i < 6; i += 1) { if (i === 0) { await p.press('.em-options button:not([data-right])'); } await p.press('.em-options [data-right]'); await p.press('[data-testid=em-next]'); await sleep(40); }
  check('the Remember round counts first tries', await p.until(`document.querySelector('.em-panel h2').textContent==='5 of 6 right first time'`)); await p.press('[data-testid=em-home]');
  check('it says when it works without internet', await p.until(`document.querySelector('[data-testid=em-offline]')`, 90000), await p.run(`(async()=>{const c=await caches.open('trendy-english');const k=(await c.keys()).map(r=>r.url);return k.length+' kept, missing '+performance.getEntriesByType('resource').map(r=>r.name).filter(u=>!k.includes(u)).slice(0,5)})()`)); await p.close();
  const q = await b.page(1280, 860); await q.go(BASE + '?age=a8'); await q.shot('home-computer'); await q.close();
  await games;
  await b.quit();
  // A new browser that cannot reach anything at all, with the same storage: only what was kept can answer.
  const cut = ['--proxy-server=127.0.0.1:9', '--proxy-bypass-list=<-loopback>'];
  b = await browser(profile, cut);
  const o = await b.page(375, 700, true); check('the internet is really off', await o.run(`fetch('https://trendyshop.app/').then(()=>false,()=>true)`)); await o.close();
  await b.quit();
  await Promise.all([...[0, 1, 2, 3].map(k => alone(playAll, 'offline-' + (k + 1), { ...phone, missions: MISSIONS.slice(k * 16, k * 16 + 16), way: k % 2 }, profile, cut)), alone(playGames, 'offline-games', { ...phone, packs: PACKS.slice(3, 6), shared: true }, profile, cut), alone(playQuick, 'offline-quick', { ...phone, ages: Object.keys(QUICK), shared: true }, profile, cut), ...Object.keys(DAYS).map(age => alone(playDays, 'offline-' + age, { ...phone, age, from: 77, to: 91 }, profile, cut))]);
  b = await browser(profile, cut);
  const s = await b.page(375, 700, true); await s.go(BASE);
  check('offline: Pip’s voice plays from the device', await s.run(`(async()=>{const c=await caches.open('trendy-english'),k=(await c.keys()).map(r=>r.url);let ok=0;for(const u of k.filter(u=>u.endsWith('.mp3'))){const a=await new OfflineAudioContext(1,44100,44100).decodeAudioData(await (await fetch(u)).arrayBuffer());if(a.duration>.5)ok++}return ok>=180&&k.filter(u=>u.endsWith('.bin')).length})()`) === 44); await s.close();
} finally { await b.quit(); if (start) rmSync(start, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
console.log(`${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
