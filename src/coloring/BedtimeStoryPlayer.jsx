import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft, ChevronRight, Moon, Music, Pause, Play, Volume2, VolumeX, X,
} from 'lucide-react';
import { THEMES } from './catalog.js';
import { gifts } from '../gift/offers.js';
import { isStoryFree, useClubAccess } from '../services/clubAccess.js';

const PACES = [
  { id: 12, en: '2 min (12s/scene)', my: '၂ မိနစ် (12s/ပုံ)' },
  { id: 18, en: '3 min (18s/scene)', my: '၃ မိနစ် (18s/ပုံ)' },
  { id: 25, en: '4 min (25s/scene)', my: '၄ မိနစ် (25s/ပုံ)' },
];

const SLEEP_TIMERS = [
  { id: 0, label: 'End of story' },
  { id: 10, label: '10 min' },
  { id: 20, label: '20 min' },
  { id: 30, label: '30 min' },
];

const LULLABY_NOTES = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63]; // Soft C-major music-box arpeggio

export default function BedtimeStoryPlayer({ lang = 'en' }) {
  const my = lang === 'my';
  const { isClub } = useClubAccess();

  const [open, setOpen] = useState(false);
  const [storyId, setStoryId] = useState(gifts[0]?.id || 'stars');
  const [sceneIdx, setSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [paceSec, setPaceSec] = useState(18);
  const [captionMode, setCaptionMode] = useState(my ? 'both' : 'en'); // en | my | both
  const [narrate, setNarrate] = useState(true);
  const [lullaby, setLullaby] = useState(true);
  const [sleepMin, setSleepMin] = useState(0);
  const [elapsedInScene, setElapsedInScene] = useState(0);
  const [sleepLeftSec, setSleepLeftSec] = useState(0);

  const audioCtxRef = useRef(null);
  const lullabyTimerRef = useRef(null);
  const noteIdxRef = useRef(0);

  const storyThemesList = useMemo(
    () => gifts
      .map((g) => ({
        gift: g,
        theme: THEMES.find((t) => t.id === `story-${g.id}`),
        free: isStoryFree(g.id),
      }))
      .filter((entry) => entry.theme?.pages?.length),
    [],
  );

  const currentEntry = storyThemesList.find((e) => e.gift.id === storyId) || storyThemesList[0];
  const pages = currentEntry?.theme?.pages || [];
  const page = pages[sceneIdx] || pages[0];
  const storyTitleEn = currentEntry?.theme?.label?.en || '';
  const storyTitleMy = currentEntry?.theme?.label?.my || '';

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
  }, []);

  const stopLullaby = useCallback(() => {
    if (lullabyTimerRef.current) {
      clearInterval(lullabyTimerRef.current);
      lullabyTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  // Soft Web Audio music-box lullaby (zero copyrighted music, $0 cost)
  useEffect(() => {
    if (!open || !playing || !lullaby) {
      stopLullaby();
      return undefined;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return undefined;
    try {
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      ctx.resume().catch(() => {});

      const playChime = () => {
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') return;
        const now = audioCtxRef.current.currentTime;
        const freq = LULLABY_NOTES[noteIdxRef.current % LULLABY_NOTES.length];
        noteIdxRef.current += 1;
        const osc = audioCtxRef.current.createOscillator();
        const gain = audioCtxRef.current.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.045, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
        osc.connect(gain);
        gain.connect(audioCtxRef.current.destination);
        osc.start(now);
        osc.stop(now + 2.3);
      };

      playChime();
      lullabyTimerRef.current = setInterval(playChime, 2400);
    } catch { /* ignore Web Audio restrictions */ }
    return stopLullaby;
  }, [open, playing, lullaby, stopLullaby]);

  // Gentle browser voice narration per scene (free, offline, $0 API cost)
  useEffect(() => {
    if (!open || !playing || !narrate || !page?.story?.en) {
      stopSpeech();
      return undefined;
    }
    if (typeof window === 'undefined' || !window.speechSynthesis) return undefined;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(page.story.en);
      utter.lang = 'en-US';
      utter.rate = 0.84; // Calm bedtime pacing
      utter.pitch = 1.02;
      window.speechSynthesis.speak(utter);
    } catch { /* ignore speech errors */ }
    return stopSpeech;
  }, [open, playing, narrate, storyId, sceneIdx, page?.story?.en, stopSpeech]);

  // Scene auto-advance timer
  useEffect(() => {
    if (!open || !playing || !pages.length) return undefined;
    setElapsedInScene(0);
    const tick = setInterval(() => {
      setElapsedInScene((prev) => {
        const next = prev + 0.5;
        if (next >= paceSec) {
          setSceneIdx((idx) => {
            if (idx + 1 < pages.length) return idx + 1;
            if (sleepMin > 0) {
              // Loop softly to next accessible book while sleep timer is active
              const accessible = storyThemesList.filter((e) => isClub || e.free);
              const cur = accessible.findIndex((e) => e.gift.id === storyId);
              const nextStory = accessible[(cur + 1) % accessible.length];
              if (nextStory) setStoryId(nextStory.gift.id);
              return 0;
            }
            setPlaying(false);
            return idx;
          });
          return 0;
        }
        return next;
      });
    }, 500);
    return () => clearInterval(tick);
  }, [open, playing, paceSec, pages.length, sceneIdx, sleepMin, storyId, storyThemesList, isClub]);

  // Sleep countdown timer
  useEffect(() => {
    if (!open || sleepMin <= 0) {
      setSleepLeftSec(0);
      return undefined;
    }
    setSleepLeftSec(sleepMin * 60);
    const id = setInterval(() => {
      setSleepLeftSec((prev) => {
        if (prev <= 1) {
          setPlaying(false);
          stopSpeech();
          stopLullaby();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [open, sleepMin, stopSpeech, stopLullaby]);

  function openPlayer(targetId = storyId) {
    setStoryId(targetId);
    setSceneIdx(0);
    setPlaying(true);
    setOpen(true);
  }

  function closePlayer() {
    setOpen(false);
    setPlaying(false);
    stopSpeech();
    stopLullaby();
  }

  function selectStory(id) {
    const entry = storyThemesList.find((e) => e.gift.id === id);
    if (entry && !isClub && !entry.free) {
      closePlayer();
      window.dispatchEvent(new Event('trendy-open-unlock'));
      document.getElementById('packs')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    setStoryId(id);
    setSceneIdx(0);
    setElapsedInScene(0);
    setPlaying(true);
  }

  if (!open) {
    return (
      <div className="bedtime-cta-card" data-testid="bedtime-story-launcher">
        <div>
          <span className="bedtime-badge">
            <Moon size={12} aria-hidden="true" />{' '}
            {my ? 'အိပ်ရာဝင် ပုံပြင်ဗီဒီယို · $0 API' : 'BEDTIME STORY CINEMA · FREE VOICE'}
          </span>
          <h3>{my ? 'ညအိပ်ရာဝင် ပုံပြင်ဗီဒီယို ဖွင့်မယ်' : 'Play Bedtime Story Video'}</h3>
          <p>
            {my
              ? 'ဇာတ်ကောင်အစစ် ပုံ ၁၀ ပုံစီပါတဲ့ ပုံပြင် ၃၀ ကို ညအိပ်ရာဝင်ချိန် သာယာတဲ့ ဂီတသံ၊ အင်္ဂလိပ်အသံထွက်နဲ့ ဆက်တိုက်ဖွင့်ပြပေးပါမည်။'
              : 'Dim-lit animated story mode for bedtime — 10 real scenes per book, calm English voice narration, soft lullaby chimes & sleep timer.'}
          </p>
        </div>
        <button
          type="button"
          className="bedtime-launch-btn"
          onClick={() => openPlayer(storyId)}
          data-testid="bedtime-open-btn"
        >
          <Play size={16} aria-hidden="true" />
          {my ? 'အိပ်ရာဝင် ပုံပြင် ဖွင့်မယ်' : 'Start Bedtime Story'}
        </button>
      </div>
    );
  }

  const pct = Math.min(100, (elapsedInScene / paceSec) * 100);
  const sleepLabel = sleepLeftSec > 0
    ? `${Math.floor(sleepLeftSec / 60)}:${String(sleepLeftSec % 60).padStart(2, '0')}`
    : '';

  return (
    <div className="bedtime-overlay" role="dialog" aria-modal="true" aria-label="Bedtime Story Cinema" data-testid="bedtime-overlay">
      <div className="bedtime-topbar">
        <div className="bedtime-title-wrap">
          <Moon size={18} color="#ffd166" />
          <div>
            <strong>{storyTitleEn}</strong>
            <small>{storyTitleMy} · Scene {sceneIdx + 1}/{pages.length}</small>
          </div>
        </div>
        <div className="bedtime-topbar-right">
          {sleepLabel && <span className="bedtime-sleep-pill">🌙 {sleepLabel}</span>}
          <button type="button" className="bedtime-icon-btn" onClick={closePlayer} aria-label="Close bedtime player">
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="bedtime-stage">
        <div className="bedtime-frame">
          <img
            key={`${storyId}-${sceneIdx}`}
            src={`/coloring-art/${page?.artId}.png`}
            alt={page?.en || ''}
            className={`bedtime-img ${playing ? 'is-animating' : ''}`}
          />
        </div>
        <div className="bedtime-captions">
          {(captionMode === 'en' || captionMode === 'both') && page?.story?.en && (
            <p className="bedtime-cap-en">{page.story.en}</p>
          )}
          {(captionMode === 'my' || captionMode === 'both') && page?.story?.my && (
            <p className="bedtime-cap-my" lang="my">{page.story.my}</p>
          )}
        </div>
        <div className="bedtime-progress">
          <span style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="bedtime-controls">
        <div className="bedtime-transport">
          <button
            type="button"
            className="bedtime-round-btn"
            onClick={() => { setSceneIdx((i) => Math.max(0, i - 1)); setElapsedInScene(0); }}
            aria-label="Previous scene"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            className="bedtime-play-btn"
            onClick={() => setPlaying((v) => !v)}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause size={22} /> : <Play size={22} />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            className="bedtime-round-btn"
            onClick={() => { setSceneIdx((i) => (i + 1) % pages.length); setElapsedInScene(0); }}
            aria-label="Next scene"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="bedtime-options">
          <select value={storyId} onChange={(e) => selectStory(e.target.value)} aria-label="Choose bedtime story">
            {storyThemesList.map(({ gift, theme, free }) => (
              <option key={gift.id} value={gift.id}>
                {!free && !isClub ? '🔒 VIP · ' : ''}{theme.label.en} ({theme.label.my})
              </option>
            ))}
          </select>

          <select value={paceSec} onChange={(e) => setPaceSec(Number(e.target.value))} aria-label="Story pacing">
            {PACES.map((p) => (
              <option key={p.id} value={p.id}>{my ? p.my : p.en}</option>
            ))}
          </select>

          <select value={sleepMin} onChange={(e) => setSleepMin(Number(e.target.value))} aria-label="Sleep timer">
            {SLEEP_TIMERS.map((t) => (
              <option key={t.id} value={t.id}>Timer: {t.label}</option>
            ))}
          </select>

          <button
            type="button"
            className={`bedtime-chip ${narrate ? 'is-on' : ''}`}
            onClick={() => setNarrate((v) => !v)}
          >
            {narrate ? <Volume2 size={14} /> : <VolumeX size={14} />} Voice
          </button>
          <button
            type="button"
            className={`bedtime-chip ${lullaby ? 'is-on' : ''}`}
            onClick={() => setLullaby((v) => !v)}
          >
            <Music size={14} /> Lullaby
          </button>
          <button
            type="button"
            className="bedtime-chip is-on"
            onClick={() => setCaptionMode((m) => (m === 'both' ? 'en' : m === 'en' ? 'my' : 'both'))}
          >
            Subtitles: {captionMode === 'both' ? 'EN + MY' : captionMode.toUpperCase()}
          </button>
        </div>
      </div>
    </div>
  );
}
