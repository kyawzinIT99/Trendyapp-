import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LIMITS,
  PRESET_GREETINGS,
  STAGE,
  TIMELINE,
  buildModel,
  graphemeCount,
  presetText,
  validateInput,
} from './template.js';
import { FRAMES, PALETTES, SCENES, hashSeed, resolveStyle } from './themes.js';
import { PNG_TIME, computeLayout, drawFrame, loadFonts } from './renderer.js';
import { canExportMp4, exportMp4 } from './encoder.js';

const PHASES = [
  { id: 'reveal', t: 2.6, my: 'နာမည်', en: 'Name' },
  { id: 'greeting', t: 12, my: 'ဆုတောင်းစာ', en: 'Greeting' },
  { id: 'hold', t: PNG_TIME, my: 'အဆုံး', en: 'Final' },
];
const LANG_OPTIONS = [
  { id: 'my', label: 'မြန်မာ' },
  { id: 'en', label: 'English' },
  { id: 'both', label: 'နှစ်မျိုးလုံး · Both' },
];
const ERROR_TEXT = {
  required: 'နာမည် ထည့်ပါ · Please enter a name',
  too_long: 'စာလုံးရေ များနေပါတယ် · Too long',
  too_many_lines: `စာကြောင်း ${LIMITS.greetingMaxLines} ကြောင်းအထိသာ · Up to ${LIMITS.greetingMaxLines} lines`,
  invalid_age: `အသက် ${LIMITS.ageMin}–${LIMITS.ageMax} · Age ${LIMITS.ageMin}–${LIMITS.ageMax}`,
};

const isLocalHost = () => ['localhost', '127.0.0.1'].includes(window.location.hostname);

function fileSlug(name) {
  const ascii = name.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  return ascii ? `birthday-${ascii.slice(0, 24)}` : 'birthday-card';
}

