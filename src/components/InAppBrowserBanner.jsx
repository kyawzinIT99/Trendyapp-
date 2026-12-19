import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, X } from 'lucide-react';

export function detectInAppBrowser(ua = '') {
  const s = String(ua || '');
  if (!s) return { isInApp: false, appName: '', isAndroid: false, isIos: false };
  const isAndroid = /Android/i.test(s);
  const isIos = /iPhone|iPad|iPod/i.test(s);
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A|FBSV/i.test(s)) {
    return { isInApp: true, appName: 'Facebook', isAndroid, isIos };
  }
  if (/Instagram/i.test(s)) {
    return { isInApp: true, appName: 'Instagram', isAndroid, isIos };
  }
  if (/Messenger|Orca-Android/i.test(s)) {
    return { isInApp: true, appName: 'Messenger', isAndroid, isIos };
  }
  return { isInApp: false, appName: '', isAndroid, isIos };
}

function buildCleanUrl() {
  if (typeof window === 'undefined') return 'https://trendyshop.app/';
  try {
    const url = new URL(window.location.href);
    for (const key of ['session_id', 'vip', 'code']) url.searchParams.delete(key);
    return url.href;
  } catch {
    return 'https://trendyshop.app/';
  }
}

export default function InAppBrowserBanner({ lang = 'en' }) {
  const my = lang === 'my';
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const info = useMemo(() => {
    if (typeof navigator === 'undefined') return { isInApp: false, appName: '', isAndroid: false, isIos: false };
    return detectInAppBrowser(navigator.userAgent);
  }, []);

  if (!info.isInApp || dismissed) return null;

  const url = buildCleanUrl();
  const displayUrl = url.replace(/^https?:\/\//i, '').slice(0, 44);
  const androidIntentUrl = info.isAndroid
    ? `intent://${url.replace(/^https?:\/\//i, '')}#Intent;scheme=https;package=com.android.chrome;end`
    : '';

  async function handleCopy() {
    let success = false;
    try {
      await navigator.clipboard.writeText(url);
      success = true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      try { success = document.execCommand('copy'); } catch { /* Offer manual copy below. */ }
      ta.remove();
    }
    setCopyFailed(!success);
    setCopied(success);
    if (success) setTimeout(() => setCopied(false), 2600);
  }

  return (
    <div
      data-testid="in-app-browser-banner"
      role="region"
      aria-label={my ? 'Browser တွင် ဖွင့်ရန်' : 'Open in browser'}
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 9999,
        width: '100%',
        boxSizing: 'border-box',
        padding: '10px 12px',
        background: 'linear-gradient(135deg, #1b1340 0%, #0d3a35 100%)',
        color: '#f8fafc',
        borderBottom: '2px solid #ffd166',
        display: 'grid',
        gap: '8px',
        fontFamily: '"Plus Jakarta Sans", "Noto Sans Myanmar", sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
        <div style={{ fontSize: '12.5px', lineHeight: 1.4 }}>
          <strong style={{ color: '#ffd166', display: 'block', marginBottom: '2px' }}>
            {my
              ? `🌐 ${info.appName} ထဲထက် Chrome / Safari မှာ ဖွင့်ရင် ပိုချောမွေ့ပါတယ်`
              : `🌐 Smooth scrolling & voice work best in ${info.isIos ? 'Safari' : 'Chrome'}`}
          </strong>
          <span style={{ opacity: 0.9 }}>
            {my
              ? 'အောက်က လင့်ခ်ကို ကူးယူပြီး Browser မှာ ဖွင့်ပါ (သို့) ညာဘက်အပေါ် ⋮ → Open in Browser နှိပ်ပါ။'
              : `Tap ⋮ / ••• → Open in external browser, or copy our link:`}
          </span>
          <code
            style={{
              display: 'inline-block',
              marginLeft: '4px',
              padding: '1px 6px',
              borderRadius: '6px',
              background: 'rgba(255,255,255,0.14)',
              color: '#7ef9d4',
              fontSize: '11.5px',
              wordBreak: 'break-all',
            }}
          >
            {displayUrl}
          </code>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={() => setDismissed(true)}
          style={{
            flex: 'none',
            width: '28px',
            height: '28px',
            borderRadius: '8px',
            border: '1px solid rgba(255,255,255,0.22)',
            background: 'rgba(255,255,255,0.08)',
            color: '#ffffff',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={14} />
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {androidIntentUrl && (
          <a
            href={androidIntentUrl}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '999px',
              background: '#ffd166',
              color: '#1b1340',
              fontWeight: 800,
              fontSize: '12px',
              textDecoration: 'none',
            }}
          >
            <ExternalLink size={13} />
            {my ? 'Chrome မှာ ဖွင့်မယ်' : 'Open in Chrome'}
          </a>
        )}
        <button
          type="button"
          data-testid="copy-studio-link"
          onClick={handleCopy}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '7px 12px',
            borderRadius: '999px',
            border: '1px solid rgba(255,255,255,0.3)',
            background: copied ? '#06d6a0' : 'rgba(255,255,255,0.12)',
            color: copied ? '#0b2d24' : '#ffffff',
            fontWeight: 700,
            fontSize: '12px',
            cursor: 'pointer',
          }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied
            ? (my ? 'လင့်ခ် ကူးပြီးပါပြီ!' : 'Link copied!')
            : (my ? 'လင့်ခ် ကူးမယ်' : 'Copy trendyshop.app link')}
        </button>
      </div>
      {copyFailed && (
        <label role="status" style={{ fontSize: 13 }}>
          {my ? 'လင့်ခ်ကို ရွေးပြီး ကူးပါ။' : 'Copy blocked. Select the link to copy it manually.'}
          <input type="text" readOnly value={url} onFocus={e => e.target.select()}
            style={{ display: 'block', width: '100%', boxSizing: 'border-box', fontSize: 16 }} />
        </label>
      )}
    </div>
  );
}
