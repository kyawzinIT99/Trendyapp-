// On-device 2-video joiner powered by mediabunny + WebCodecs (H.264 MP4, faststart).
// Zero server uploads, $0 API cost, single-decoder memory discipline for mobile WebViews.
import {
  ALL_FORMATS,
  AudioBufferSink,
  AudioBufferSource,
  BlobSource,
  BufferTarget,
  CanvasSink,
  CanvasSource,
  Input,
  Mp4OutputFormat,
  Output,
  canEncodeAudio,
} from 'mediabunny';
import { h264Format } from '../services/videoFormat.js';

export const VIDEO_FPS = 30;
export const VIDEO_BITRATE = 2_400_000;
export const AUDIO_RATE = 48_000;
export const AUDIO_BITRATE = 96_000;
export const MAX_TOTAL_SEC = 90;
export const MAX_CLIP_SEC = 90;
export const FADE_SEC = 0.45;
export const MAX_EXPORT_MS = 180_000;

export const VIDEO_PRESETS = [
  { id: '9:16', label: '9:16 Story', my: '9:16 Story', width: 720, height: 1280 },
  { id: '1:1', label: '1:1 Square', my: '1:1 လေးထောင့်', width: 720, height: 720 },
  { id: '16:9', label: '16:9 Wide', my: '16:9 အကျယ်', width: 1280, height: 720 },
];

export function evenDim(n) {
  const v = Math.max(2, Math.round(Number(n) || 2));
  return v % 2 === 0 ? v : v - 1;
}

export function computeOutputSize(presetId = '9:16', refW = 720, refH = 1280) {
  const preset = VIDEO_PRESETS.find((p) => p.id === presetId);
  if (preset) return { width: preset.width, height: preset.height, id: preset.id };
  const w = Math.max(2, Number(refW) || 720);
  const h = Math.max(2, Number(refH) || 1280);
  const maxEdge = 1280;
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  return { width: evenDim(w * scale), height: evenDim(h * scale), id: 'auto' };
}

export function computeFitRect(srcW, srcH, dstW, dstH, fitMode = 'contain') {
  const sw = Math.max(1, Number(srcW) || 1);
  const sh = Math.max(1, Number(srcH) || 1);
  const dw = Math.max(1, Number(dstW) || 1);
  const dh = Math.max(1, Number(dstH) || 1);
  const scale = fitMode === 'cover'
    ? Math.max(dw / sw, dh / sh)
    : Math.min(dw / sw, dh / sh);
  const w = sw * scale;
  const h = sh * scale;
  return { x: (dw - w) / 2, y: (dh - h) / 2, w, h };
}

/**
 * Returns brightness multiplier (0..1) for fade transitions at the seam between clip 1 & 2.
 * Hard cut always returns 1.
 */
export function computeTransitionAlpha(localT, clipDuration, { transition = 'cut', isFirst = true, isLast = true, fadeSec = FADE_SEC } = {}) {
  if (transition !== 'fade' || fadeSec <= 0) return 1;
  const dur = Math.max(0.01, Number(clipDuration) || 0.01);
  const effFade = Math.min(fadeSec, dur * 0.4);
  let alpha = 1;
  if (!isFirst && localT < effFade) {
    alpha = Math.min(alpha, Math.max(0, localT / effFade));
  }
  if (!isLast && localT > dur - effFade) {
    alpha = Math.min(alpha, Math.max(0, (dur - localT) / effFade));
  }
  return alpha;
}

export function formatDuration(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return mins > 0
    ? `${mins}:${Math.floor(rem).toString().padStart(2, '0')}`
    : `${rem.toFixed(1)}s`;
}

/**
 * Downmixes multi-channel PCM arrays and linearly resamples to mono 48 kHz Float32Array.
 */
export function resampleToMono48k(channels, srcRate, targetRate = AUDIO_RATE) {
  if (!channels || channels.length === 0 || !channels[0]?.length) return new Float32Array(0);
  const srcLen = channels[0].length;
  const chCount = channels.length;
  const rate = Math.max(8000, Number(srcRate) || targetRate);
  const outLen = Math.max(1, Math.round((srcLen / rate) * targetRate));
  const out = new Float32Array(outLen);
  const ratio = rate / targetRate;
  for (let i = 0; i < outLen; i += 1) {
    const pos = i * ratio;
    const i0 = Math.min(srcLen - 1, Math.floor(pos));
    const i1 = Math.min(srcLen - 1, i0 + 1);
    const frac = pos - i0;
    let sum = 0;
    for (let c = 0; c < chCount; c += 1) {
      const ch = channels[c];
      const v0 = ch[i0] || 0;
      const v1 = ch[i1] || 0;
      sum += v0 + (v1 - v0) * frac;
    }
    const sample = sum / chCount;
    out[i] = sample > 1 ? 1 : (sample < -1 ? -1 : sample);
  }
  return out;
}

