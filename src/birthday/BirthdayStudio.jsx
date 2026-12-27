import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Film, PencilLine, Send } from 'lucide-react';
import VideoJoinerModal from '../video/VideoJoinerModal.jsx';
import ClubGateBanner from '../components/ClubGateBanner.jsx';
import { isBirthdaySceneFree, useClubAccess } from '../services/clubAccess.js';
import { buildServiceTelegramUrl, submitServiceTelegramAlert } from '../coloring/paidPacks.js';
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
import { VoiceGreeting } from './VoiceGreeting.jsx';
import LiveVoiceCardHelper from './LiveVoiceCardHelper.jsx';
import MobileTabBar from '../components/MobileTabBar.jsx';
import { readStudioLang, tStudio } from '../services/studioLocale.js';
import { saveBlobFile, shareBlobFile } from '../services/nativeDownload.js';
import { tally, tallyOnce } from '../report.js';
import { takePhoto } from '../services/takePhoto.js';
import { findSoundtrack, loadSoundtrack, mixVoiceWithMusic } from './soundtracks.js';
import { canExportMp4, exportMp4, voiceCodec } from './encoder.js';

const PHASES = [
  { id: 'reveal', t: 2.6, my: 'နာမည်', en: 'Name' },
  { id: 'greeting', t: 12, my: 'ဆုတောင်းစာ', en: 'Greeting' },
  { id: 'hold', t: PNG_TIME, my: 'အဆုံး', en: 'Final' },
];
const LANG_OPTIONS = [
  { id: 'en', label: 'English' },
  { id: 'both', label: 'EN + မြန်မာ' },
  { id: 'my', label: 'မြန်မာ' },
];

function getInitialBirthdayLang() {
  try {
    const raw = new URLSearchParams(window.location.search).get('lang');
    if (raw === 'en' || raw === 'my' || raw === 'both') return raw;
  } catch { /* ignore */ }
  return readStudioLang('en') === 'my' ? 'my' : 'en';
}
const ERROR_TEXT_EN = {
  required: 'Please enter a name',
  too_long: 'Too long',
  too_many_lines: `Up to ${LIMITS.greetingMaxLines} lines`,
  invalid_age: `Age ${LIMITS.ageMin}–${LIMITS.ageMax}`,
};
const ERROR_TEXT_MY = {
  required: 'နာမည် ထည့်ပါ',
  too_long: 'စာလုံးရေ များနေပါတယ်',
  too_many_lines: `စာကြောင်း ${LIMITS.greetingMaxLines} ကြောင်းအထိသာ`,
  invalid_age: `အသက် ${LIMITS.ageMin}–${LIMITS.ageMax}`,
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
  void saveBlobFile(blob, filename).then((res) => { if (res?.ok) tally('bday.save'); });
}

async function shareFile(blob, filename, title) {
  const res = await shareBlobFile(blob, filename, title);
  if (res?.ok) tally('bday.save');
  return Boolean(res?.ok || res?.cancelled);
}

