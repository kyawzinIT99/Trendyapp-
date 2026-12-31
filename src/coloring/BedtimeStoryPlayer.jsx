import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft, ChevronRight, Maximize2, Minimize2, Moon, Music, Pause, Play, Sparkles, Volume2, VolumeX, X,
} from 'lucide-react';
import { THEMES } from './catalog.js';
import { gifts } from '../gift/offers.js';
import { isStoryFree, useClubAccess } from '../services/clubAccess.js';
import { tallyOnce } from '../report.js';

const VOICE_SPEEDS = [
  { id: 'sleepy', rate: 0.62, msPerWord: 760, beatPauseMs: 950, en: 'Speed: Very Slow (0.62×)', my: 'အသံ: အလွန်ဖြည်းဖြည်း (0.62×)' },
  { id: 'story', rate: 0.72, msPerWord: 640, beatPauseMs: 750, en: 'Speed: Storyteller (0.72×)', my: 'အသံ: ပုံပြင်ပြောနှုန်း (0.72×)' },
  { id: 'gentle', rate: 0.82, msPerWord: 540, beatPauseMs: 550, en: 'Speed: Gentle (0.82×)', my: 'အသံ: ပုံမှန်နူးညံ့ (0.82×)' },
];

const SYNC_MODES = [
  { id: 'natural', pauseMs: 2200, en: 'Pause: 2s between scenes', my: 'နားချိန်: 2s' },
  { id: 'calm', pauseMs: 3400, en: 'Pause: 3.4s between scenes', my: 'နားချိန်: 3.4s' },
  { id: 'sleepy', pauseMs: 5500, en: 'Pause: 5.5s between scenes', my: 'နားချိန်: 5.5s' },
];

const SLEEP_TIMERS = [
  { id: 0, label: 'End of story' },
  { id: 10, label: '10 min' },
  { id: 20, label: '20 min' },
  { id: 30, label: '30 min' },
];

// Soft warm C-major pentatonic music-box lullaby (zero copyrighted music, $0 cost)
const LULLABY_NOTES = [261.63, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63];

// Vivid twilight glow palettes that cycle per scene so the bedroom cinema feels alive & warm
const SCENE_GLOWS = [
  ['#6366f1', '#f59e0b'],
  ['#0ea5e9', '#a855f7'],
  ['#ec4899', '#fbbf24'],
  ['#14b8a6', '#818cf8'],
  ['#f97316', '#f43f5e'],
];

// Deterministic starfield coordinates so SSR/renders never jitter
const STARS = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  left: `${(i * 37 + 11) % 96}%`,
  top: `${(i * 23 + 7) % 88}%`,
  size: i % 4 === 0 ? 4 : i % 2 === 0 ? 3 : 2,
  delay: `${(i * 0.43).toFixed(2)}s`,
  dur: `${(2.6 + (i % 5) * 0.7).toFixed(2)}s`,
}));

