import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight, Download, Film, Share2, ShieldCheck, Trash2, Upload, Volume2, VolumeX, X,
} from 'lucide-react';
import {
  MAX_TOTAL_SEC,
  VIDEO_PRESETS,
  canJoinVideos,
  formatDuration,
  joinTwoVideos,
  probeVideoFile,
  validateClipPair,
} from './videoJoiner.js';
import { saveBlobFile, shareBlobFile } from '../services/nativeDownload.js';
import './video-joiner.css';

function fmtBytes(n) {
  if (!n) return '';
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function VideoJoinerModal({ open, lang = 'en', initialClipA = null, onClose }) {
  const my = lang === 'my';
  const inputARef = useRef(null);
  const inputBRef = useRef(null);
  const abortRef = useRef(null);

  const [supported, setSupported] = useState(null);
  const [clipA, setClipA] = useState(null);
  const [clipB, setClipB] = useState(null);
  const [preset, setPreset] = useState('9:16');
  const [fitMode, setFitMode] = useState('contain');
  const [transition, setTransition] = useState('fade');
  const [mute, setMute] = useState(false);

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    canJoinVideos().then(setSupported);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, busy, onClose]);

  useEffect(() => {
    if (!open || !initialClipA?.blob) return undefined;
    let active = true;
    const url = URL.createObjectURL(initialClipA.blob);
    probeVideoFile(initialClipA.blob)
      .then((meta) => {
        if (!active) { URL.revokeObjectURL(url); return; }
        setClipA({
          blob: initialClipA.blob,
          name: initialClipA.name || 'clip-1.mp4',
          url,
          ...meta,
        });
      })
      .catch(() => {
        URL.revokeObjectURL(url);
      });
    return () => { active = false; };
  }, [open, initialClipA]);

  useEffect(() => () => {
    if (clipA?.url) URL.revokeObjectURL(clipA.url);
    if (clipB?.url) URL.revokeObjectURL(clipB.url);
    if (result?.url) URL.revokeObjectURL(result.url);
    abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!open) return null;

  function clearResult() {
    if (result?.url) URL.revokeObjectURL(result.url);
    setResult(null);
    setStatus('');
  }

  function clearClip(slot) {
    if (slot === 'a') {
      if (clipA?.url) URL.revokeObjectURL(clipA.url);
      setClipA(null);
    } else {
      if (clipB?.url) URL.revokeObjectURL(clipB.url);
      setClipB(null);
    }
    clearResult();
    setError('');
  }

  async function handlePick(slot, file) {
    if (!file) return;
    setError('');
    clearResult();
    try {
      const meta = await probeVideoFile(file);
      const url = URL.createObjectURL(file);
      const item = { blob: file, name: file.name || 'video.mp4', url, ...meta };
      if (slot === 'a') {
        if (clipA?.url) URL.revokeObjectURL(clipA.url);
        setClipA(item);
      } else {
        if (clipB?.url) URL.revokeObjectURL(clipB.url);
        setClipB(item);
      }
    } catch (err) {
      setError(err?.message || (my ? 'ဤဗီဒီယိုဖိုင်ကို ဖွင့်မရပါ။ MP4 ဖိုင်ဖြင့် စမ်းပါ။' : 'Could not open this video. Try an MP4 file.'));
    }
  }

  function handleSwap() {
    const prevA = clipA;
    const prevB = clipB;
    setClipA(prevB);
    setClipB(prevA);
    clearResult();
  }

  const pair = validateClipPair(clipA, clipB);
  const totalSec = (clipA?.duration || 0) + (clipB?.duration || 0);
  const overLimit = Boolean(clipA && clipB && pair.reason === 'too_long');

  async function handleMerge() {
    if (!clipA || !clipB || !pair.ok || busy) return;
    setError('');
    setStatus('');
    clearResult();
    setBusy(true);
    setProgress(0.02);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const merged = await joinTwoVideos({
        clipA,
        clipB,
        preset,
        fitMode,
        transition,
        mute,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });
      const url = URL.createObjectURL(merged.blob);
      setResult({
        ...merged,
        url,
        filename: `trendy-merged-${Date.now()}.mp4`,
      });
      if (merged.audioSkipped) {
        setStatus(my ? 'ဗီဒီယိုပေါင်းပြီးပါပြီ (ဤစက်တွင် အသံ encode မရသဖြင့် အသံတိတ်ဖြင့် သိမ်းထားသည်)' : 'Joined! Audio was omitted because this browser cannot encode AAC/Opus.');
      } else {
        setStatus(my ? '✓ ဗီဒီယို ၂ ခု ပေါင်းစပ်ပြီးပါပြီ!' : '✓ Both videos merged into 1 MP4!');
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        setStatus(my ? 'ရပ်တန့်လိုက်ပါပြီ' : 'Merge cancelled.');
      } else {
        setError(err?.message || (my ? 'ဗီဒီယိုပေါင်းစပ်မှု မအောင်မြင်ပါ' : 'Could not merge these videos.'));
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  async function handleSave() {
    if (!result?.blob) return;
    const res = await saveBlobFile(result.blob, result.filename);
    if (res?.ok) {
      setStatus(my ? `✓ သိမ်းပြီးပါပြီ (${res.location || 'Gallery'})` : `✓ Saved to ${res.location || 'device'}!`);
    } else if (!res?.cancelled) {
      setError(res?.error || (my ? 'သိမ်းမရပါ' : 'Could not save MP4.'));
    }
  }

  async function handleShare() {
    if (!result?.blob) return;
    const res = await shareBlobFile(result.blob, result.filename, 'Trendy Studio Video');
    if (!res?.ok && !res?.cancelled && res?.error) {
      setError(res.error);
    }
  }

  function renderSlot(slot, clip, inputRef, label) {
    return (
      <div className={`vj-slot ${clip ? 'has-clip' : ''}`} data-testid={`vj-slot-${slot}`}>
        <div className="vj-slot-head">
          <span className="vj-slot-tag">{label}</span>
          {clip && !busy && (
            <button type="button" className="vj-slot-remove" onClick={() => clearClip(slot)} aria-label={`Remove ${label}`}>
              <Trash2 size={13} />
            </button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          hidden
          accept="video/mp4,video/webm,video/quicktime,video/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void handlePick(slot, f);
          }}
        />
        {clip ? (
          <>
            <video src={`${clip.url}#t=0.1`} className="vj-thumb" muted playsInline preload="metadata" />
            <span className="vj-slot-meta" title={clip.name}>
              {formatDuration(clip.duration)} · {clip.width}×{clip.height} · {fmtBytes(clip.blob?.size)}
            </span>
          </>
        ) : (
          <button type="button" className="vj-pick-btn" disabled={busy} onClick={() => inputRef.current?.click()}>
            <Upload size={18} />
            <span>{my ? 'ဗီဒီယို ရွေးမည်' : 'Choose Video'}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className="vj-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={my ? 'ဗီဒီယို ၂ ခု ပေါင်းမည်' : 'Join 2 Videos'}
      data-testid="video-joiner-modal"
      onClick={() => { if (!busy) onClose?.(); }}
    >
      <div className="vj-modal" onClick={(e) => e.stopPropagation()}>
        <div className="vj-head">
          <div className="vj-title-wrap">
            <span className="vj-eyebrow"><Film size={12} /> {my ? '100% ဖုန်းထဲတွင်သာ' : '100% ON-DEVICE · $0 SERVER'}</span>
            <h3>{my ? 'ဗီဒီယို ၂ ခု ဆက်မည်' : 'Join 2 Videos'}</h3>
          </div>
          <button type="button" className="vj-close" disabled={busy} onClick={onClose} aria-label="Close video joiner">
            <X size={18} />
          </button>
        </div>

        <div className="vj-body">
          <p className="vj-note">
            <ShieldCheck size={15} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              {my
                ? 'မွေးနေ့ကတ် MP4 + မိသားစုဗီဒီယို သို့မဟုတ် Time-Lapse + ပြီးစီးပုံ ၂ ခုကို ဆာဗာသို့ မတင်ဘဲ MP4 ၁ ဖိုင်တည်း ပေါင်းပေးပါသည်။'
                : 'Stitch a Birthday Card MP4 + family clip, or a Paint Time-Lapse + finished reel, privately on your phone.'}
            </span>
          </p>

          {supported === false && (
            <p className="vj-note is-warn" role="alert">
              {my
                ? 'ဤ Browser တွင် On-device MP4 merge မရသေးပါ။ Chrome / Safari နောက်ဆုံးဗားရှင်း သို့မဟုတ် Trendy App ဖြင့် သုံးပါ။'
                : 'This browser does not support WebCodecs MP4 merging yet. Please use the latest Chrome, Safari, or the Trendy Studio app.'}
            </p>
          )}

          <div className="vj-slots">
            {renderSlot('a', clipA, inputARef, my ? 'ဗီဒီယို ၁' : 'Clip 1')}
            <button
              type="button"
              className="vj-swap"
              disabled={busy || (!clipA && !clipB)}
              onClick={handleSwap}
              title={my ? 'အစီအစဉ် လဲမည်' : 'Swap order'}
              aria-label="Swap clip order"
            >
              <ArrowLeftRight size={16} />
            </button>
            {renderSlot('b', clipB, inputBRef, my ? 'ဗီဒီယို ၂' : 'Clip 2')}
          </div>

          <div className="vj-controls">
            <div className="vj-control-row">
              <span>{my ? 'အချိုး' : 'Size'}</span>
              <div className="vj-chips">
                {VIDEO_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={busy}
                    className={`vj-chip ${preset === p.id ? 'is-active' : ''}`}
                    onClick={() => { setPreset(p.id); clearResult(); }}
                  >
                    {my ? p.my : p.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="vj-control-row">
              <span>{my ? 'ဘောင်ညှိ' : 'Framing'}</span>
              <div className="vj-chips">
                <button type="button" disabled={busy} className={`vj-chip ${fitMode === 'contain' ? 'is-active' : ''}`} onClick={() => { setFitMode('contain'); clearResult(); }}>
                  {my ? 'အပြည့်ပြ (Fit)' : 'Fit'}
                </button>
                <button type="button" disabled={busy} className={`vj-chip ${fitMode === 'cover' ? 'is-active' : ''}`} onClick={() => { setFitMode('cover'); clearResult(); }}>
                  {my ? 'ဖြတ်အပြည့် (Fill)' : 'Fill'}
                </button>
              </div>
            </div>
            <div className="vj-control-row">
              <span>{my ? 'အကူးအပြောင်း' : 'Transition'}</span>
              <div className="vj-chips">
                <button type="button" disabled={busy} className={`vj-chip ${transition === 'fade' ? 'is-active' : ''}`} onClick={() => { setTransition('fade'); clearResult(); }}>
                  {my ? '0.45s မှိန်ပြောင်း' : '0.45s Fade'}
                </button>
                <button type="button" disabled={busy} className={`vj-chip ${transition === 'cut' ? 'is-active' : ''}`} onClick={() => { setTransition('cut'); clearResult(); }}>
                  {my ? 'တိုက်ရိုက်ဆက် (Cut)' : 'Hard Cut'}
                </button>
                <button type="button" disabled={busy} className={`vj-chip ${mute ? 'is-active' : ''}`} onClick={() => { setMute((v) => !v); clearResult(); }}>
                  {mute ? <VolumeX size={13} style={{ verticalAlign: 'middle' }} /> : <Volume2 size={13} style={{ verticalAlign: 'middle' }} />} {mute ? (my ? 'အသံပိတ်' : 'Muted') : (my ? 'အသံဖွင့်' : 'Audio On')}
                </button>
              </div>
            </div>
          </div>

          <div className={`vj-meter ${overLimit ? 'is-over' : ''}`}>
            <span>{my ? 'စုစုပေါင်းကြာချိန်' : 'Total duration'}</span>
            <span>{formatDuration(totalSec)} / {MAX_TOTAL_SEC}s max</span>
          </div>

          {error && <p className="vj-error" role="alert">{error}</p>}
          {status && !error && <p className="vj-result-meta">{status}</p>}

          {busy ? (
            <div className="vj-progress-wrap">
              <div className="vj-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                <span style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <small>{Math.round(progress * 100)}% · {my ? 'MP4 ပေါင်းနေသည်…' : 'Joining clips on your device…'}</small>
              <button type="button" className="vj-secondary-btn" onClick={() => abortRef.current?.abort()}>
                {my ? 'ရပ်တန့်မည်' : 'Cancel'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="vj-primary-btn"
              data-testid="vj-merge-btn"
              disabled={!clipA || !clipB || !pair.ok || supported === false}
              onClick={handleMerge}
            >
              <Film size={17} />
              {my ? 'MP4 ၁ ဖိုင်တည်း ပေါင်းမည်' : 'Merge into 1 MP4'}
            </button>
          )}

          {result && (
            <div className="vj-result" data-testid="vj-result">
              <video src={result.url} controls playsInline />
              <p className="vj-result-meta">
                {formatDuration(result.duration)} · {result.width}×{result.height} · {fmtBytes(result.bytes)} · {(result.ms / 1000).toFixed(1)}s
              </p>
              <div className="vj-result-actions">
                <button type="button" className="vj-primary-btn" onClick={handleSave}>
                  <Download size={16} /> {my ? 'MP4 သိမ်းမည်' : 'Save MP4'}
                </button>
                <button type="button" className="vj-secondary-btn" onClick={handleShare}>
                  <Share2 size={16} /> {my ? 'မျှဝေမည်' : 'Share'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
