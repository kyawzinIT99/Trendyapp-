import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Square, Upload } from 'lucide-react';
import { findSoundtrack, SOUNDTRACKS } from './soundtracks.js';
import { isBirthdayTrackFree } from '../services/clubAccess.js';
import { decodeTrack } from './voice.js';
import { TIMELINE } from './template.js';
import { readStudioLang, tStudio } from '../services/studioLocale.js';

const limit = TIMELINE.duration;
const stopTracks = stream => stream?.getTracks().forEach(track => track.stop());

export function VoiceGreeting({ voice, trackId, onTrack, mixMusic, onMixMusic, onChange, locked, onBusy, onPreview, supported, isClub = false, onRequireClub, language = 'en' }) {
  const uiLang = readStudioLang('en');
  const tr = (k, v) => tStudio(uiLang, k, v);
  const showMy = language === 'my' || language === 'both';
  const [phase, setPhase] = useState('idle');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const fileInput = useRef(null);
  const session = useRef(null);
  const canRecord = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  const activeTrack = trackId !== 'silent' ? findSoundtrack(trackId) : null;

  const finish = useCallback((current, message = '') => {
    if (!current) return;
    clearInterval(current.tick);
    clearTimeout(current.deadline);
    stopTracks(current.stream);
    if (session.current !== current) return;
    session.current = null;
    setPhase('idle');
    setError(message);
    onBusy(false);
  }, [onBusy]);

  function stop(current) {
    if (!current || current !== session.current) return;
    if (current.recorder?.state === 'recording') current.recorder.stop();
    stopTracks(current.stream);
    clearInterval(current.tick);
    clearTimeout(current.deadline);
    setPhase('processing');
  }

  useEffect(() => {
    function release() {
      const current = session.current;
      if (!current) return;
      session.current = null;
      clearInterval(current.tick);
      clearTimeout(current.deadline);
      if (current.recorder?.state === 'recording') current.recorder.stop();
      stopTracks(current.stream);
    }
    const leave = () => {
      if (session.current?.recorder?.state === 'recording') stop(session.current);
      else if (session.current && !session.current.recorder) finish(session.current);
    };
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      release();
    };
  }, [finish]);

  function begin(next) {
    const current = {};
    session.current = current;
    setError('');
    setPhase(next);
    onBusy(true);
    return current;
  }

  async function prepare(current, blob) {
    if (session.current !== current) return;
    setPhase('processing');
    try {
      const result = await decodeTrack(blob, Boolean(current.recorder));
      if (session.current === current) onChange(result);
      finish(current);
    } catch (err) {
      finish(current, err.message);
    }
  }

  async function record() {
    const current = begin('asking');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (session.current !== current) return stopTracks(stream);
      current.stream = stream;
      const recorder = new MediaRecorder(stream);
      current.recorder = recorder;
      const chunks = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => finish(current, 'Recording interrupted. Try again or choose a file.');
      recorder.onstop = () => {
        stopTracks(stream);
        clearInterval(current.tick);
        clearTimeout(current.deadline);
        prepare(current, new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type }));
      };
      recorder.start();
      const started = performance.now();
      setElapsed(0);
      setPhase('recording');
      current.tick = setInterval(() => setElapsed(Math.floor((performance.now() - started) / 1000)), 250);
      current.deadline = setTimeout(() => stop(current), limit * 1000);
    } catch {
      finish(current, 'Microphone unavailable. Allow microphone access or choose an audio file.');
    }
  }

  const previewLabel = voice
    ? (mixMusic && activeTrack ? `with voice + ${activeTrack.en}` : 'with family voice')
    : (activeTrack ? `with ${activeTrack.en}` : 'silently');

  return (
    <section className="bs-voice" aria-label="Family voice and birthday soundtrack">
      {!supported ? <p className="bs-note">Audio unavailable here. Open Birthday Studio in Chrome or Safari to export with sound.</p> : (
        <>
          <div className="bs-family" id="family-voice" data-testid="bs-family-voice">
            <h2><Mic size={24} aria-hidden="true" /> {tr('bd_family_voice')}</h2>
            <p>{tr('bd_voice_hint')}</p>
            <div className="bs-voice-actions">
              {phase === 'idle' && (
                <>
                  {canRecord && <button className="bs-btn bs-btn-primary" type="button" disabled={locked} onClick={record}>
                    <Mic size={20} /> {voice ? tr('bd_record_again') : tr('bd_record')}
                  </button>}
                  <button className="bs-btn bs-btn-secondary" type="button" disabled={locked} onClick={() => fileInput.current.click()}>
                    <Upload size={18} /> {voice ? tr('bd_replace_file') : tr('bd_choose_audio')}
                  </button>
                  <input ref={fileInput} type="file" hidden aria-label="Audio file" accept="audio/*,.m4a,.wav,.mp3,.ogg,.webm" onChange={event => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) prepare(begin('processing'), file);
                  }} />
                </>
              )}
              {phase === 'recording' && <button className="bs-btn bs-stop" type="button" onClick={() => stop(session.current)}>
                <Square size={14} fill="currentColor" /> Stop · {elapsed} / {limit}s
              </button>}
              {phase === 'asking' && <button className="bs-btn bs-btn-secondary" type="button" onClick={() => finish(session.current)}>Cancel microphone request</button>}
              {phase === 'processing' && <p role="status">Preparing your greeting…</p>}
            </div>
            {voice && phase === 'idle' && <div className="bs-meta">
              <span>{voice.duration.toFixed(1)}s · Included in video</span>
              <button type="button" className="bs-link" disabled={locked} onClick={() => { setError(''); onChange(null); }}>{tr('bd_remove_voice')}</button>
            </div>}
            {error && <p className="bs-error" role="alert">{error}</p>}
            <p>{tr('bd_voice_privacy')}</p>
          </div>

          <h2>{tr('bd_soundtrack')}</h2>
          <div className="bs-tracks" role="group" aria-label="Birthday soundtrack">
            {SOUNDTRACKS.map(track => {
              const vipLocked = !isClub && !isBirthdayTrackFree(track.id);
              return (
                <button
                  key={track.id}
                  type="button"
                  data-track={track.id}
                  className="bs-track-btn"
                  aria-pressed={trackId === track.id}
                  disabled={locked || phase !== 'idle'}
                  onClick={() => (vipLocked ? onRequireClub?.(`${track.en} Soundtrack`) : onTrack(track.id))}
                >
                  <span className="bs-track-head">
                    <span>{track.emoji} {track.en}</span>
                    <em>{vipLocked ? 'VIP' : track.mood}</em>
                  </span>
                  {showMy && <small>{track.my}</small>}
                </button>
              );
            })}
            <button
              type="button"
              data-track="silent"
              className="bs-track-btn"
              aria-pressed={trackId === 'silent'}
              disabled={locked || phase !== 'idle'}
              onClick={() => onTrack('silent')}
            >
              <span className="bs-track-head"><span>🔇 {tr('bd_silent_video')}</span><em>Mute</em></span>
              {showMy && <small>အသံမပါ</small>}
            </button>
          </div>

          {voice && activeTrack && (
            <label className="bs-music">
              <input type="checkbox" checked={mixMusic} disabled={locked || phase !== 'idle'}
                onChange={event => onMixMusic(event.target.checked)} />
              Keep soft {activeTrack.en} behind voice{showMy ? ' · နောက်ခံတီးလုံး တိုးတိုးထည့်မယ်' : ''}
            </label>
          )}
          {voice && !mixMusic && <p role="status">{tr('bd_family_voice_only')}</p>}

          {phase === 'idle' && (
            <button className="bs-btn bs-btn-secondary" disabled={locked} type="button" onClick={onPreview}>
              ▶ Preview card {previewLabel}
            </button>
          )}
        </>
      )}
    </section>
  );
}
