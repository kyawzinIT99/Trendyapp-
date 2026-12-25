import { useState } from 'react';
import { ArrowRight, Crown, LockOpen, X } from 'lucide-react';
import { useClubAccess } from '../services/clubAccess.js';
import BuyPanel from '../shop/BuyPanel.jsx';
import { CLUB_CHECKOUT } from '../shop/checkout.js';
import { CLUB_PRODUCTS } from '../shop/products.js';

export default function ClubGateBanner({
  featureLabel = 'Trendy Studio Club VIP feature',
  lang = 'en',
  onClose,
  onUnlocked,
  plansHref = './#packs',
  openInNewTab = false,
}) {
  const my = lang === 'my';
  const { unlockWithCode, lastCode } = useClubAccess();
  const [code, setCode] = useState(() => lastCode || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function doUnlock(rawCode) {
    const trimmed = String(rawCode || '').trim();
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

  async function handleSubmit(event) {
    event.preventDefault();
    await doUnlock(code);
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
              ? `${featureLabel} — ကုဒ်တစ်ခုတည်းဖြင့် အားလုံးဖွင့်ပါ`
              : `1 Key Unlocks ALL — ${featureLabel}`}
          </strong>
          <small style={{ fontSize: '12px', lineHeight: 1.45, color: '#cbe9df' }}>
            {my
              ? 'CLUB-XXXX-XXXX တစ်ခုတည်းဖြင့် ဆေးခြယ်ပုံ (၇၉) + ပုံပြင် (၃၅) + မွေးနေ့ (၂၂ ပုံစံ · ၈ သီချင်း · 30s MP4 · Live AI Voice) အားလုံးပွင့်ပါပြီ။'
              : 'One CLUB-XXXX-XXXX key unlocks Painting (79), Stories (35), Birthday (22 themes · 8 songs · 30s MP4), and Live AI Voice.'}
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

      {lastCode && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setCode(lastCode);
            void doUnlock(lastCode);
          }}
          style={{
            width: 'fit-content',
            minHeight: '34px',
            padding: '5px 11px',
            borderRadius: '999px',
            border: '1px solid rgba(243, 200, 109, 0.7)',
            background: 'rgba(243, 200, 109, 0.16)',
            color: '#f3c86d',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {my ? `⚡ ပြန်ဖွင့်မည် · ${lastCode}` : `⚡ Quick Re-unlock · ${lastCode}`}
        </button>
      )}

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

      {CLUB_CHECKOUT ? <BuyPanel products={CLUB_PRODUCTS} lang={lang} /> : import.meta.env.VITE_MOBILE_APP !== '1' && (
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
          {my ? 'Trendy Club ဝင်ရန် (US$10/လ မှစ၍)' : 'Join Trendy Club (from US$10/month)'}
          <ArrowRight size={14} />
        </a>
      )}
    </div>
  );
}
