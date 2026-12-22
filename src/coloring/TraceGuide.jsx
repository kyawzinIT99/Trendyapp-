import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import guides from 'virtual:tracing-art';

const CACHE = 'trendy-trace-v1';

async function loadGuide(src, signal) {
  // Only store versioned public guides, never uploads, previews or failed responses.
  const cache = src.endsWith('.webp') && src.includes('/assets/')
    ? await cachesForGuides() : null;
  const cached = await cache?.match(src).catch(() => null);
  const response = cached || await fetch(src, { signal, cache: 'no-cache' });
  if (!response.ok) throw new Error('Guide unavailable');
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
  } catch (error) {
    URL.revokeObjectURL(url);
    if (cached) cache.delete(src).catch(() => {});
    throw error;
  }
  if (cache && !cached) cache.put(src, new Response(blob)).catch(() => {});
  return url;
}

async function cachesForGuides() {
  try { return await caches.open(CACHE); }
  catch { return null; }
}

export default function TraceGuide({ artId, opacity, my, onLoad, imgStyle }) {
  const primary = guides[artId];
  const embedded = primary.startsWith('data:');
  const [src, setSrc] = useState(embedded ? primary : '');
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (embedded) return;
    let stopped = false;
    let objectUrl;
    let controller;
    let timer;
    const sources = [primary, primary, '/coloring-art/' + artId + '.png',
      '/coloring-art/thumbs/' + artId + '.webp'];

    async function attempt(i) {
      controller = new AbortController();
      timer = setTimeout(() => controller.abort(), 6000);
      try {
        objectUrl = await loadGuide(sources[i], controller.signal);
        clearTimeout(timer);
        if (stopped) URL.revokeObjectURL(objectUrl);
        else setSrc(objectUrl);
      } catch {
        clearTimeout(timer);
        if (stopped) return;
        if (i + 1 === sources.length) setFailed(true);
        else timer = setTimeout(() => attempt(i + 1), 250 * (i + 1));
      }
    }
    attempt(0);
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [artId, embedded, retry, primary]);

  if (src) return <img src={src} alt="" className="draw-trace-bg" onLoad={onLoad} style={{ opacity, ...imgStyle }} draggable={false} />;
  if (!failed) return <progress className="draw-guide-status" aria-label={my ? 'ပုံဖွင့်နေသည်' : 'Loading picture'} />;
  return (
    <button type="button" className="draw-tool-btn draw-guide-status" onClick={() => {
      setFailed(false);
      setRetry(n => n + 1);
    }}>
      <RefreshCw size={16} /> {my ? 'ပုံကို ပြန်ဖွင့်မယ်' : 'Retry picture'}
    </button>
  );
}
