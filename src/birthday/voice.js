import { TIMELINE } from './template.js';
import birthdayTune from './birthday-chimes.mp3';

const limit = TIMELINE.duration;

// Decode once locally. Mono, 48 kHz keeps voice recordings consistent across phones.
export async function decodeTrack(blob, recorded) {
  if (!blob.size) throw new Error('The recording is empty. Please try again.');
  if (blob.size > 10 * 1024 * 1024) throw new Error('Choose an audio file under 10 MB.');
  const context = new OfflineAudioContext(1, 48000 * limit, 48000);
  const decoded = await context.decodeAudioData(await blob.arrayBuffer()).catch(() => {
    throw new Error('Could not read this recording. Try a WAV, MP3 or M4A file.');
  });
  if (!recorded && decoded.duration > limit + 0.1) throw new Error('Please choose a greeting of 30 seconds or less.');
  const source = context.createBufferSource();
  source.buffer = decoded;
  source.connect(context.destination);
  source.start(0);
  const buffer = await context.startRendering();
  if (!buffer.getChannelData(0).some(sample => Math.abs(sample) > 0.0001)) {
    throw new Error('No sound detected. Check the microphone or choose another file.');
  }
  return { blob, buffer, duration: Math.min(decoded.duration, limit) };
}

export async function loadBirthdaySong() {
  const response = await fetch(birthdayTune);
  // The iPhone app serves its own music files without a status, which reads as 0, not 200.
  if (!response.ok && response.status !== 0) throw new Error('The birthday song failed to load. Retry or turn off music.');
  return decodeTrack(await response.blob(), false);
}