export function applyEdgeFadePcm(pcm, sampleRate = AUDIO_RATE, fadeSec = 0.04, { fadeIn = false, fadeOut = false } = {}) {
  if (!pcm || pcm.length === 0) return pcm;
  const n = Math.min(Math.floor(pcm.length / 2), Math.round(sampleRate * fadeSec));
  if (n <= 0) return pcm;
  if (fadeIn) {
    for (let i = 0; i < n; i += 1) pcm[i] *= i / n;
  }
  if (fadeOut) {
    for (let i = 0; i < n; i += 1) pcm[pcm.length - 1 - i] *= i / n;
  }
  return pcm;
}

export function validateClipPair(metaA, metaB) {
  if (!metaA || !metaB) return { ok: false, reason: 'missing' };
  const total = (Number(metaA.duration) || 0) + (Number(metaB.duration) || 0);
  if (total <= 0.1) return { ok: false, reason: 'empty', total };
  if (total > MAX_TOTAL_SEC + 0.05) return { ok: false, reason: 'too_long', total };
  return { ok: true, total };
}

export async function canJoinVideos() {
  if (typeof window === 'undefined' || typeof window.VideoEncoder === 'undefined' || typeof window.VideoDecoder === 'undefined') {
    return false;
  }
  return Boolean(await h264Format({ width: 720, height: 1280, bitrate: VIDEO_BITRATE }));
}

async function pickAudioCodec() {
  if (typeof AudioBuffer === 'undefined') return null;
  for (const codec of ['aac', 'opus']) {
    const ok = await canEncodeAudio(codec, {
      numberOfChannels: 1, sampleRate: AUDIO_RATE, bitrate: AUDIO_BITRATE,
    }).catch(() => false);
    if (ok) return codec;
  }
  return null;
}

/**
 * Probes video dimensions & duration safely using an HTMLVideoElement (fast & cross-browser).
 */
export function probeVideoFile(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    };

    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Could not read video metadata.'));
    }, 10_000);

    video.onloadedmetadata = () => {
      clearTimeout(timer);
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;
      cleanup();
      if (!width || !height || !duration) {
        reject(new Error('Unsupported or empty video file.'));
        return;
      }
      resolve({ duration, width, height });
    };
    video.onerror = () => {
      clearTimeout(timer);
      cleanup();
      reject(new Error('This video format cannot be opened on this device.'));
    };
    video.src = url;
  });
}

async function extractClipAudioMono48k(input, durationSec) {
  const track = await input.getPrimaryAudioTrack();
  const targetLen = Math.max(1, Math.round(durationSec * AUDIO_RATE));
  if (!track) return { pcm: new Float32Array(targetLen), hasAudio: false };
  const canDecode = await track.canDecode().catch(() => false);
  if (!canDecode) return { pcm: new Float32Array(targetLen), hasAudio: false };

  const out = new Float32Array(targetLen);
  const sink = new AudioBufferSink(track);
  let wrote = false;
  for await (const wrapped of sink.buffers(0, durationSec)) {
    const buf = wrapped?.buffer;
    if (!buf || !buf.length) continue;
    const channels = [];
    for (let c = 0; c < buf.numberOfChannels; c += 1) channels.push(buf.getChannelData(c));
    const mono = resampleToMono48k(channels, buf.sampleRate, AUDIO_RATE);
    const startIdx = Math.max(0, Math.round((wrapped.timestamp || 0) * AUDIO_RATE));
    const avail = Math.min(mono.length, targetLen - startIdx);
    if (avail > 0) {
      out.set(mono.subarray(0, avail), startIdx);
      wrote = true;
    }
  }
  return { pcm: out, hasAudio: wrote };
}

