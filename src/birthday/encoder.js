// In-browser MP4 export: canvas frames -> WebCodecs H.264 -> MP4 (moov first / faststart).
// No server, no upload. Browsers without an H.264 WebCodecs encoder get a clear "not supported" result.
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeVideo } from 'mediabunny';
import { STAGE, TIMELINE } from './template.js';
import { drawFrame } from './renderer.js';

export const VIDEO_FPS = 30;
export const VIDEO_BITRATE = 2_000_000;
export const MAX_EXPORT_MS = 180_000; // hard cap on how long one export may run

export async function canExportMp4() {
  if (typeof window === 'undefined' || typeof window.VideoEncoder === 'undefined') return false;
  try {
    return await canEncodeVideo('avc', { width: STAGE.width, height: STAGE.height, bitrate: VIDEO_BITRATE });
  } catch {
    return false;
  }
}

/**
 * Render the 30-second video. Resolves with { blob, ms, bytes }.
 * onProgress(0..1) is called as frames are encoded. signal (AbortSignal) cancels.
 */
export async function exportMp4(layout, { renderOpts, onProgress, signal, failForTest = false } = {}) {
  const started = performance.now();
  const canvas = document.createElement('canvas');
  canvas.width = STAGE.width;
  canvas.height = STAGE.height;
  const ctx = canvas.getContext('2d', { alpha: false });

  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new BufferTarget(),
  });
  const source = new CanvasSource(canvas, {
    codec: 'avc',
    bitrate: VIDEO_BITRATE,
    keyFrameInterval: 2,
    alpha: 'discard',
    latencyMode: 'quality',
  });
  output.addVideoTrack(source, { frameRate: VIDEO_FPS });

  const timeout = setTimeout(() => { output.cancel().catch(() => {}); }, MAX_EXPORT_MS);
  const totalFrames = TIMELINE.duration * VIDEO_FPS;
  try {
    await output.start();
    for (let i = 0; i < totalFrames; i += 1) {
      if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
      if (output.state === 'canceled') throw new Error('Export took too long and was stopped');
      if (failForTest && i === Math.floor(totalFrames / 3)) throw new Error('Simulated render failure (test mode)');
      const t = i / VIDEO_FPS;
      drawFrame(ctx, t, layout, renderOpts);
      await source.add(t, 1 / VIDEO_FPS);
      if (i % 15 === 0) onProgress?.(i / totalFrames);
    }
    await output.finalize();
    onProgress?.(1);
    const buffer = output.target.buffer;
    const blob = new Blob([buffer], { type: 'video/mp4' });
    return { blob, ms: performance.now() - started, bytes: blob.size };
  } catch (error) {
    if (output.state !== 'canceled' && output.state !== 'finalized') {
      await output.cancel().catch(() => {});
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