function tokenizeWords(text = '') {
  const tokens = [];
  const regex = /\S+/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    tokens.push({
      word: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

function findWordIndexByChar(tokens, charIndex) {
  if (!tokens.length) return -1;
  for (let i = 0; i < tokens.length; i += 1) {
    if (charIndex >= tokens[i].start && charIndex < tokens[i].end) return i;
    if (charIndex < tokens[i].start) return Math.max(0, i - 1);
  }
  return tokens.length - 1;
}

// Split a scene into natural storyteller sentence beats so pauses after . ! ? feel human & calm
function splitIntoBeats(tokens, startWord = 0) {
  const beats = [];
  let current = [];
  for (let i = startWord; i < tokens.length; i += 1) {
    current.push({ ...tokens[i], wordIndex: i });
    if (/[.!?…”"]$/.test(tokens[i].word) && i < tokens.length - 1) {
      beats.push(current);
      current = [];
    }
  }
  if (current.length) beats.push(current);
  return beats;
}

function pickBestEnglishVoice() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const preferred = [
    /samantha/i,
    /karen/i,
    /moira/i,
    /google uk english female/i,
    /google us english/i,
    /aria/i,
    /jenny/i,
    /serena/i,
    /daniel/i,
  ];
  for (const rx of preferred) {
    const found = voices.find((v) => rx.test(v.name));
    if (found) return found;
  }
  return voices.find((v) => /^en(-|_)/i.test(v.lang)) || voices[0];
}

export default function BedtimeStoryPlayer({ lang = 'en', launcher = true }) {
  const my = lang === 'my';
  const { isClub } = useClubAccess();

  const [open, setOpen] = useState(false);
  const [storyId, setStoryId] = useState(gifts[0]?.id || 'stars');
  const [sceneIdx, setSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [voiceSpeedId, setVoiceSpeedId] = useState('story');
  const [syncModeId, setSyncModeId] = useState('calm');
  const [captionMode, setCaptionMode] = useState(my ? 'both' : 'en'); // en | my | both
  const [narrate, setNarrate] = useState(true);
  const [lullaby, setLullaby] = useState(true);
  const [sleepMin, setSleepMin] = useState(0);
  const [sleepLeftSec, setSleepLeftSec] = useState(0);
  const [activeWordIdx, setActiveWordIdx] = useState(-1);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [beatProgress, setBeatProgress] = useState(0);
  const [speechSeed, setSpeechSeed] = useState({ token: 0, startWord: 0 });
  const [audioManifest, setAudioManifest] = useState({});
  const [usingAiVoice, setUsingAiVoice] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const overlayRef = useRef(null);
  const audioCtxRef = useRef(null);
  const voiceAudioRef = useRef(null);
  const startedUrlRef = useRef(''); // the voice file already started by the opening tap
  const lullabyTimerRef = useRef(null);
  const noteIdxRef = useRef(0);
  const advanceTimerRef = useRef(null);
  const safetyTimerRef = useRef(null);
  const boundarySeenRef = useRef(false);
  const filmstripRef = useRef(null);

  // Load studio-recorded AI mother-voice manifest once (tiny JSON, $0 replay forever)
  useEffect(() => {
    let active = true;
    fetch('/bedtime-audio/manifest.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.stories) setAudioManifest(data.stories);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const voiceSpeed = VOICE_SPEEDS.find((s) => s.id === voiceSpeedId) || VOICE_SPEEDS[1];
  const syncMode = SYNC_MODES.find((m) => m.id === syncModeId) || SYNC_MODES[1];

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
  const wordTokens = useMemo(() => tokenizeWords(page?.story?.en || ''), [page?.story?.en]);
  const [glowA, glowB] = SCENE_GLOWS[sceneIdx % SCENE_GLOWS.length];

  // Auto-scroll active scene thumbnail into view in the filmstrip
  useEffect(() => {
    if (!open || !filmstripRef.current) return;
    const active = filmstripRef.current.querySelector('[data-active="true"]');
    if (active) active.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [open, sceneIdx, storyId]);

  const clearAdvanceTimers = useCallback(() => {
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const ensureUnlockedAudio = useCallback(() => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!voiceAudioRef.current) {
      const a = new Audio();
      a.preload = 'auto';
      a.playsInline = true;
      a.setAttribute('playsinline', '');
      a.setAttribute('webkit-playsinline', '');
      voiceAudioRef.current = a;
    }
    return voiceAudioRef.current;
  }, []);

  const stopSpeech = useCallback(() => {
    clearAdvanceTimers();
    setIsSpeaking(false);
    setUsingAiVoice(false);
    if (voiceAudioRef.current) {
      try {
        voiceAudioRef.current.pause();
      } catch { /* ignore */ }
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
  }, [clearAdvanceTimers]);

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

  useEffect(() => { if (open) tallyOnce('story.open', storyId); }, [open, storyId]);

  const advanceScene = useCallback(() => {
    clearAdvanceTimers();
    setActiveWordIdx(-1);
    setBeatProgress(0);
    setSpeechSeed((s) => ({ token: s.token + 1, startWord: 0 }));
    setSceneIdx((idx) => {
      if (idx + 1 < pages.length) return idx + 1;
      tallyOnce('story.end', storyId);
      if (sleepMin > 0) {
        const accessible = storyThemesList.filter((e) => isClub || e.free);
        const cur = accessible.findIndex((e) => e.gift.id === storyId);
        const nextStory = accessible[(cur + 1) % accessible.length];
        if (nextStory) setStoryId(nextStory.gift.id);
        return 0;
      }
      setPlaying(false);
      return idx;
    });
  }, [clearAdvanceTimers, pages.length, sleepMin, storyThemesList, isClub, storyId]);

  // Soft Web Audio music-box lullaby (zero copyrighted music, $0 cost)
  useEffect(() => {
    if (!open || !playing || !lullaby) {
      stopLullaby();
      return undefined;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return undefined;
    try {
      let ctx;
      try {
        ctx = new AudioCtx({ latencyHint: 'playback' });
      } catch {
        ctx = new AudioCtx();
      }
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
        gain.gain.exponentialRampToValueAtTime(0.036, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);
        osc.connect(gain);
        gain.connect(audioCtxRef.current.destination);
        osc.start(now);
        osc.stop(now + 2.4);
      };

      playChime();
      lullabyTimerRef.current = setInterval(playChime, 2600);
    } catch { /* ignore Web Audio restrictions */ }
    return stopLullaby;
  }, [open, playing, lullaby, stopLullaby]);

  // Warm AI Mother Voice MP3 playback (when pre-recorded) with slow phrase-by-phrase fallback
  useEffect(() => {
    if (!open || !playing || !page?.story?.en || !wordTokens.length) {
      stopSpeech();
      return undefined;
    }

    const startWord = Math.min(Math.max(0, speechSeed.startWord), wordTokens.length - 1);
    const totalWords = wordTokens.length;
    const msPerWord = voiceSpeed.msPerWord;
    const beatPauseMs = voiceSpeed.beatPauseMs;
    const hasAiMp3 = narrate && Array.isArray(audioManifest[storyId]) && audioManifest[storyId].includes(sceneIdx);
    const mp3Url = `/bedtime-audio/${storyId}/${String(sceneIdx + 1).padStart(2, '0')}.mp3`;

    let cancelled = false;
    let beatTimer = null;
    let wordTimer = null;
    let fallbackSafety = null;
    let localAudio = null;
    let onLoadedMeta = null;
    let onPlaying = null;
    let onTimeUpdate = null;
    let onEnded = null;
    let onError = null;

    const clearBeatTimers = () => {
      if (beatTimer) { clearTimeout(beatTimer); beatTimer = null; }
      if (wordTimer) { clearInterval(wordTimer); wordTimer = null; }
      if (fallbackSafety) { clearTimeout(fallbackSafety); fallbackSafety = null; }
    };

    const finishScene = () => {
      if (cancelled) return;
      clearBeatTimers();
      setIsSpeaking(false);
      setActiveWordIdx(totalWords - 1);
      setBeatProgress(100);
      advanceTimerRef.current = setTimeout(() => {
        if (!cancelled) advanceScene();
      }, syncMode.pauseMs);
    };

    const startSpeechSynthesisFallback = () => {
      if (cancelled) return;
      setUsingAiVoice(false);
      const beats = splitIntoBeats(wordTokens, startWord);
      const canSpeak = narrate && typeof window !== 'undefined' && window.speechSynthesis;

      const playBeat = (beatIdx) => {
        if (cancelled) return;
        clearBeatTimers();
        const beat = beats[beatIdx];
        if (!beat || !beat.length) {
          finishScene();
          return;
        }

        const firstWordIdx = beat[0].wordIndex;
        const lastWordIdx = beat[beat.length - 1].wordIndex;
        const beatText = beat.map((t) => t.word).join(' ');
        const beatStartChar = beat[0].start;
        const estBeatMs = Math.max(1800, beat.length * msPerWord);

        boundarySeenRef.current = false;
        setActiveWordIdx(firstWordIdx);
        setBeatProgress(Math.round(((firstWordIdx + 0.3) / Math.max(1, totalWords)) * 100));

        let stepIdx = firstWordIdx;
        wordTimer = setInterval(() => {
          if (cancelled || boundarySeenRef.current) return;
          stepIdx = Math.min(lastWordIdx, stepIdx + 1);
          setActiveWordIdx(stepIdx);
          setBeatProgress(Math.min(97, Math.round(((stepIdx + 1) / Math.max(1, totalWords)) * 100)));
        }, msPerWord);

        const moveAfterBeat = () => {
          if (cancelled) return;
          clearBeatTimers();
          setIsSpeaking(false);
          setActiveWordIdx(lastWordIdx);
          setBeatProgress(Math.min(98, Math.round(((lastWordIdx + 1) / Math.max(1, totalWords)) * 100)));
          if (beatIdx + 1 < beats.length) {
            beatTimer = setTimeout(() => playBeat(beatIdx + 1), beatPauseMs);
          } else {
            finishScene();
          }
        };

        if (canSpeak) {
          try {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(beatText);
            const voice = pickBestEnglishVoice();
            if (voice) utter.voice = voice;
            utter.lang = voice?.lang || 'en-US';
            utter.rate = voiceSpeed.rate;
            utter.pitch = 1.0;

            utter.onstart = () => { if (!cancelled) setIsSpeaking(true); };
            utter.onboundary = (event) => {
              if (cancelled) return;
              if (typeof event.charIndex === 'number') {
                boundarySeenRef.current = true;
                const globalChar = beatStartChar + event.charIndex;
                const idx = findWordIndexByChar(wordTokens, globalChar);
                if (idx >= firstWordIdx && idx <= lastWordIdx) {
                  setActiveWordIdx(idx);
                  setBeatProgress(Math.min(97, Math.round(((idx + 1) / Math.max(1, totalWords)) * 100)));
                }
              }
            };
            let beatDone = false;
            const onceDone = () => {
              if (beatDone) return;
              beatDone = true;
              moveAfterBeat();
            };
            utter.onend = onceDone;
            utter.onerror = onceDone;

            setIsSpeaking(true);
            window.speechSynthesis.speak(utter);
            fallbackSafety = setTimeout(onceDone, estBeatMs + 7000);
          } catch {
            fallbackSafety = setTimeout(moveAfterBeat, estBeatMs);
          }
        } else {
          fallbackSafety = setTimeout(moveAfterBeat, estBeatMs);
        }
      };

      playBeat(0);
    };

    if (hasAiMp3) {
      // Reuse ONE unlocked HTMLAudioElement across all scenes so iOS Safari / Android Chrome never block scene 2+
      try {
        if (typeof window !== 'undefined' && window.speechSynthesis) {
          try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
        }
        const audio = ensureUnlockedAudio();
        if (!audio) {
          startSpeechSynthesisFallback();
        } else {
          localAudio = audio;
          let handledEnd = false;
          const finishOnce = () => {
            if (handledEnd || cancelled) return;
            handledEnd = true;
            finishScene();
          };

          onLoadedMeta = () => {
            if (cancelled || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
            if (startWord > 0) {
              audio.currentTime = (startWord / Math.max(1, totalWords)) * audio.duration;
            }
          };
          onPlaying = () => {
            if (cancelled) return;
            setUsingAiVoice(true);
            setIsSpeaking(true);
          };
          onTimeUpdate = () => {
            if (cancelled || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
            const ratio = Math.min(1, Math.max(0, audio.currentTime / audio.duration));
            const idx = Math.min(totalWords - 1, Math.floor(ratio * totalWords));
            setActiveWordIdx(idx);
            setBeatProgress(Math.round(ratio * 100));
          };
          onEnded = finishOnce;
          onError = () => {
            if (!handledEnd && !cancelled) {
              handledEnd = true;
              startSpeechSynthesisFallback();
            }
          };

          audio.addEventListener('loadedmetadata', onLoadedMeta);
          audio.addEventListener('playing', onPlaying);
          audio.addEventListener('timeupdate', onTimeUpdate);
          audio.addEventListener('ended', onEnded);
          audio.addEventListener('error', onError);

          // The opening tap has already asked for this file: asking again can leave the sound stuck at 0.
          const alreadyStarted = startedUrlRef.current === mp3Url && startWord === 0 && !audio.error;
          startedUrlRef.current = '';
          if (!alreadyStarted) {
            audio.pause();
            audio.src = mp3Url;
            audio.currentTime = 0;
          }
          audio.playbackRate = voiceSpeed.id === 'sleepy' ? 0.90 : voiceSpeed.id === 'gentle' ? 1.08 : 1.0;
          if (!alreadyStarted) audio.load();
          else if (!audio.paused && audio.readyState > 2) setIsSpeaking(true);

          setUsingAiVoice(true);
          setActiveWordIdx(startWord);
          const playPromise = audio.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              if (!handledEnd && !cancelled) {
                handledEnd = true;
                startSpeechSynthesisFallback();
              }
            });
          }

          // Preload next scene's MP3 silently so transitions are instant on mobile
          const nextIdx = sceneIdx + 1;
          if (nextIdx < pages.length && Array.isArray(audioManifest[storyId]) && audioManifest[storyId].includes(nextIdx)) {
            const nextUrl = `/bedtime-audio/${storyId}/${String(nextIdx + 1).padStart(2, '0')}.mp3`;
            fetch(nextUrl, { cache: 'force-cache' }).catch(() => {});
          }
        }
      } catch {
        startSpeechSynthesisFallback();
      }
    } else {
      startSpeechSynthesisFallback();
    }

    return () => {
      cancelled = true;
      clearBeatTimers();
      clearAdvanceTimers();
      setIsSpeaking(false);
      setUsingAiVoice(false);
      if (localAudio) {
        if (onLoadedMeta) localAudio.removeEventListener('loadedmetadata', onLoadedMeta);
        if (onPlaying) localAudio.removeEventListener('playing', onPlaying);
        if (onTimeUpdate) localAudio.removeEventListener('timeupdate', onTimeUpdate);
        if (onEnded) localAudio.removeEventListener('ended', onEnded);
        if (onError) localAudio.removeEventListener('error', onError);
        try {
          localAudio.pause();
        } catch { /* ignore */ }
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
      }
    };
  }, [
    open,
    playing,
    narrate,
    storyId,
    sceneIdx,
    speechSeed.token,
    speechSeed.startWord,
    page?.story?.en,
    wordTokens,
    voiceSpeed.id,
    voiceSpeed.rate,
    voiceSpeed.msPerWord,
    voiceSpeed.beatPauseMs,
    syncMode.pauseMs,
    audioManifest,
    ensureUnlockedAudio,
    pages.length,
    advanceScene,
    stopSpeech,
    clearAdvanceTimers,
  ]);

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

  const toggleExpand = useCallback(() => {
    setIsExpanded((prev) => {
      const next = !prev;
      try {
        if (next && overlayRef.current?.requestFullscreen && !document.fullscreenElement) {
          overlayRef.current.requestFullscreen().catch(() => {});
        } else if (!next && document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      } catch { /* fallback to CSS large-screen mode */ }
      return next;
    });
  }, []);

  // Keep UI state in sync if the user presses native browser Esc to leave fullscreen
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) setIsExpanded(false);
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Keyboard shortcuts when cinema is open
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (isExpanded) {
          setIsExpanded(false);
          if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
          }
          return;
        }
        setOpen(false);
        setPlaying(false);
        stopSpeech();
        stopLullaby();
      } else if ((e.key === 'f' || e.key === 'F') && e.target.tagName !== 'SELECT' && e.target.tagName !== 'INPUT') {
        e.preventDefault();
        toggleExpand();
      } else if (e.key === ' ' && e.target.tagName !== 'SELECT' && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        setPlaying((v) => !v);
      } else if (e.key === 'ArrowRight') {
        jumpToScene((sceneIdx + 1) % Math.max(1, pages.length));
      } else if (e.key === 'ArrowLeft') {
        jumpToScene(Math.max(0, sceneIdx - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function jumpToScene(idx) {
    clearAdvanceTimers();
    setSceneIdx(idx);
    setActiveWordIdx(0);
    setBeatProgress(0);
    setSpeechSeed((s) => ({ token: s.token + 1, startWord: 0 }));
    setPlaying(true);
  }

  function jumpToWord(wordIndex) {
    clearAdvanceTimers();
    setActiveWordIdx(wordIndex);
    setSpeechSeed((s) => ({ token: s.token + 1, startWord: wordIndex }));
    setPlaying(true);
  }

  function openPlayer(targetId = storyId) {
    // Unlock the single persistent Audio element right inside the user tap gesture (iOS/Android autoplay fix)
    const audio = ensureUnlockedAudio();
    if (audio && Array.isArray(audioManifest[targetId]) && audioManifest[targetId].includes(0)) {
      try {
        startedUrlRef.current = `/bedtime-audio/${targetId}/01.mp3`;
        audio.src = startedUrlRef.current;
        audio.play().catch(() => {});
      } catch { /* ignore */ }
    }
    setStoryId(targetId);
    setSceneIdx(0);
    setActiveWordIdx(0);
    setBeatProgress(0);
    setSpeechSeed((s) => ({ token: s.token + 1, startWord: 0 }));
    setPlaying(true);
    setOpen(true);
  }

  function closePlayer() {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    setIsExpanded(false);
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
      return;
    }
    setStoryId(id);
    setSceneIdx(0);
    setActiveWordIdx(0);
    setBeatProgress(0);
    setSpeechSeed((s) => ({ token: s.token + 1, startWord: 0 }));
    setPlaying(true);
  }

  // The "AI Voice" button on a story card plays that story. Same tap, so phones allow the sound.
  const playStoryRef = useRef(null);
  useEffect(() => {
    playStoryRef.current = (id) => {
      const entry = storyThemesList.find((e) => e.gift.id === id);
      if (!entry) return;
      if (!isClub && !entry.free) { window.dispatchEvent(new Event('trendy-open-unlock')); return; }
      openPlayer(id);
    };
  });
  useEffect(() => {
    const onPlay = (event) => playStoryRef.current?.(event.detail);
    window.addEventListener('trendy-play-story', onPlay);
    return () => window.removeEventListener('trendy-play-story', onPlay);
  }, []);

  // Vivid launcher poster stack (3 real full-color story covers)
  const previewCovers = useMemo(
    () => storyThemesList.slice(0, 3).map((e) => e.gift.id),
    [storyThemesList],
  );

  if (!open && !launcher) return null;
  if (!open) {
    return (
      <div className="bedtime-cta-card" data-testid="bedtime-story-launcher">
        <div className="bedtime-cta-stars" aria-hidden="true">
          {STARS.slice(0, 10).map((s) => (
            <span
              key={s.id}
              className="bedtime-twinkle"
              style={{
                left: s.left, top: s.top, width: s.size, height: s.size,
                animationDelay: s.delay, animationDuration: s.dur,
              }}
            />
          ))}
        </div>

        <div className="bedtime-cta-posters" aria-hidden="true">
          {previewCovers.map((id, i) => (
            <img
              key={id}
              src={`/story-thumbs/${id}.webp`}
              alt=""
              className={`bedtime-poster bedtime-poster-${i}`}
              loading="lazy"
            />
          ))}
        </div>

        <div className="bedtime-cta-copy">
          <span className="bedtime-badge">
            <Sparkles size={12} aria-hidden="true" />{' '}
            {my ? 'အိပ်ရာဝင် ပုံပြင်ဗီဒီယို · အသံစာသားတိုက်ရိုက်' : 'BEDTIME STORY CINEMA · WORD-SYNCED VOICE'}
          </span>
          <h3>{my ? 'ညအိပ်ရာဝင် ပုံပြင်ဗီဒီယို ဖွင့်မယ်' : 'Vivid Bedtime Story Cinema'}</h3>
          <p>
            {my
              ? 'စာလုံးတိုင်း အလင်းပြပေးပြီး အသံနှင့်ဗီဒီယို အချိန်ကိုက်ပြောင်းပေးမည့် ပုံပြင် ၃၅ — ဇာတ်ကောင်အစစ် ၁၀ ပုံစီ၊ သာယာတဲ့ ဂီတသံနှင့် အိပ်ချိန်သတ်မှတ်စက် ပါဝင်သည်။'
              : 'Zero-gap voice-synced story video with glowing karaoke word highlights, 10-scene visual index strip, soft lullaby chimes & twilight starlight UI.'}
          </p>
        </div>

        <button
          type="button"
          className="bedtime-launch-btn"
          onClick={() => openPlayer(storyId)}
          data-testid="bedtime-open-btn"
        >
          <Play size={16} fill="currentColor" aria-hidden="true" />
          {my ? 'အိပ်ရာဝင် ပုံပြင် ဖွင့်မယ်' : 'Start Bedtime Cinema'}
        </button>
      </div>
    );
  }

  const sleepLabel = sleepLeftSec > 0
    ? `${Math.floor(sleepLeftSec / 60)}:${String(sleepLeftSec % 60).padStart(2, '0')}`
    : '';

  return (
    <div
      ref={overlayRef}
      className={`bedtime-overlay ${isExpanded ? 'is-expanded' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Bedtime Story Cinema"
      data-testid="bedtime-overlay"
      style={{ '--glow-a': glowA, '--glow-b': glowB }}
    >
      {/* Ambient Twilight Starfield & Aurora Bokeh */}
      <div className="bedtime-sky" aria-hidden="true">
        <div className="bedtime-aurora bedtime-aurora-a" />
        <div className="bedtime-aurora bedtime-aurora-b" />
        {STARS.map((s) => (
          <span
            key={s.id}
            className="bedtime-twinkle"
            style={{
              left: s.left, top: s.top, width: s.size, height: s.size,
              animationDelay: s.delay, animationDuration: s.dur,
            }}
          />
        ))}
      </div>

      {/* Top Glass Header */}
      <div className="bedtime-topbar">
        <div className="bedtime-title-wrap">
          <img
            src={`/story-thumbs/${currentEntry?.gift?.id || 'stars'}.webp`}
            alt=""
            className="bedtime-cover-pill"
          />
          <div>
            <strong>{my ? storyTitleMy : storyTitleEn}</strong>
            <small>
              {my ? `${storyTitleEn} · Scene ${sceneIdx + 1}/${pages.length}` : `Scene ${sceneIdx + 1} / ${pages.length}`}
            </small>
          </div>
        </div>
        <div className="bedtime-topbar-right">
          {usingAiVoice && (
            <span className="bedtime-sleep-pill" title="Pre-recorded warm mother-like AI narration ($0 replay)">
              ✨ AI Mother Voice
            </span>
          )}
          {isSpeaking && (
            <span className="bedtime-eq" aria-label="Narrator speaking">
              <i /><i /><i /><i /><i />
            </span>
          )}
          {sleepLabel && <span className="bedtime-sleep-pill">🌙 {sleepLabel}</span>}
          <button
            type="button"
            className={`bedtime-expand-btn ${isExpanded ? 'is-on' : ''}`}
            onClick={toggleExpand}
            aria-label={isExpanded ? 'Exit large screen' : 'Expand to large screen'}
            data-testid="bedtime-expand-btn"
          >
            {isExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            <span>{isExpanded ? (my ? 'ပုံမှန်ပြန်' : 'Exit Full') : (my ? 'ဖန်သားပြင်ကြီး' : 'Large Screen')}</span>
          </button>
          <button
            type="button"
            className="bedtime-icon-btn"
            onClick={closePlayer}
            aria-label="Close bedtime player"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Main Cinema Stage */}
      <div className="bedtime-stage">
        <div className="bedtime-frame-wrap">
          <div className="bedtime-halo" aria-hidden="true" />
          <div className="bedtime-frame" onClick={() => setPlaying((v) => !v)} title="Tap to play/pause">
            <img
              key={`${storyId}-${sceneIdx}`}
              src={`/coloring-art/${page?.artId}.png`}
              alt={page?.en || ''}
              className={`bedtime-img ${playing ? 'is-animating' : ''}`}
            />
            <span className="bedtime-scene-chip">
              <Moon size={12} aria-hidden="true" /> {sceneIdx + 1} / {pages.length}
            </span>
            {page?.en && (
              <span className="bedtime-label-chip">{page.en}</span>
            )}
          </div>
        </div>

        {/* Karaoke Word-Synced Story Index Captions */}
        <div className="bedtime-captions" aria-live="polite">
          {(captionMode === 'en' || captionMode === 'both') && wordTokens.length > 0 && (
            <p className="bedtime-cap-en" data-testid="bedtime-karaoke-words">
              {wordTokens.map((tok, i) => {
                const state = i === activeWordIdx
                  ? 'is-active'
                  : i < activeWordIdx
                    ? 'is-spoken'
                    : 'is-upcoming';
                return (
                  <button
                    key={`${sceneIdx}-${i}-${tok.start}`}
                    type="button"
                    className={`bedtime-word ${state}`}
                    onClick={() => jumpToWord(i)}
                    title="Tap word to read from here"
                  >
                    {tok.word}
                  </button>
                );
              })}
            </p>
          )}
          {(captionMode === 'my' || captionMode === 'both') && page?.story?.my && (
            <p className="bedtime-cap-my" lang="my">{page.story.my}</p>
          )}
        </div>

        {/* Synced Progress Line */}
        <div className="bedtime-progress" aria-label="Scene progress">
          <span style={{ width: `${beatProgress}%` }} />
        </div>

        {/* Interactive 10-Scene Visual Story Index Filmstrip */}
        <div className="bedtime-filmstrip" ref={filmstripRef} role="tablist" aria-label="Story scenes index">
          {pages.map((p, idx) => {
            const active = idx === sceneIdx;
            const done = idx < sceneIdx;
            return (
              <button
                key={`${storyId}-thumb-${idx}`}
                type="button"
                role="tab"
                aria-selected={active}
                data-active={active ? 'true' : 'false'}
                className={`bedtime-thumb ${active ? 'is-active' : done ? 'is-done' : ''}`}
                onClick={() => jumpToScene(idx)}
                title={`${idx + 1}. ${p.en || p.story?.en || ''}`}
              >
                <img src={`/coloring-art/thumbs/${p.artId}.webp`} alt="" loading="lazy" />
                <span>{idx + 1}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Control Dock */}
      <div className="bedtime-controls">
        <div className="bedtime-transport">
          <button
            type="button"
            className="bedtime-round-btn"
            onClick={() => jumpToScene(Math.max(0, sceneIdx - 1))}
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
            {playing ? <Pause size={22} /> : <Play size={22} fill="currentColor" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            className="bedtime-round-btn"
            onClick={() => jumpToScene((sceneIdx + 1) % pages.length)}
            aria-label="Next scene"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="bedtime-options">
          <select value={storyId} onChange={(e) => selectStory(e.target.value)} aria-label="Choose bedtime story">
            {storyThemesList.map(({ gift, theme, free }) => {
              const hasAi = Array.isArray(audioManifest[gift.id]) && audioManifest[gift.id].length > 0;
              return (
                <option key={gift.id} value={gift.id}>
                  {!free && !isClub ? '🔒 VIP · ' : ''}{hasAi ? '✨ AI Voice · ' : ''}{my ? `${theme.label.my} (${theme.label.en})` : theme.label.en}
                </option>
              );
            })}
          </select>

          <select value={voiceSpeedId} onChange={(e) => setVoiceSpeedId(e.target.value)} aria-label="Voice speed">
            {VOICE_SPEEDS.map((s) => (
              <option key={s.id} value={s.id}>{my ? s.my : s.en}</option>
            ))}
          </select>

          <select value={syncModeId} onChange={(e) => setSyncModeId(e.target.value)} aria-label="Pause between scenes">
            {SYNC_MODES.map((m) => (
              <option key={m.id} value={m.id}>{my ? m.my : m.en}</option>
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
          {my && (
            <button
              type="button"
              className="bedtime-chip is-on"
              onClick={() => setCaptionMode((m) => (m === 'both' ? 'en' : m === 'en' ? 'my' : 'both'))}
            >
              {captionMode === 'both' ? 'EN + MY' : captionMode.toUpperCase()}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