function formatBytes(bytes) {
  return bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.round(bytes / 1e3)} KB`;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

async function shareFile(blob, filename, title) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title });
    return true;
  }
  return false;
}

export default function BirthdayStudio() {
  const [sceneId, setSceneId] = useState(SCENES[0].id);
  const [paletteId, setPaletteId] = useState(PALETTES[0].id);
  const [frameId, setFrameId] = useState(FRAMES[0].id);
  const [photo, setPhoto] = useState(null); // { url, img }
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [language, setLanguage] = useState('my');
  const [presetId, setPresetId] = useState(PRESET_GREETINGS[0].id);
  const [greeting, setGreeting] = useState(presetText(PRESET_GREETINGS[0], 'my'));
  const [fontsReady, setFontsReady] = useState(false);
  const [fontError, setFontError] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState('reveal');
  const [mp4Support, setMp4Support] = useState(null);
  const [exportState, setExportState] = useState({ status: 'idle' });
  const [pngBusy, setPngBusy] = useState(false);

  const canvasRef = useRef(null);
  const photoInputRef = useRef(null);
  const clockRef = useRef({ start: performance.now(), pausedAt: 0 });
  const exportingRef = useRef(false);
  const abortRef = useRef(null);
  const testFailUsedRef = useRef(false);
  const videoUrlRef = useRef(null);
  const photoUrlRef = useRef(null);

  useEffect(() => {
    loadFonts().then(() => setFontsReady(true)).catch(() => setFontError(true));
    canExportMp4().then(setMp4Support);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setPlaying(false);
      clockRef.current.pausedAt = PNG_TIME;
      setPhase('hold');
    }
  }, []);

  useEffect(() => () => {
    if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
  }, []);

  const input = { templateId: sceneId, paletteId, frameId, name, age, language, greeting };
  const validation = validateInput(input);
  const fieldErrors = validation.errors;

  const style = useMemo(() => resolveStyle({ sceneId, paletteId, frameId }), [sceneId, paletteId, frameId]);

  // Preview uses a placeholder name until one is typed; exports require a valid entry.
  const previewValue = useMemo(() => {
    const v = validateInput({ ...input, name: name.trim() ? name : (language === 'en' ? 'Your Star' : 'ချစ်ရတဲ့ သားသမီး') });
    return v.ok ? v.value : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneId, paletteId, frameId, name, age, language, greeting]);

  const seed = useMemo(() => hashSeed(`${sceneId}|${previewValue?.name || 'trendy'}`), [sceneId, previewValue?.name]);

  const layout = useMemo(() => {
    if (!fontsReady || !previewValue) return null;
    const scratch = document.createElement('canvas');
    scratch.width = STAGE.width;
    scratch.height = STAGE.height;
    return computeLayout(scratch.getContext('2d'), buildModel(previewValue), style, Boolean(photo?.img));
  }, [fontsReady, previewValue, style, photo]);

  const renderOpts = useMemo(() => ({ style, seed, photoImg: photo?.img || null }), [style, seed, photo]);

  const currentTime = useCallback(() => {
    const c = clockRef.current;
    if (!playing) return c.pausedAt;
    return ((performance.now() - c.start) / 1000) % TIMELINE.duration;
  }, [playing]);

  // Live preview loop (~30 fps).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !layout) return undefined;
    const ctx = canvas.getContext('2d', { alpha: false });
    let raf = 0;
    let last = 0;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (playing && now - last < 33) return;
      last = now;
      const t = currentTime();
      drawFrame(ctx, t, layout, renderOpts);
      const p = t < 5 ? 'reveal' : t < 24 ? 'greeting' : 'hold';
      setPhase((prev) => (prev === p ? prev : p));
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [layout, renderOpts, playing, currentTime]);

  const jumpTo = (t) => {
    clockRef.current.pausedAt = t;
    clockRef.current.start = performance.now() - t * 1000;
    setPlaying(false);
  };

  const togglePlay = () => {
    const c = clockRef.current;
    if (playing) {
      c.pausedAt = currentTime();
      setPlaying(false);
    } else {
      c.start = performance.now() - c.pausedAt * 1000;
      setPlaying(true);
    }
  };

  const shuffleDesign = () => {
    const otherScenes = SCENES.filter((s) => s.id !== sceneId);
    const nextScene = otherScenes[Math.floor(Math.random() * otherScenes.length)] || SCENES[0];
    const nextPalette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
    const nextFrame = FRAMES[Math.floor(Math.random() * FRAMES.length)];
    setSceneId(nextScene.id);
    setPaletteId(nextPalette.id);
    setFrameId(nextFrame.id);
  };

  const handlePhotoPick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
      photoUrlRef.current = url;
      setPhoto({ url, img });
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  const clearPhoto = () => {
    if (photoUrlRef.current) {
      URL.revokeObjectURL(photoUrlRef.current);
      photoUrlRef.current = null;
    }
    setPhoto(null);
  };

  const choosePreset = (preset) => {
    setPresetId(preset.id);
    setGreeting(presetText(preset, language));
  };

  const chooseLanguage = (lang) => {
    setLanguage(lang);
    const preset = PRESET_GREETINGS.find((p) => p.id === presetId);
    // Untouched presets follow the language; edited text is kept as typed.
    if (preset && greeting === presetText(preset, language)) setGreeting(presetText(preset, lang));
  };

  const editGreeting = (value) => {
    setGreeting(value);
    const preset = PRESET_GREETINGS.find((p) => p.id === presetId);
    if (preset && value !== presetText(preset, language)) setPresetId(null);
  };

  const exportContext = () => {
    if (!validation.ok || !fontsReady) return null;
    const val = validation.value;
    const expStyle = resolveStyle({ sceneId: val.templateId, paletteId: val.paletteId, frameId: val.frameId });
    const expSeed = hashSeed(`${val.templateId}|${val.name}`);
    const scratch = document.createElement('canvas');
    scratch.width = STAGE.width;
    scratch.height = STAGE.height;
    const expLayout = computeLayout(scratch.getContext('2d'), buildModel(val), expStyle, Boolean(photo?.img));
    return {
      layout: expLayout,
      renderOpts: { style: expStyle, seed: expSeed, photoImg: photo?.img || null },
    };
  };

  const downloadPng = async () => {
    const ctxObj = exportContext();
    if (!ctxObj || pngBusy) return;
    setPngBusy(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = STAGE.width;
      canvas.height = STAGE.height;
      drawFrame(canvas.getContext('2d', { alpha: false }), PNG_TIME, ctxObj.layout, ctxObj.renderOpts);
      const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG failed'))), 'image/png'));
      triggerDownload(blob, `${fileSlug(validation.value.name)}-${sceneId}.png`);
    } finally {
      setPngBusy(false);
    }
  };

  const startExport = async () => {
    const ctxObj = exportContext();
    if (!ctxObj || exportingRef.current) return; // single in-flight render; retries never duplicate
    exportingRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    if (videoUrlRef.current) {
      URL.revokeObjectURL(videoUrlRef.current);
      videoUrlRef.current = null;
    }
    const failForTest = isLocalHost()
      && new URLSearchParams(window.location.search).get('testFail') === '1'
      && !testFailUsedRef.current;
    if (failForTest) testFailUsedRef.current = true;
    setExportState({ status: 'rendering', progress: 0 });
    try {
      const result = await exportMp4(ctxObj.layout, {
        renderOpts: ctxObj.renderOpts,
        signal: controller.signal,
        failForTest,
        onProgress: (progress) => setExportState({ status: 'rendering', progress }),
      });
      const url = URL.createObjectURL(result.blob);
      videoUrlRef.current = url;
      setExportState({
        status: 'ready',
        url,
        blob: result.blob,
        ms: result.ms,
        bytes: result.bytes,
        filename: `${fileSlug(validation.value.name)}-${sceneId}.mp4`,
      });
    } catch (error) {
      setExportState(error?.name === 'AbortError'
        ? { status: 'idle' }
        : { status: 'failed', message: error?.message || 'Unknown error' });
    } finally {
      exportingRef.current = false;
      abortRef.current = null;
    }
  };

  const shareVideo = async () => {
    if (exportState.status !== 'ready') return;
    try {
      const shared = await shareFile(exportState.blob, exportState.filename, 'Happy Birthday');
      if (!shared) triggerDownload(exportState.blob, exportState.filename);
    } catch {
      // user cancelled the share sheet
    }
  };

  const nameCount = graphemeCount(name);
  const greetingCount = graphemeCount(greeting);
  const canExport = validation.ok && fontsReady;
  const rendering = exportState.status === 'rendering';
  const editsLocked = rendering;
  const comboCount = SCENES.length * PALETTES.length * FRAMES.length;

  return (
    <div className="bs-page">
      <header className="bs-header">
        <a className="bs-back" href="../">← Trendy</a>
        <div>
          <h1>Birthday Studio</h1>
          <p>မွေးနေ့ ဗီဒီယိုကတ် · {comboCount} custom styles</p>
        </div>
      </header>

      <main className="bs-main">
        <section className="bs-preview-wrap" aria-label="Preview">
          <div
            className="bs-preview"
            data-layout-issues={layout ? layout.issues.join(',') : 'pending'}
            data-design={`${sceneId}:${paletteId}:${frameId}`}
          >
            <canvas ref={canvasRef} width={STAGE.width} height={STAGE.height} className="bs-canvas" />
            {!fontsReady && !fontError && <div className="bs-preview-loading">Loading…</div>}
            {fontError && <div className="bs-preview-loading">ဖောင့် မရပါ · Font failed to load. Refresh to try again.</div>}
          </div>
          <div className="bs-transport">
            <button type="button" className="bs-play" onClick={togglePlay} aria-label={playing ? 'Pause preview' : 'Play preview'}>
              {playing ? '❚❚' : '▶'}
            </button>
            {PHASES.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`bs-chip ${phase === p.id ? 'is-active' : ''}`}
                onClick={() => jumpTo(p.t)}
              >
                {p.my} · {p.en}
              </button>
            ))}
          </div>
          <p className="bs-theme-note">
            {style.scene.emoji} {style.scene.label.en} · {style.frame.label} · 0–5s name · 5–24s wish · 24–30s final
          </p>
        </section>

        <section className="bs-style-box" aria-label="Choose style">
          <div className="bs-style-head">
            <span className="bs-label">ဒီဇိုင်း · Design <small>({comboCount} combos)</small></span>
            <button type="button" className="bs-shuffle" onClick={shuffleDesign} disabled={editsLocked}>
              🎲 Shuffle
            </button>
          </div>

          <div className="bs-scenes" role="radiogroup" aria-label="Theme scene">
            {SCENES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={sceneId === s.id}
                data-scene={s.id}
                className={`bs-scene ${sceneId === s.id ? 'is-active' : ''}`}
                onClick={() => setSceneId(s.id)}
                disabled={editsLocked}
              >
                <span className="bs-scene-emoji" aria-hidden="true">{s.emoji}</span>
                <span className="bs-scene-en">{s.label.en}</span>
                <span className="bs-scene-my">{s.label.my}</span>
              </button>
            ))}
          </div>

          <div className="bs-style-sub">
            <div className="bs-swatches" role="radiogroup" aria-label="Color mood">
              {PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={paletteId === p.id}
                  aria-label={p.label}
                  data-palette={p.id}
                  title={p.label}
                  className={`bs-swatch ${paletteId === p.id ? 'is-active' : ''}`}
                  style={{ background: `linear-gradient(135deg, ${p.swatch[0]}, ${p.swatch[1]})` }}
                  onClick={() => setPaletteId(p.id)}
                  disabled={editsLocked}
                />
              ))}
            </div>

            <div className="bs-frames" role="radiogroup" aria-label="Card frame">
              {FRAMES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={frameId === f.id}
                  data-frame={f.id}
                  className={`bs-frame-pill ${frameId === f.id ? 'is-active' : ''}`}
                  onClick={() => setFrameId(f.id)}
                  disabled={editsLocked}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bs-photo-row">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoPick}
              disabled={editsLocked}
              hidden
            />
            {photo ? (
              <div className="bs-photo-active">
                <img src={photo.url} alt="Selected portrait" className="bs-photo-thumb" />
                <span>Photo added (on your phone only)</span>
                <button type="button" className="bs-link" onClick={clearPhoto} disabled={editsLocked}>Remove</button>
              </div>
            ) : (
              <button
                type="button"
                className="bs-photo-btn"
                onClick={() => photoInputRef.current?.click()}
                disabled={editsLocked}
              >
                📷 ဓာတ်ပုံ ထည့်ရန် · Optional photo (stays on phone)
              </button>
            )}
          </div>
        </section>

        <section className="bs-form" aria-label="Edit card">
          <label className="bs-field">
            <span className="bs-label">နာမည် · Name <em>*</em></span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ဥပမာ – မောင်မောင် / e.g. Mia"
              autoComplete="off"
              enterKeyHint="next"
              disabled={editsLocked}
              aria-invalid={name.length > 0 && Boolean(fieldErrors.name)}
            />
            <span className="bs-meta">
              {name.length > 0 && fieldErrors.name ? <b className="bs-error">{ERROR_TEXT[fieldErrors.name]}</b> : <span />}
              <span className={nameCount > LIMITS.nameMaxGraphemes ? 'bs-error' : ''}>{nameCount}/{LIMITS.nameMaxGraphemes}</span>
            </span>
          </label>

          <div className="bs-row">
            <label className="bs-field bs-age">
              <span className="bs-label">အသက် · Age <small>(optional)</small></span>
              <input
                type="text"
                inputMode="numeric"
                value={age}
                onChange={(e) => setAge(e.target.value.slice(0, 3))}
                placeholder="—"
                disabled={editsLocked}
                aria-invalid={Boolean(fieldErrors.age)}
              />
              {fieldErrors.age && <b className="bs-error">{ERROR_TEXT.invalid_age}</b>}
            </label>
            <div className="bs-field bs-lang">
              <span className="bs-label">ဘာသာ · Language</span>
              <div className="bs-segment" role="radiogroup" aria-label="Language">
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={language === opt.id}
                    className={language === opt.id ? 'is-active' : ''}
                    onClick={() => chooseLanguage(opt.id)}
                    disabled={editsLocked}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bs-field">
            <span className="bs-label">ဆုတောင်းစာ · Greeting <small>(optional)</small></span>
            <div className="bs-presets">
              {PRESET_GREETINGS.map((preset, i) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`bs-preset ${presetId === preset.id ? 'is-active' : ''}`}
                  onClick={() => choosePreset(preset)}
                  disabled={editsLocked}
                >
                  <span className="bs-preset-tag">Preset {i + 1}</span>
                  <span className="bs-preset-text">{language === 'en' ? preset.en : preset.my}</span>
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={greeting}
              onChange={(e) => editGreeting(e.target.value)}
              disabled={editsLocked}
              aria-invalid={Boolean(fieldErrors.greeting)}
            />
            <span className="bs-meta">
              {fieldErrors.greeting ? <b className="bs-error">{ERROR_TEXT[fieldErrors.greeting]}</b> : <span className="bs-hint">Presets are ready-made text written by Trendy, not AI. Edit freely.</span>}
              <span className={greetingCount > LIMITS.greetingMaxGraphemes ? 'bs-error' : ''}>{greetingCount}/{LIMITS.greetingMaxGraphemes}</span>
            </span>
          </div>
        </section>

        <section className="bs-actions" aria-label="Download">
          <button type="button" className="bs-btn bs-btn-secondary" onClick={downloadPng} disabled={!canExport || pngBusy || rendering}>
            {pngBusy ? '…' : 'PNG ဓာတ်ပုံ ဒေါင်းရန် · Download PNG'} <span className="bs-free">FREE</span>
          </button>

          {mp4Support === false && (
            <p className="bs-note">
              ဒီ browser မှာ ဗီဒီယို မထုတ်နိုင်သေးပါ။ Chrome (Android/desktop) သို့မဟုတ် iOS 16.4+ Safari ကို သုံးပါ။
              <br />This browser can’t make the MP4 yet. PNG still works.
            </p>
          )}

          {mp4Support !== false && exportState.status !== 'ready' && exportState.status !== 'failed' && (
            <button type="button" className="bs-btn bs-btn-primary" onClick={startExport} disabled={!canExport || rendering || mp4Support !== true}>
              {rendering
                ? `ဗီဒီယို လုပ်နေသည် · Rendering… ${Math.round((exportState.progress || 0) * 100)}%`
                : '30s ဗီဒီယို လုပ်ရန် · Create MP4 video'}
            </button>
          )}
          {rendering && (
            <>
              <div className="bs-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((exportState.progress || 0) * 100)}>
                <span style={{ width: `${Math.round((exportState.progress || 0) * 100)}%` }} />
              </div>
              <button type="button" className="bs-link" onClick={() => abortRef.current?.abort()}>Cancel</button>
            </>
          )}

          {exportState.status === 'failed' && (
            <div className="bs-failed" role="alert">
              <p>ဗီဒီယို မအောင်မြင်ပါ · Video export failed.</p>
              <small>{exportState.message}</small>
              <button type="button" className="bs-btn bs-btn-primary" onClick={startExport} disabled={!canExport}>
                ထပ်ကြိုးစားရန် · Retry
              </button>
            </div>
          )}

          {exportState.status === 'ready' && (
            <div className="bs-ready">
              <video src={exportState.url} controls playsInline className="bs-video" data-testid="bs-video" />
              <p className="bs-stats">
                Ready in {(exportState.ms / 1000).toFixed(1)} s · {formatBytes(exportState.bytes)} · MP4 H.264 720×1280 · silent
              </p>
              <div className="bs-ready-actions">
                <button type="button" className="bs-btn bs-btn-primary" onClick={() => triggerDownload(exportState.blob, exportState.filename)}>
                  MP4 ဒေါင်းရန် · Download MP4
                </button>
                <button type="button" className="bs-btn bs-btn-secondary" onClick={shareVideo}>
                  မျှဝေရန် · Share
                </button>
              </div>
              <button type="button" className="bs-link" onClick={startExport}>Render again after edits</button>
            </div>
          )}

          <p className="bs-privacy">
            Card နဲ့ ဗီဒီယိုကို သင့်ဖုန်းထဲမှာပဲ ဖန်တီးပါတယ်။ နာမည်၊ ဓာတ်ပုံနဲ့ စာတွေကို ဘယ်နေရာမှ မပို့ပါ။
            <br />Made on your device. Names, photos and messages are never uploaded.
          </p>
        </section>
      </main>
    </div>
  );
}
