import { canEncodeVideo } from 'mediabunny';

// H.264 formats every phone can play, best first. Many Android phones make only Main or Baseline,
// while the default asks for High, so a phone without High used to be told it cannot make videos.
const OTHERS = ['avc1.4d0028', 'avc1.42e028', 'avc1.4d001f', 'avc1.42001f'];

/** Extra encoder settings for the best H.264 this device can make ({} = the default), or null. */
export async function h264Format(size, can = canEncodeVideo) {
  for (const more of [{}, ...OTHERS.map(fullCodecString => ({ fullCodecString }))]) {
    try { if (await can('avc', { ...size, ...more })) return more; } catch { /* Try the next one. */ }
  }
  return null;
}
