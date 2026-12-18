import { useState } from 'react';
import { ArrowRight, Crown, LockOpen, X } from 'lucide-react';
import { useClubAccess } from '../services/clubAccess.js';

export default function ClubGateBanner({
  featureLabel = 'Trendy Studio Club VIP feature',
  lang = 'en',
  onClose,
  onUnlocked,
  plansHref = './#packs',
  openInNewTab = false,
}) {
  const my = lang === 'my';
  const { unlockWithCode } = useClubAccess();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError(my ? 'CLUB-XXXX-XXXX ကုဒ် ထည့်ပါ။' : 'Enter your CLUB-XXXX-XXXX code.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await unlockWithCode(trimmed);
      onUnlocked?.(result);
      onClose?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      data-testid="club-gate"
      role="region"
      aria-label={my ? 'Trendy Club VIP သော့ဖွင့်ရန်' : 'Trendy Club VIP Unlock'}
      style={{
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box',
        padding: '14px',
        borderRadius: '14px',
        background: 'linear-gradient(135deg, #0d1f23 0%, #0a3c35 100%)',
        color: '#f6faf8',
        border: '1.5px solid #d9a441',
        display: 'grid',
        gap: '10px',
        textAlign: 'left',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
        <div style={{ display: 'grid', gap: '4px', minWidth: 0 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              width: 'fit-content',
              padding: '2px 8px',
              borderRadius: '999px',
              background: '#d9a441',
              color: '#0d1f23',
              fontSize: '10.5px',
              fontWeight: 800,
              letterSpacing: '0.04em',
            }}
          >
            <Crown size={12} /> CLUB VIP
          </span>
          <strong style={{ fontSize: '14.5px', lineHeight: 1.35, color: '#ffffff' }}>
            {my
              ? `${featureLabel} — Trendy Studio Club ဖြင့် ဖွင့်ပါ`
              : `Unlock ${featureLabel} with Trendy Studio Club`}
          </strong>
          <small style={{ fontSize: '12px', lineHeight: 1.45, color: '#cbe9df' }}>
            {my
              ? 'အခမဲ့ Demo တွင် ပုံ ၁၆ ပုံ၊ ပုံပြင် ၅ ပုဒ်နှင့် မွေးနေ့ PNG အခမဲ့သုံးနိုင်ပါသည်။ VIP ဖြင့် အားလုံးဖွင့်နိုင်ပါပြီ။'
              : 'Free Demo includes 16 starter scenes, 5 Story Books & Birthday PNG. Club VIP unlocks all 66+ scenes, 30s MP4 & 6 soundtracks.'}
          </small>
        </div>
        {onClose && (
          <button
            type="button"
            aria-label={my ? 'ပိတ်မည်' : 'Close VIP prompt'}
            onClick={onClose}
            style={{
              flex: 'none',
              width: '32px',
              height: '32px',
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
            <X size={15} />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <input
          type="text"
          value={code}
          onChange={e => setCode(e.target.value.toUpperCase())}
          placeholder="CLUB-XXXX-XXXX"
          aria-label="Club VIP code"
          autoComplete="off"
          spellCheck="false"
          style={{
            flex: '1 1 160px',
            minWidth: 0,
            minHeight: '40px',
            padding: '7px 10px',
            borderRadius: '8px',
            border: '1px solid #d9a441',
            background: '#ffffff',
            color: '#142e33',
            fontWeight: 700,
            fontSize: '13px',
            boxSizing: 'border-box',
          }}
        />
        <button
          type="submit"
          disabled={busy}
          style={{
            minHeight: '40px',
            padding: '7px 12px',
            borderRadius: '8px',
            border: 0,
            background: '#d9a441',
            color: '#0d1f23',
            fontWeight: 800,
            fontSize: '13px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            cursor: 'pointer',
          }}
        >
          <LockOpen size={14} />
          {busy ? (my ? 'စစ်ဆေးနေ...' : 'Checking...') : (my ? 'VIP ဖွင့်မည်' : 'Unlock VIP')}
        </button>
      </form>

      {error && (
        <p role="alert" style={{ margin: 0, color: '#fecaca', fontSize: '12px', fontWeight: 700 }}>
          {error}
        </p>
      )}

      <a
        href={plansHref}
        {...(openInNewTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          width: 'fit-content',
          color: '#f3c86d',
          fontSize: '12.5px',
          fontWeight: 700,
          textDecoration: 'underline',
        }}
      >
        {my ? 'Trendy Club ဝင်ရန် (A$4.99/လ မှစ၍)' : 'Join Trendy Club (from A$4.99/mo)'}
        <ArrowRight size={14} />
      </a>
    </div>
  );
}
