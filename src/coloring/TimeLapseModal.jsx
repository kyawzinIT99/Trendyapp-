import { useEffect, useRef, useState } from 'react';
import { tally } from '../report.js';
import { Download, Film, Pause, Play, RotateCcw, Share2, X } from 'lucide-react';
import { fill, initPaint, replayStrokeInRegion, stroke } from './paint.js';
import { softContext } from './softContext.js';
import { recordArtistEvent } from './artistProgress.js';
import { shareBlobFile } from '../services/nativeDownload.js';
import './art-joy.css';

const SPEEDS = [1, 2, 4];

export default function TimeLapseModal({ open, img, actions = [], title = 'Artwork', artId = 'art', language = 'en', onClose, onSaveBlob }) {
  const my = language === 'my';
  const canvasRef = useRef(null);
  const workRef = useRef(null);
  const layerRef = useRef(null);
  const rafRef = useRef(null);
  const idxRef = useRef(0);
  const playingRef = useRef(false);
  const recorderRef = useRef(null);

  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(2);
  const [step, setStep] = useState(0);
  const [recording, setRecording] = useState(false);
  const [status, setStatus] = useState('');

  const total = actions.length;

  function drawFrame(targetCanvas, workCanvas, outlineImg, showCredit = false) {
    const ctx = softContext(targetCanvas);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
    ctx.drawImage(workCanvas, 0, 0, targetCanvas.width, targetCanvas.height);
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(outlineImg, 0, 0, targetCanvas.width, targetCanvas.height);
    ctx.restore();
    if (showCredit) {
      ctx.save();
      ctx.fillStyle = 'rgba(13, 31, 35, 0.86)';
      ctx.fillRect(0, targetCanvas.height - 54, targetCanvas.width, 54);
      ctx.fillStyle = '#f3c86d';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Made with Trendy Studio · trendyshop.app`, targetCanvas.width / 2, targetCanvas.height - 20);
      ctx.restore();
    }
  }

  function resetCanvas() {
    if (!img || !canvasRef.current) return;
    const work = workRef.current || document.createElement('canvas');
    workRef.current = work;
    const layer = initPaint(work, img);
    layer.ctx.fillStyle = '#ffffff';
    layer.ctx.fillRect(0, 0, work.width, work.height);
    layerRef.current = layer;
    idxRef.current = 0;
    setStep(0);
    drawFrame(canvasRef.current, work, img, false);
  }

  function applyOneAction(action) {
    const layer = layerRef.current;
    if (!layer || !action) return;
    if (action.points) {
      if (action.inside) replayStrokeInRegion(layer.ctx, layer.outline, action);
      else stroke(layer.ctx, action);
    } else {
      fill(layer.ctx, layer.outline, action);
    }
  }

  useEffect(() => {
    if (!open || !img) return undefined;
    recordArtistEvent('replay');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.width = 720;
      canvas.height = 720;
    }
    resetCanvas();
    playingRef.current = true;
    setPlaying(true);
    setStatus('');

    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try { recorderRef.current.stop(); } catch { /* ignore */ }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, img]);

  useEffect(() => {
    if (!open || !img || !playing) return undefined;
    playingRef.current = true;
    let lastMs = 0;
    const baseDelay = total > 60 ? 35 : total > 25 ? 80 : 140;
    const delay = Math.max(16, baseDelay / speed);

    const tick = (now) => {
      if (!playingRef.current) return;
      if (idxRef.current >= total) {
        if (canvasRef.current && workRef.current) {
          drawFrame(canvasRef.current, workRef.current, img, true);
        }
        playingRef.current = false;
        setPlaying(false);
        return;
      }
      if (now - lastMs >= delay) {
        lastMs = now;
        const batch = speed >= 4 && total > 80 ? 2 : 1;
        for (let k = 0; k < batch && idxRef.current < total; k += 1) {
          applyOneAction(actions[idxRef.current]);
          idxRef.current += 1;
        }
        setStep(idxRef.current);
        if (canvasRef.current && workRef.current) {
          drawFrame(canvasRef.current, workRef.current, img, idxRef.current >= total);
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, img, playing, speed, total]);

  async function recordVideo(shareAfter = false) {
    const canvas = canvasRef.current;
    if (!canvas || !img || recording || !total) return;
    if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      setStatus(my
        ? 'ဤ Browser တွင် ဗီဒီယို မသိမ်းနိုင်ပါ — Replay ကို screen record ပြုလုပ်နိုင်ပါသည်။'
        : 'Video recording is not supported on this browser yet.');
      return;
    }

    setRecording(true);
    setPlaying(false);
    playingRef.current = false;
    setStatus(my ? 'ဗီဒီယို ဖန်တီးနေသည်…' : 'Recording time-lapse video…');

    const candidates = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    const mimeType = candidates.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
    const stream = canvas.captureStream(30);
    const chunks = [];
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 2_500_000 } : undefined);
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    const done = new Promise((resolve) => {
      recorder.onstop = () => resolve();
    });

    resetCanvas();
    recorder.start();

    const targetMs = Math.min(9000, Math.max(3000, total * 85));
    const stepDelay = Math.max(24, Math.floor(targetMs / total));
    for (let i = 0; i < total; i += 1) {
      applyOneAction(actions[i]);
      setStep(i + 1);
      drawFrame(canvas, workRef.current, img, false);
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, stepDelay));
    }
    // Hold finished masterpiece with subtle Trendy Studio end card for 1.6s
    drawFrame(canvas, workRef.current, img, true);
    await new Promise((r) => setTimeout(r, 1600));

    recorder.stop();
    await done;
    recorderRef.current = null;
    for (const t of stream.getTracks()) t.stop();

    const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
    const filename = `${artId}-timelapse.${ext}`;
    if (shareAfter) {
      const res = await shareBlobFile(blob, filename, `${title} · Trendy Studio Time-Lapse`);
      if (res?.ok) {
        tally('color.save');
        recordArtistEvent('save');
        setStatus(my ? 'Time-lapse ဗီဒီယို မျှဝေပြီးပါပြီ!' : 'Shared your time-lapse video!');
      } else if (!res?.cancelled) {
        onSaveBlob?.(blob, filename);
        setStatus(my ? 'Time-lapse ဗီဒီယို သိမ်းပြီးပါပြီ!' : `Saved ${filename}!`);
      } else {
        setStatus('');
      }
    } else {
      onSaveBlob?.(blob, filename);
      setStatus(my ? 'Time-lapse ဗီဒီယို သိမ်းပြီးပါပြီ!' : `Saved ${filename}!`);
    }
    setRecording(false);
  }

  if (!open) return null;
  const pct = total > 0 ? Math.round((step / total) * 100) : 0;

  return (
    <div className="joy-backdrop" role="dialog" aria-modal="true" aria-label="Time-Lapse Replay" onClick={onClose}>
      <div className="joy-modal is-dark" onClick={(e) => e.stopPropagation()}>
        <div className="joy-head">
          <h3><Film size={18} /> {my ? 'အချိန်တို ဗီဒီယို Replay' : `Time-Lapse · ${title}`}</h3>
          <button type="button" className="joy-close" onClick={onClose} aria-label="Close replay">
            <X size={18} />
          </button>
        </div>

        <div className="tl-stage">
          <canvas ref={canvasRef} />
        </div>

        <div className="tl-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <span style={{ width: `${pct}%` }} />
        </div>

        <div className="tl-controls">
          <div className="tl-group">
            <button
              type="button"
              className="tl-btn"
              disabled={recording}
              onClick={() => {
                if (idxRef.current >= total) resetCanvas();
                setPlaying((v) => !v);
              }}
            >
              {playing ? <Pause size={15} /> : <Play size={15} />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              className="tl-btn"
              disabled={recording}
              onClick={() => { resetCanvas(); setPlaying(true); }}
            >
              <RotateCcw size={15} /> Restart
            </button>
          </div>
          <div className="tl-group" role="group" aria-label="Playback speed">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                className={`tl-btn ${speed === s ? 'is-active' : ''}`}
                disabled={recording}
                onClick={() => setSpeed(s)}
              >
                {s}×
              </button>
            ))}
          </div>
        </div>

        <div className="joy-quick-row">
          <button
            type="button"
            className="tl-btn is-primary"
            style={{ flex: '1 1 160px', width: 'auto' }}
            disabled={recording || total === 0}
            onClick={() => recordVideo(false)}
          >
            <Download size={16} />
            {recording
              ? (my ? 'ပြုလုပ်နေသည်…' : 'Recording…')
              : (my ? 'ဗီဒီယို သိမ်းမည်' : 'Save Video')}
          </button>
          <button
            type="button"
            className="tl-btn is-active"
            style={{ flex: '1 1 160px', justifyContent: 'center', minHeight: 44 }}
            disabled={recording || total === 0}
            onClick={() => recordVideo(true)}
          >
            <Share2 size={16} />
            {my ? 'Social မျှဝေမည်' : 'Share Video'}
          </button>
        </div>

        <p className="tl-note">
          {status || `${step} / ${total} steps · Private & rendered right on your device`}
        </p>
      </div>
    </div>
  );
}