export default function BirthdayStudio() {
  const { isClub, hasLiveVoice, session: clubSession } = useClubAccess();
  const [vipFeature, setVipFeature] = useState('');
  const [sceneId, setSceneId] = useState(SCENES[0].id);
  const [paletteId, setPaletteId] = useState(PALETTES[0].id);
  const [frameId, setFrameId] = useState(FRAMES[0].id);
  const [photo, setPhoto] = useState(null); // { url, img }
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [language, setLanguage] = useState(getInitialBirthdayLang);
  const [presetId, setPresetId] = useState(PRESET_GREETINGS[0].id);
  const [greeting, setGreeting] = useState(() => presetText(PRESET_GREETINGS[0], getInitialBirthdayLang()));
  const [fontsReady, setFontsReady] = useState(false);
  const [fontError, setFontError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [playError, setPlayError] = useState(false);
  const soundRef = useRef(null);
  const resultRef = useRef(null);
  const [phase, setPhase] = useState('hold');
  const [mp4Support, setMp4Support] = useState(null);
  const [exportState, setExportState] = useState({ status: 'idle' });
  const [pngBusy, setPngBusy] = useState(false);
  const [voice, setVoice] = useState(null);
  const [trackId, setTrackId] = useState('chimes');
  const [mixMusic, setMixMusic] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(null);
  const [headerVipOpen, setHeaderVipOpen] = useState(false);
  const [joinerOpen, setJoinerOpen] = useState(false);
  const mixedUrlRef = useRef(null);

  const canvasRef = useRef(null);
  const photoInputRef = useRef(null);
  const clockRef = useRef({ start: performance.now(), pausedAt: PNG_TIME, cover: true });
  const exportingRef = useRef(false);
  const abortRef = useRef(null);
  const testFailUsedRef = useRef(false);
  const videoUrlRef = useRef(null);
  const photoUrlRef = useRef(null);

  useEffect(() => {
    loadFonts().then(() => setFontsReady(true)).catch(() => setFontError(true));
    canExportMp4().then(setMp4Support);
    voiceCodec().then(codec => setVoiceSupported(Boolean(codec)));
  }, []);

  useEffect(() => () => {
    if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
  }, []);

  const handleVoiceApplyCard = useCallback((args = {}) => {
    if (typeof args.name === 'string' && args.name.trim()) {
      setName(args.name.trim().slice(0, LIMITS.nameMaxGraphemes * 2));
    }
    if (args.age !== undefined && args.age !== null && String(args.age).trim() !== '') {
      const digits = String(args.age).replace(/\D+/g, '').slice(0, 3);
      if (digits) setAge(digits);
    }
    if (args.language === 'my' || args.language === 'en' || args.language === 'both') {
      setLanguage(args.language);
    }
    if (typeof args.greeting === 'string' && args.greeting.trim()) {
      setPresetId('custom');
      setGreeting(args.greeting.trim().slice(0, 140));
    }
    if (args.sceneId && SCENES.some((s) => s.id === args.sceneId)) {
      setSceneId(args.sceneId);
    }
    if (args.trackId && (args.trackId === 'silent' || findSoundtrack(args.trackId)?.id === args.trackId)) {
      setTrackId(args.trackId);
      setMixMusic(args.trackId !== 'silent');
    }
  }, []);

  const input = { templateId: sceneId, paletteId, frameId, name, age, language, greeting };
  const validation = validateInput(input);
  const fieldErrors = validation.errors;

  const style = useMemo(() => resolveStyle({ sceneId, paletteId, frameId }), [sceneId, paletteId, frameId]);

  // Preview uses a placeholder name until one is typed; exports require a valid entry.
  const previewValue = useMemo(() => {
    const v = validateInput({ ...input, name: name.trim() ? name : (language === 'my' ? 'ချစ်ရတဲ့ သားသမီး' : 'Your Star') });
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

  const renderOpts = useMemo(() => ({ style, seed, photoImg: photo?.img || null, watermark: !isClub }), [style, seed, photo, isClub]);

  // Keep preview audio synced with the chosen soundtrack and optional family voice.
  useEffect(() => {
    const audio = soundRef.current;
    let cancelled = false;
    let localUrl = null;
    if (mixedUrlRef.current) {
      URL.revokeObjectURL(mixedUrlRef.current);
      mixedUrlRef.current = null;
    }
    audio.pause();
    audio.removeAttribute('src');

    async function syncPreviewAudio() {
      try {
        if (voice) {
          if (mixMusic && trackId !== 'silent') {
            const track = await loadSoundtrack(trackId);
            if (cancelled || !track) return;
            const mixed = mixVoiceWithMusic(voice.buffer, track.buffer);
            mixedUrlRef.current = mixed.url;
            audio.src = mixed.url;
          } else {
            localUrl = URL.createObjectURL(voice.blob);
            audio.src = localUrl;
          }
          return;
        }
        if (trackId !== 'silent') {
          const track = await loadSoundtrack(trackId);
          if (!cancelled && track?.url) audio.src = track.url;
        }
      } catch {
        if (!cancelled) setPlayError(true);
      }
    }
    syncPreviewAudio();
    return () => {
      cancelled = true;
      audio.pause();
      if (localUrl) URL.revokeObjectURL(localUrl);
      if (mixedUrlRef.current) {
        URL.revokeObjectURL(mixedUrlRef.current);
        mixedUrlRef.current = null;
      }
    };
  }, [voice, trackId, mixMusic]);

  const currentTime = useCallback(() => {
    const clock = clockRef.current;
    if (!playing) return clock.pausedAt;
    return (performance.now() - clock.start) / 1000;
  }, [playing]);

  const jumpTo = useCallback((t, cover = false) => {
    soundRef.current?.pause();
    clockRef.current = { pausedAt: t, cover };
    setPlaying(false);
    setPhase(t < 5 ? 'reveal' : t < 24 ? 'greeting' : 'hold');
  }, []);

  const beginVoiceEdit = useCallback((busy) => {
    if (busy) {
      resultRef.current?.pause();
      jumpTo(PNG_TIME, true);
    }
    setVoiceBusy(busy);
  }, [jumpTo]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !layout) return undefined;
    const ctx = canvas.getContext('2d', { alpha: false });
    let raf;
    let last = -Infinity;
    const tick = (now) => {
      if (playing) raf = requestAnimationFrame(tick);
      if (now - last < 33) return;
      last = now;
      const t = currentTime();
      if (t >= TIMELINE.duration) {
        jumpTo(PNG_TIME, true);
        return;
      }
      drawFrame(ctx, t, layout, renderOpts);
      const next = t < 5 ? 'reveal' : t < 24 ? 'greeting' : 'hold';
      setPhase(prev => prev === next ? prev : next);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [layout, renderOpts, playing, currentTime, jumpTo, phase]);

  const playCard = (restart = false) => {
    resultRef.current?.pause();
    const clock = clockRef.current;
    const start = restart || clock.cover ? 0 : clock.pausedAt;
    clock.cover = false;
    clock.start = performance.now() - start * 1000;
    const audio = soundRef.current;
    setPlayError(false);
    if ((trackId !== 'silent' || voice) && audio.src) {
      audio.currentTime = start;
      if (start < (voice?.duration ?? TIMELINE.duration)) {
        audio.play().catch(err => {
          if (err.name !== 'AbortError') setPlayError(true);
        });
      }
    }
    setPlaying(true);
  };

  const togglePlay = () => {
    if (playing) jumpTo(currentTime());
    else playCard();
  };

  const shuffleDesign = () => {
    const pool = isClub ? SCENES : SCENES.filter((s) => isBirthdaySceneFree(s.id));
    const otherScenes = pool.filter((s) => s.id !== sceneId);
    const nextScene = otherScenes[Math.floor(Math.random() * otherScenes.length)] || pool[0] || SCENES[0];
    const nextPalette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
    const nextFrame = FRAMES[Math.floor(Math.random() * FRAMES.length)];
    setSceneId(nextScene.id);
    setPaletteId(nextPalette.id);
    setFrameId(nextFrame.id);
  };

  const handlePhotoPick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) usePhoto(file);
  };

  const usePhoto = (file) => {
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
      renderOpts: { style: expStyle, seed: expSeed, photoImg: photo?.img || null, watermark: !isClub },
    };
  };

  const renderPngBlob = async () => {
    const ctxObj = exportContext();
    if (!ctxObj) return null;
    const canvas = document.createElement('canvas');
    canvas.width = STAGE.width;
    canvas.height = STAGE.height;
    drawFrame(canvas.getContext('2d', { alpha: false }), PNG_TIME, ctxObj.layout, ctxObj.renderOpts);
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG failed'))), 'image/png'));
  };

  useEffect(() => { tallyOnce('bday.open'); }, []);
  const downloadPng = async () => {
    if (pngBusy) return;
    setPngBusy(true);
    try {
      const blob = await renderPngBlob();
      if (blob) triggerDownload(blob, `${fileSlug(validation.value.name)}-${sceneId}.png`);
    } finally {
      setPngBusy(false);
    }
  };

  const sharePng = async () => {
    if (pngBusy) return;
    setPngBusy(true);
    try {
      const blob = await renderPngBlob();
      if (blob) {
        const filename = `${fileSlug(validation.value.name)}-${sceneId}.png`;
        await shareFile(blob, filename, 'Happy Birthday');
      }
    } finally {
      setPngBusy(false);
    }
  };

  const changeSound = (nextVoice, nextTrackId, nextMix = mixMusic) => {
    jumpTo(PNG_TIME, true);
    setPlayError(false);
    setVoice(nextVoice);
    setTrackId(nextTrackId);
    setMixMusic(nextMix);
    if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    videoUrlRef.current = null;
    setExportState({ status: 'idle' });
  };

  const startExport = async () => {
    if (voiceBusy) return;
    const ctxObj = exportContext();
    if (!ctxObj || exportingRef.current) return; // single in-flight render; retries never duplicate
    jumpTo(PNG_TIME, true);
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
      let soundtrack = null;
      let soundLabel = 'Silent';
      const activeTrack = trackId !== 'silent' ? findSoundtrack(trackId) : null;
      if (voice && voiceSupported) {
        if (mixMusic && activeTrack) {
          const musicTrack = await loadSoundtrack(activeTrack.id);
          soundtrack = mixVoiceWithMusic(voice.buffer, musicTrack.buffer).buffer;
          soundLabel = `Family voice + ${activeTrack.en}`;
        } else {
          soundtrack = voice.buffer;
          soundLabel = 'Family voice';
        }
      } else if (activeTrack && voiceSupported) {
        const musicTrack = await loadSoundtrack(activeTrack.id);
        soundtrack = musicTrack?.buffer || null;
        if (soundtrack) soundLabel = activeTrack.en;
      }
      const result = await exportMp4(ctxObj.layout, {
        renderOpts: ctxObj.renderOpts,
        soundtrack,
        signal: controller.signal,
        failForTest,
        onProgress: (progress) => setExportState({ status: 'rendering', progress }),
      });
      const url = URL.createObjectURL(result.blob);
      videoUrlRef.current = url;
      setExportState({
        status: 'ready',
        layoutAtExport: layout,
        soundLabel,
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

  const edited = exportState.status === 'ready' && exportState.layoutAtExport !== layout;
  const nameCount = graphemeCount(name);
  const greetingCount = graphemeCount(greeting);
  const canExport = validation.ok && fontsReady && !voiceBusy;
  const rendering = exportState.status === 'rendering';
  const editsLocked = rendering;
  const comboCount = SCENES.length * PALETTES.length * FRAMES.length;
  const uiLang = readStudioLang('en');
  const tr = (k, v) => tStudio(uiLang, k, v);

  return (
    <div className="bs-page">
      <header className="bs-header">
        <a className="bs-back" href={import.meta.env.VITE_MOBILE_APP === '1' ? '../coloring/index.html' : '../'}>← {tr('home')}</a>
        <div>
          <h1>{tr('bd_title')}</h1>
          <p>{tr('bd_sub', { count: comboCount })}</p>
        </div>
        {isClub
          ? <span className="bs-club-pill">🌟 Club VIP</span>
          : (
            <button
              type="button"
              className="bs-vip-btn"
              data-testid="birthday-header-vip-btn"
              onClick={() => setHeaderVipOpen((open) => !open)}
            >
              🔑 VIP Code
            </button>
          )}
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
            {fontError && <div className="bs-preview-loading">{language === 'my' ? 'ဖောင့် မရပါ။ ပြန်ဖွင့်ကြည့်ပါ။' : 'Font failed to load. Refresh to try again.'}</div>}
          </div>
          <audio ref={soundRef} preload="auto" />
          <div className="bs-play-row">
            <button type="button" className="bs-play" onClick={togglePlay} disabled={voiceBusy || rendering || !layout}>
              {playing ? `Ⅱ  ${tr('bd_pause')}` : voice ? `▶  ${tr('bd_play_voice')}` : trackId !== 'silent' ? `▶  ${tr('bd_play_music')}` : `▶  ${tr('bd_play_silent')}`}
            </button>
            <button type="button" className="bs-replay" onClick={() => playCard(true)} disabled={voiceBusy || rendering || !layout}>↻ {tr('bd_replay')}</button>
          </div>
          {playError && <p role="alert" className="bs-note">Audio could not start. Tap Replay or try another browser.</p>}
          <div className="bs-transport">
            {PHASES.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`bs-chip ${phase === p.id ? 'is-active' : ''}`}
                onClick={() => jumpTo(p.t)}
              >
                {tr('bd_phase_' + p.id)}
              </button>
            ))}
          </div>
          <p className="bs-theme-note">
            {style.scene.emoji} {style.scene.label.en} · {style.frame.label} · 0–5s name · 5–24s wish · 24–30s final
          </p>
        </section>

        <section className="bs-style-box" aria-label="Choose style">
          <div className="bs-style-head">
            <span className="bs-label">{tr('bd_design')} <small>({comboCount} combos)</small></span>
            <button type="button" className="bs-shuffle" onClick={shuffleDesign} disabled={editsLocked}>
              🎲 {tr('bd_shuffle')}
            </button>
          </div>

          <div className="bs-scenes" role="radiogroup" aria-label="Theme scene">
            {SCENES.map((s) => {
              const vipLocked = !isClub && !isBirthdaySceneFree(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={sceneId === s.id}
                  data-scene={s.id}
                  className={`bs-scene ${sceneId === s.id ? 'is-active' : ''}`}
                  onClick={() => (vipLocked ? setVipFeature(`${s.label.en} Birthday Theme`) : setSceneId(s.id))}
                  disabled={editsLocked}
                >
                  {vipLocked && <em className="bs-vip-pill">VIP</em>}
                  <span className="bs-scene-emoji" aria-hidden="true">{s.emoji}</span>
                  <span className="bs-scene-en">{language === 'my' ? s.label.my : s.label.en}</span>
                  {language !== 'en' && <span className="bs-scene-my">{language === 'my' ? s.label.en : s.label.my}</span>}
                </button>
              );
            })}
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
              <>
                <button
                  type="button"
                  className="bs-photo-btn"
                  onClick={() => takePhoto(usePhoto)}
                  disabled={editsLocked}
                  data-testid="birthday-take-photo"
                >
                  📷 {tr('cam_take')}
                </button>
                <button
                  type="button"
                  className="bs-photo-btn"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={editsLocked}
                >
                  🖼️ {tr('bd_photo_add')}
                </button>
              </>
            )}
          </div>
        </section>

        <section className="bs-form" aria-label="Edit card">
          <LiveVoiceCardHelper
            isClub={hasLiveVoice}
            session={clubSession}
            disabled={editsLocked}
            language={language}
            onApplyCard={handleVoiceApplyCard}
            onRequireVip={() => setVipFeature('Live AI Voice Card Helper')}
          />

          <label className="bs-field">
            <span className="bs-label">{tr('bd_name')} <em>*</em></span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tr('bd_name_ph')}
              autoComplete="off"
              enterKeyHint="next"
              disabled={editsLocked}
              aria-invalid={name.length > 0 && Boolean(fieldErrors.name)}
            />
            <span className="bs-meta">
              {name.length > 0 && fieldErrors.name
                ? <b className="bs-error">{(language === 'my' ? ERROR_TEXT_MY : ERROR_TEXT_EN)[fieldErrors.name]}</b>
                : <span />}
              <span className={nameCount > LIMITS.nameMaxGraphemes ? 'bs-error' : ''}>{nameCount}/{LIMITS.nameMaxGraphemes}</span>
            </span>
          </label>

          <div className="bs-row">
            <label className="bs-field bs-age">
              <span className="bs-label">{tr('bd_age')} <small>({tr('bd_optional')})</small></span>
              <input
                type="text"
                inputMode="numeric"
                value={age}
                onChange={(e) => setAge(e.target.value.slice(0, 3))}
                placeholder="—"
                disabled={editsLocked}
                aria-invalid={Boolean(fieldErrors.age)}
              />
              {fieldErrors.age && <b className="bs-error">{(language === 'my' ? ERROR_TEXT_MY : ERROR_TEXT_EN).invalid_age}</b>}
            </label>
            <div className="bs-field bs-lang">
              <span className="bs-label">{tr('bd_language')}</span>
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

          <div className="bs-field bs-greeting-card">
            <div className="bs-greeting-head">
              <span className="bs-label">{tr('bd_greeting')} <small>({tr('bd_optional')})</small></span>
              {greeting && (
                <button
                  type="button"
                  className="bs-greeting-clear"
                  onClick={() => { setGreeting(''); setPresetId(null); }}
                  disabled={editsLocked}
                >
                  {tr('bd_clear')}
                </button>
              )}
            </div>
            <div className="bs-presets" role="group" aria-label="Quick greeting presets">
              {PRESET_GREETINGS.map((preset, i) => {
                const active = presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    className={`bs-preset ${active ? 'is-active' : ''}`}
                    onClick={() => choosePreset(preset)}
                    disabled={editsLocked}
                  >
                    <span className="bs-preset-tag">{active ? '✓ ' : ''}Wish {i + 1}</span>
                    <span className="bs-preset-text">
                      {language === 'en' ? preset.en : language === 'my' ? preset.my : `${preset.en} · ${preset.my}`}
                    </span>
                  </button>
                );
              })}
            </div>
            <textarea
              className="bs-greeting-input"
              rows={3}
              value={greeting}
              placeholder={language === 'en'
                ? 'Write a warm birthday wish…'
                : language === 'my'
                  ? 'မွေးနေ့ဆုတောင်းစာ ရေးပါ…'
                  : 'Write a birthday wish… · မွေးနေ့ဆုတောင်းစာ ရေးပါ…'}
              onChange={(e) => editGreeting(e.target.value)}
              disabled={editsLocked}
              aria-invalid={Boolean(fieldErrors.greeting)}
            />
            <span className="bs-meta bs-greeting-meta">
              {fieldErrors.greeting
                ? <b className="bs-error">{(language === 'my' ? ERROR_TEXT_MY : ERROR_TEXT_EN)[fieldErrors.greeting]}</b>
                : <span className="bs-hint">{language === 'en'
                  ? 'Tap a wish above or type your own.'
                  : language === 'my'
                    ? 'အပေါ်က ဆုတောင်းကိုရွေးပါ (သို့) ကိုယ်တိုင်ရေးပါ။'
                    : 'Tap a wish or type your own · အပေါ်ကရွေးပါ (သို့) ရေးပါ'}</span>}
              <span className={`bs-count-pill ${greetingCount > LIMITS.greetingMaxGraphemes ? 'is-over' : ''}`}>
                {greetingCount}/{LIMITS.greetingMaxGraphemes}
              </span>
            </span>
          </div>
        </section>

        {voiceSupported !== null && (
          <VoiceGreeting
            voice={voice}
            language={language}
            trackId={trackId}
            onTrack={nextId => changeSound(mixMusic ? voice : null, nextId, mixMusic)}
            mixMusic={mixMusic}
            onMixMusic={nextMix => changeSound(voice, trackId, nextMix)}
            onChange={next => changeSound(next, trackId, mixMusic)}
            locked={rendering}
            onBusy={beginVoiceEdit}
            onPreview={() => {
              playCard(true);
              canvasRef.current?.scrollIntoView({ block: 'center' });
            }}
            supported={voiceSupported && mp4Support !== false}
            isClub={isClub}
            onRequireClub={(label) => setVipFeature(label)}
          />
        )}

        <section className="bs-actions" aria-label="Download">
          {fieldErrors.name === 'required' && (
            <p className="bs-note" role="status" data-testid="bs-name-required-hint">
              {language === 'my'
                ? `${isClub ? '🌟 Club VIP ဖွင့်ပြီးပါပြီ! ' : ''}နာမည်ထည့်ပြီးမှ PNG နှင့် 30s ဗီဒီယို ထုတ်နိုင်ပါမည်။`
                : `${isClub ? '🌟 Club VIP active! ' : ''}Type a birthday name above to enable your PNG & 30s MP4 video.`}
            </p>
          )}
          <div className="bs-ready-actions">
            <button type="button" className="bs-btn bs-btn-secondary" onClick={downloadPng} disabled={!canExport || pngBusy || rendering}>
              {pngBusy ? '…' : tr('bd_dl_png')} <span className="bs-free">FREE</span>
            </button>
            <button type="button" className="bs-btn bs-btn-secondary" onClick={sharePng} disabled={!canExport || pngBusy || rendering} data-testid="bs-share-png">
              {tr('bd_share_card')}
            </button>
          </div>

          {mp4Support === false && (
            <p className="bs-note">
              {language === 'my'
                ? 'ဒီ browser မှာ ဗီဒီယို မထုတ်နိုင်သေးပါ။ Chrome (Android/desktop) သို့မဟုတ် iOS 16.4+ Safari ကို သုံးပါ။'
                : 'This browser can’t export MP4 video yet. PNG download still works.'}
            </p>
          )}

          {mp4Support !== false && (exportState.status !== 'ready' || edited) && exportState.status !== 'failed' && (
            <button
              type="button"
              className="bs-btn bs-btn-primary"
              onClick={() => (isClub ? startExport() : setVipFeature('30s HD MP4 Video Export'))}
              disabled={!canExport || rendering || mp4Support !== true || voiceSupported === null}
            >
              {rendering
                ? `${tr('bd_rendering')} ${Math.round((exportState.progress || 0) * 100)}%`
                : (
                  <>
                    <span>{tr('bd_create_mp4')}</span>
                    {!isClub && <span className="bs-vip-inline">CLUB VIP</span>}
                  </>
                )}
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
              <p>{tr('bd_export_failed')}</p>
              <small>{exportState.message}</small>
              <button type="button" className="bs-btn bs-btn-primary" onClick={startExport} disabled={!canExport}>
                {tr('bd_retry')}
              </button>
            </div>
          )}

          {exportState.status === 'ready' && !edited && !voiceBusy && (
            <div className="bs-ready">
              <video ref={resultRef} onPlay={() => jumpTo(PNG_TIME, true)} src={exportState.url} controls playsInline className="bs-video" data-testid="bs-video" />
              <p className="bs-stats">
                Ready in {(exportState.ms / 1000).toFixed(1)} s · {formatBytes(exportState.bytes)} · MP4 H.264 720×1280 · {exportState.soundLabel}
              </p>
              <div className="bs-ready-actions">
                <button type="button" className="bs-btn bs-btn-primary" disabled={voiceBusy} onClick={() => triggerDownload(exportState.blob, exportState.filename)}>
                  {tr('bd_dl_mp4')}
                </button>
                <button type="button" className="bs-btn bs-btn-secondary" onClick={shareVideo} disabled={voiceBusy}>
                  {tr('share')}
                </button>
              </div>
              <button type="button" className="bs-link" onClick={startExport} disabled={!canExport}>Render again after edits</button>
            </div>
          )}

          <button
            type="button"
            className="bs-btn bs-btn-secondary"
            data-testid="bs-join-video-btn"
            disabled={voiceBusy || rendering}
            onClick={() => setJoinerOpen(true)}
          >
            <Film size={16} />
            {exportState.status === 'ready' && exportState.blob
              ? (language === 'my' ? 'နောက်ထပ် ဗီဒီယို ၁ ခုနဲ့ ဆက်မည်' : 'Join this card with another video')
              : (language === 'my' ? 'ဗီဒီယို ၂ ခု ဆက်မည်' : 'Join 2 videos into 1 MP4')}
          </button>

          {/* The name and age go along in this tab only, never in the address. */}
          <a
            className="bs-btn bs-btn-secondary"
            data-testid="bs-worksheet-link"
            href={'../worksheets/' + (import.meta.env.VITE_MOBILE_APP === '1' ? 'index.html' : '') + '?type=birthday&lang=' + readStudioLang('en')}
            onClick={() => { try { sessionStorage.setItem('trendy_ws_child', JSON.stringify({ name: name.trim(), age: Number(age) || 0 })); } catch { /* private mode */ } }}
          >
            <PencilLine size={16} /> {tr('ws_birthday')}
          </a>

          {(() => {
            const activeScene = SCENES.find((s) => s.id === sceneId) || SCENES[0];
            const activeTrack = trackId === 'silent' ? null : findSoundtrack(trackId);
            const trackLabel = activeTrack ? activeTrack.en : 'Silent';
            const inquiryOpts = {
              serviceType: 'birthday_card',
              itemId: activeScene.id,
              itemTitle: `${activeScene.label.en} Birthday Card`,
              itemDetail: `Soundtrack: ${trackLabel}`,
              lang: language === 'my' ? 'my' : 'en',
            };
            return (
              <>
                {import.meta.env.VITE_MOBILE_APP !== '1' && (
                  <>
                    <a
                      className="bs-btn bs-btn-telegram"
                      href={buildServiceTelegramUrl(inquiryOpts)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => submitServiceTelegramAlert(inquiryOpts)}
                    >
                      <Send size={16} />
                      {language === 'my'
                        ? 'Telegram မှ မွေးနေ့ကတ် မေး/မှာမည် · Birthday Card'
                        : 'Order / Ask Birthday Card on Telegram'}
                    </a>
                  </>
                )}
                <a className="bs-club-link" href={import.meta.env.VITE_MOBILE_APP === '1' ? '../coloring/index.html#vip-unlock' : '../coloring/#vip-unlock'}>
                  {tr('bd_club_link')}
                </a>
              </>
            );
          })()}

          <p className="bs-privacy">
            {tr('bd_privacy')}
          </p>
        </section>
      </main>
      {(headerVipOpen || Boolean(vipFeature)) && !isClub && (
        <div
          className="bs-vip-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Club VIP Unlock"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setHeaderVipOpen(false);
              setVipFeature('');
            }
          }}
        >
          <div className="bs-vip-modal-card">
            <ClubGateBanner
              featureLabel={vipFeature || 'All Birthday VIP Themes, Soundtracks & 30s MP4'}
              lang={language === 'my' ? 'my' : 'en'}
              plansHref={import.meta.env.VITE_MOBILE_APP === '1' ? '../coloring/index.html#vip-unlock' : '../coloring/#vip-unlock'}
              openInNewTab={import.meta.env.VITE_MOBILE_APP !== '1'}
              onClose={() => {
                setHeaderVipOpen(false);
                setVipFeature('');
              }}
            />
          </div>
        </div>
      )}
      <VideoJoinerModal
        open={joinerOpen}
        lang={language === 'my' ? 'my' : 'en'}
        initialClipA={exportState.status === 'ready' && exportState.blob ? { blob: exportState.blob, name: exportState.filename || 'birthday-card.mp4' } : null}
        onClose={() => setJoinerOpen(false)}
      />
      <MobileTabBar active="birthday" lang={uiLang} basePrefix="../" />
    </div>
  );
}