function drawFrameFitted(ctx, srcCanvas, dstW, dstH, fitMode, alpha) {
  ctx.save();
  ctx.fillStyle = '#0b1116';
  ctx.fillRect(0, 0, dstW, dstH);
  if (fitMode === 'contain' && srcCanvas) {
    // Subtle dark-blurred backdrop effect using scaled copy behind main frame.
    const coverRect = computeFitRect(srcCanvas.width, srcCanvas.height, dstW, dstH, 'cover');
    ctx.globalAlpha = 0.28 * alpha;
    ctx.drawImage(srcCanvas, coverRect.x, coverRect.y, coverRect.w, coverRect.h);
    ctx.fillStyle = 'rgba(8, 12, 18, 0.45)';
    ctx.fillRect(0, 0, dstW, dstH);
  }
  if (srcCanvas) {
    const rect = computeFitRect(srcCanvas.width, srcCanvas.height, dstW, dstH, fitMode);
    ctx.globalAlpha = alpha;
    ctx.drawImage(srcCanvas, rect.x, rect.y, rect.w, rect.h);
  }
  ctx.restore();
}

/**
 * Joins two video Blobs/Files sequentially into a single H.264 MP4 Blob on-device.
 */
export async function joinTwoVideos({
  clipA,
  clipB,
  preset = '9:16',
  fitMode = 'contain',
  transition = 'fade',
  mute = false,
  onProgress,
  signal,
} = {}) {
  if (!clipA?.blob || !clipB?.blob) throw new Error('Please choose two video clips.');
  if (!(await canJoinVideos())) {
    throw new Error('This device/browser does not support on-device MP4 video merging yet.');
  }

  const started = performance.now();
  const outSize = computeOutputSize(preset, clipA.width, clipA.height);
  const { width, height } = outSize;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });

  const openInput = (blob) => new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(blob),
  });

  // 1) Inspect durations & decode audio one clip at a time (keeps RAM low).
  const clips = [clipA, clipB];
  const durations = [];
  const audioChunks = [];
  let anyAudio = false;

  for (let idx = 0; idx < clips.length; idx += 1) {
    if (signal?.aborted) throw new DOMException('Merge cancelled', 'AbortError');
    const inp = openInput(clips[idx].blob);
    try {
      const vTrack = await inp.getPrimaryVideoTrack();
      if (!vTrack) throw new Error(`Clip ${idx + 1} has no video track.`);
      const canDecV = await vTrack.canDecode().catch(() => false);
      if (!canDecV) {
        throw new Error(`Clip ${idx + 1} uses a codec this device cannot decode (try MP4 H.264).`);
      }
      const metaDur = (await inp.getDurationFromMetadata().catch(() => null)) || clips[idx].duration || 0;
      const dur = metaDur > 0 ? metaDur : (await vTrack.computeDuration().catch(() => clips[idx].duration || 0));
      if (dur <= 0.1) throw new Error(`Clip ${idx + 1} appears empty.`);
      durations.push(dur);

      if (!mute) {
        try {
          const { pcm, hasAudio } = await extractClipAudioMono48k(inp, dur);
          applyEdgeFadePcm(pcm, AUDIO_RATE, transition === 'fade' ? 0.35 : 0.03, {
            fadeIn: idx > 0,
            fadeOut: idx === 0,
          });
          audioChunks.push(pcm);
          if (hasAudio) anyAudio = true;
        } catch {
          audioChunks.push(new Float32Array(Math.max(1, Math.round(dur * AUDIO_RATE))));
        }
      }
    } finally {
      inp.dispose?.();
    }
    onProgress?.(0.08 * (idx + 1));
  }

  const totalDur = durations[0] + durations[1];
  if (totalDur > MAX_TOTAL_SEC + 0.5) {
    throw new Error(`Total length (${totalDur.toFixed(1)}s) exceeds the ${MAX_TOTAL_SEC}s on-device limit.`);
  }

  // Build single stitched mono 48kHz PCM track if audio is enabled & present.
  let mergedPcm = null;
  let audioCodec = null;
  let audioSkipped = false;
  if (!mute && anyAudio) {
    audioCodec = await pickAudioCodec();
    if (audioCodec) {
      const lenA = audioChunks[0]?.length || 0;
      const lenB = audioChunks[1]?.length || 0;
      mergedPcm = new Float32Array(lenA + lenB);
      if (audioChunks[0]) mergedPcm.set(audioChunks[0], 0);
      if (audioChunks[1]) mergedPcm.set(audioChunks[1], lenA);
    } else {
      audioSkipped = true;
    }
  }

  // 2) Encode stitched video frames sequentially (one decoder open at a time).
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new BufferTarget(),
  });
  const videoSource = new CanvasSource(canvas, {
    codec: 'avc',
    ...await h264Format({ width: canvas.width, height: canvas.height, bitrate: VIDEO_BITRATE }),
    bitrate: VIDEO_BITRATE,
    keyFrameInterval: 2,
    alpha: 'discard',
    latencyMode: 'quality',
  });
  output.addVideoTrack(videoSource, { frameRate: VIDEO_FPS });

  let audioSource = null;
  if (mergedPcm && audioCodec) {
    audioSource = new AudioBufferSource({ codec: audioCodec, bitrate: AUDIO_BITRATE });
    output.addAudioTrack(audioSource);
  }

  const totalFrames = Math.max(1, Math.round(totalDur * VIDEO_FPS));
  const frameStep = 1 / VIDEO_FPS;
  const timeout = setTimeout(() => { output.cancel().catch(() => {}); }, MAX_EXPORT_MS);

  try {
    await output.start();
    let globalFrame = 0;
    let audioSecSent = 0;

    for (let idx = 0; idx < clips.length; idx += 1) {
      const dur = durations[idx];
      const clipFrameCount = Math.max(1, Math.round(dur * VIDEO_FPS));
      const inp = openInput(clips[idx].blob);
      try {
        const vTrack = await inp.getPrimaryVideoTrack();
        const sink = new CanvasSink(vTrack, {
          width,
          height,
          fit: fitMode === 'cover' ? 'cover' : 'contain',
          poolSize: 2,
        });
        const timestamps = [];
        for (let f = 0; f < clipFrameCount; f += 1) {
          timestamps.push(Math.min(Math.max(0, dur - 0.001), f * frameStep));
        }

        let localFrame = 0;
        let lastFrameCanvas = null;
        for await (const wrapped of sink.canvasesAtTimestamps(timestamps)) {
          if (signal?.aborted) throw new DOMException('Merge cancelled', 'AbortError');
          if (output.state === 'canceled') throw new Error('Merge took too long and was stopped.');
          const srcCanvas = wrapped?.canvas || lastFrameCanvas;
          if (wrapped?.canvas) lastFrameCanvas = wrapped.canvas;
          const localT = localFrame * frameStep;
          const globalT = globalFrame * frameStep;

          // Interleave mono audio chunks alongside video frames (exact length avoids trailing silence).
          if (audioSource && mergedPcm && globalFrame % VIDEO_FPS === 0) {
            const offset = audioSecSent * AUDIO_RATE;
            if (offset < mergedPcm.length) {
              const chunkLen = Math.min(AUDIO_RATE, mergedPcm.length - offset);
              const ab = new AudioBuffer({ length: chunkLen, numberOfChannels: 1, sampleRate: AUDIO_RATE });
              const data = ab.getChannelData(0);
              data.set(mergedPcm.subarray(offset, offset + chunkLen), 0);
              await audioSource.add(ab);
              audioSecSent += 1;
            }
          }

          const alpha = computeTransitionAlpha(localT, dur, {
            transition,
            isFirst: idx === 0,
            isLast: idx === clips.length - 1,
          });
          drawFrameFitted(ctx, srcCanvas, width, height, fitMode, alpha);
          await videoSource.add(globalT, frameStep);

          localFrame += 1;
          globalFrame += 1;
          if (globalFrame % 10 === 0 || globalFrame === totalFrames) {
            onProgress?.(0.16 + 0.8 * Math.min(1, globalFrame / totalFrames));
          }
        }
      } finally {
        inp.dispose?.();
      }
    }

    // Flush any remaining sub-second audio tail.
    if (audioSource && mergedPcm) {
      while (audioSecSent * AUDIO_RATE < mergedPcm.length) {
        const offset = audioSecSent * AUDIO_RATE;
        const chunkLen = Math.min(AUDIO_RATE, mergedPcm.length - offset);
        const ab = new AudioBuffer({ length: chunkLen, numberOfChannels: 1, sampleRate: AUDIO_RATE });
        ab.getChannelData(0).set(mergedPcm.subarray(offset, offset + chunkLen), 0);
        await audioSource.add(ab);
        audioSecSent += 1;
      }
    }

    await output.finalize();
    onProgress?.(1);
    const buffer = output.target.buffer;
    const blob = new Blob([buffer], { type: 'video/mp4' });
    return {
      blob,
      bytes: blob.size,
      ms: performance.now() - started,
      duration: totalDur,
      width,
      height,
      hasAudio: Boolean(audioSource),
      audioSkipped,
    };
  } catch (err) {
    if (output.state !== 'canceled' && output.state !== 'finalized') {
      await output.cancel().catch(() => {});
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
