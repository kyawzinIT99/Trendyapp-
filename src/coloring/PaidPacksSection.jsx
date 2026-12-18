import { useEffect, useState } from 'react';
import { ArrowRight, Download, KeyRound, LockOpen, Sparkles } from 'lucide-react';
import { toMyanmarDigits } from './catalog.js';
import {
  buildTelegramOrderUrl,
  FALLBACK_PAID_PACKS,
  fetchPaidPacks,
  formatPackPrice,
  redeemPackCode,
  verifyStripePackSession,
} from './paidPacks.js';

export default function PaidPacksSection({ lang = 'en' }) {
  const my = lang === 'my';
  const [packs, setPacks] = useState(FALLBACK_PAID_PACKS);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [unlocked, setUnlocked] = useState(null);

  useEffect(() => {
    let active = true;
    fetchPaidPacks().then((rows) => {
      if (active && Array.isArray(rows) && rows.length > 0) {
        setPacks(rows);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session_id');
    const packId = params.get('pack_id') || '';
    if (!sessionId || !/^cs_[a-zA-Z0-9_]+$/.test(sessionId)) return;

    let active = true;
    setUnlockOpen(true);
    setBusy(true);
    setError('');

    verifyStripePackSession(sessionId, packId)
      .then((result) => {
        if (!active) return;
        setUnlocked(result);
        if (result.unlockCode) setCode(result.unlockCode);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('session_id');
        cleanUrl.searchParams.delete('pack_id');
        window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleRedeem(event) {
    event.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError(my ? 'သော့ဖွင့်ကုဒ် ထည့်ပါ။' : 'Please enter your unlock code.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await redeemPackCode(trimmed);
      setUnlocked(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="packs" className="studio-packs-section" aria-label={my ? 'အထူးပုံနှိပ်စာအုပ်များ' : 'Deluxe Print Packs'}>
      <div className="studio-section-title">
        <h2>
          <Sparkles />
          {my ? 'အထူး A4 ပုံနှိပ်စာအုပ်များ' : 'Deluxe A4 Print Packs'}
        </h2>
        <button
          type="button"
          className="studio-unlock-toggle"
          onClick={() => {
            setUnlockOpen(open => !open);
            setError('');
          }}
        >
          <KeyRound />
          {my ? 'ကုဒ်ဖြင့်ဖွင့်မည်' : 'Unlock with code'}
        </button>
      </div>

      {unlockOpen && (
        <form className="studio-unlock-form" onSubmit={handleRedeem}>
          <label htmlFor="pack-unlock-code">
            {my ? 'ဝယ်ယူထားသော TRN ကုဒ်ထည့်ပါ' : 'Enter your TRN unlock code'}
          </label>
          <div className="studio-unlock-row">
            <input
              id="pack-unlock-code"
              type="text"
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase())}
              placeholder="TRN-XXXX-XXXX"
              autoComplete="off"
              spellCheck="false"
            />
            <button type="submit" disabled={busy}>
              <LockOpen />
              {busy
                ? (my ? 'စစ်ဆေးနေသည်...' : 'Checking...')
                : (my ? 'PDF ဖွင့်မည်' : 'Unlock PDF')}
            </button>
          </div>
          {error && <p className="studio-unlock-error" role="alert">{error}</p>}
          {unlocked && (
            <div className="studio-unlock-ready">
              <span>
                {unlocked.pack?.[my ? 'title_my' : 'title_en'] || 'Deluxe Pack'}
                {unlocked.unlockCode ? ` · ${unlocked.unlockCode}` : ''}
                {Number.isFinite(unlocked.remainingDownloads)
                  ? ` (${my ? `ကျန် ${toMyanmarDigits(unlocked.remainingDownloads)} ကြိမ်` : `${unlocked.remainingDownloads} downloads left`})`
                  : ''}
              </span>
              <a href={unlocked.downloadUrl} target="_blank" rel="noreferrer" download>
                <Download />
                {my ? 'PDF ဒေါင်းလုဒ်ဆွဲမည် (၅ မိနစ်)' : 'Download PDF (5 min link)'}
              </a>
            </div>
          )}
        </form>
      )}

      <div className="studio-packs">
        {packs.map((pack) => {
          const title = my ? pack.title_my : pack.title_en;
          const summary = my ? pack.summary_my : pack.summary_en;
          const pagesLabel = my
            ? `${toMyanmarDigits(pack.page_count)} မျက်နှာ A4`
            : `${pack.page_count} A4 pages`;
          const payUrl = pack.stripe_payment_link || buildTelegramOrderUrl(pack.id);
          const payLabel = pack.stripe_payment_link
            ? (my ? 'ကတ်ဖြင့်ဝယ်မည်' : 'Pay with Card')
            : (my ? 'Telegram မှဝယ်မည်' : 'Order via Telegram');

          return (
            <article key={pack.id} className="studio-pack-card">
              <img
                src={pack.cover_path || '/cover-cyber.jpg'}
                alt={title}
                width="160"
                height="160"
                loading="lazy"
              />
              <div className="studio-pack-body">
                <div className="studio-pack-meta">
                  <span>{pagesLabel}</span>
                  <strong>{formatPackPrice(pack, lang)}</strong>
                </div>
                <h3>{title}</h3>
                <p>{summary}</p>
                <div className="studio-pack-actions">
                  <a href={payUrl} target="_blank" rel="noreferrer">
                    {payLabel} <ArrowRight />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setUnlockOpen(true);
                      setError('');
                    }}
                  >
                    <KeyRound />
                    {my ? 'ကုဒ်ရှိပြီးသား' : 'Have code?'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
