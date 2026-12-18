import { useState } from 'react';
import { Check, Copy, Crown, KeyRound, Send, ShieldCheck, Trash2 } from 'lucide-react';
import {
  CLUB_PLANS,
  FALLBACK_PAID_PACKS,
  adminIssueClubSubscription,
  adminIssuePackOrder,
  buildTelegramPrefillUrl,
} from './paidPacks.js';

const ADMIN_SECRET_STORAGE_KEY = 'trendy_admin_secret_session';
const ADMIN_SECRET_LOCAL_KEY = 'trendy_admin_secret_device';

function hasDeviceSecret() {
  try {
    return Boolean(localStorage.getItem(ADMIN_SECRET_LOCAL_KEY));
  } catch {
    return false;
  }
}

function readStoredSecret() {
  try {
    return localStorage.getItem(ADMIN_SECRET_LOCAL_KEY) || sessionStorage.getItem(ADMIN_SECRET_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function saveStoredSecret(value, persistDevice = false) {
  try {
    if (!value) {
      localStorage.removeItem(ADMIN_SECRET_LOCAL_KEY);
      sessionStorage.removeItem(ADMIN_SECRET_STORAGE_KEY);
      return;
    }
    if (persistDevice) {
      localStorage.setItem(ADMIN_SECRET_LOCAL_KEY, value);
      sessionStorage.removeItem(ADMIN_SECRET_STORAGE_KEY);
    } else {
      sessionStorage.setItem(ADMIN_SECRET_STORAGE_KEY, value);
      localStorage.removeItem(ADMIN_SECRET_LOCAL_KEY);
    }
  } catch {
    // Ignore storage restriction errors in private browsing.
  }
}

function buildCustomerReplyMessage({ code, isClubMode, planLabel, packLabel, renewsAt }) {
  if (isClubMode) {
    return [
      '🌟 Payment confirmed! Welcome to Trendy Studio Club VIP.',
      `Plan: ${planLabel}${renewsAt ? ` (Valid until ${renewsAt.slice(0, 10)})` : ''}`,
      `VIP Code: ${code}`,
      '',
      'Unlocks ALL services, ALL new features & ALL 66 paintings:',
      '• Custom Book Full PDF & 66 Painting Scenes',
      '• All 11 Bilingual Story Books',
      '• Birthday Studio 30s MP4 + 6 Soundtracks & Themes',
      '• Private Collector Edition Print PDFs',
      '',
      'Unlock steps:',
      '1. Open https://trendyshop.app/coloring/#packs',
      '2. Tap "Unlock with code" -> paste your VIP code',
      '3. Enjoy every VIP feature right away!',
      '',
      `မင်္ဂလာပါ — ငွေလွှဲလက်ခံရရှိပါပြီ။ VIP ကုဒ် (${code}) ကို https://trendyshop.app/coloring/#packs တွင် ထည့်သွင်းပြီး ဝန်ဆောင်မှုအားလုံး၊ Feature အသစ်များနှင့် ဆေးခြယ်ပုံ ၆၆ ပုံလုံးကို ဖွင့်နိုင်ပါပြီ။`,
    ].join('\n');
  }

  return [
    '👑 Payment confirmed! Your Trendy Collector Print Pack is ready.',
    `Pack: ${packLabel}`,
    `Unlock Code: ${code}`,
    '',
    'Open https://trendyshop.app/coloring/#packs -> tap "Unlock with code" -> enter your code to download the PDF.',
    '',
    `မင်္ဂလာပါ — ငွေလွှဲလက်ခံရရှိပါပြီ။ ကုဒ် (${code}) ကို https://trendyshop.app/coloring/#packs တွင် ထည့်ပြီး PDF ဒေါင်းလုဒ်ဆွဲနိုင်ပါပြီ။`,
  ].join('\n');
}

export default function AdminIssuer() {
  const params = new URLSearchParams(window.location.search);
  const initialMode = params.get('mode') === 'pack' ? 'pack' : 'club';
  const initialPlan = CLUB_PLANS.some((p) => p.id === params.get('plan')) ? params.get('plan') : 'club-monthly';
  const initialPack = FALLBACK_PAID_PACKS.some((p) => p.id === params.get('pack'))
    ? params.get('pack')
    : FALLBACK_PAID_PACKS[0].id;

  const [adminSecret, setAdminSecret] = useState(readStoredSecret);
  const [rememberDevice, setRememberDevice] = useState(hasDeviceSecret);
  const [mode, setMode] = useState(initialMode);
  const [planId, setPlanId] = useState(initialPlan);
  const [packId, setPackId] = useState(initialPack);
  const [memberName, setMemberName] = useState((params.get('name') || '').slice(0, 80));
  const [contact, setContact] = useState((params.get('contact') || '').slice(0, 80));
  const [paymentRef, setPaymentRef] = useState((params.get('ref') || '').slice(0, 120));
  const [channel, setChannel] = useState('telegram');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [issued, setIssued] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    const secret = adminSecret.trim();
    if (!secret) {
      setError('Enter your TRENDY_PACKS_ADMIN_SECRET first.');
      return;
    }

    setBusy(true);
    setError('');
    saveStoredSecret(secret, rememberDevice);

    try {
      if (mode === 'club') {
        const res = await adminIssueClubSubscription({
          adminSecret: secret,
          planId,
          memberName,
          contact,
          channel,
        });
        const planObj = CLUB_PLANS.find((p) => p.id === planId) || CLUB_PLANS[0];
        const replyText = buildCustomerReplyMessage({
          code: res.memberCode,
          isClubMode: true,
          planLabel: planObj.titleEn,
          renewsAt: res.renewsAt,
        });
        setIssued({
          mode: 'club',
          code: res.memberCode,
          meta: `${planObj.titleEn} · Renews ${String(res.renewsAt || '').slice(0, 10)}`,
          replyText,
        });
      } else {
        const res = await adminIssuePackOrder({
          adminSecret: secret,
          packId,
          paymentRef,
          channel,
        });
        const packObj = FALLBACK_PAID_PACKS.find((p) => p.id === packId) || FALLBACK_PAID_PACKS[0];
        const replyText = buildCustomerReplyMessage({
          code: res.unlockCode,
          isClubMode: false,
          packLabel: packObj.title_en,
        });
        setIssued({
          mode: 'pack',
          code: res.unlockCode,
          meta: `${packObj.title_en} · Up to ${res.maxDownloads || 15} downloads`,
          replyText,
        });
      }
      setCopiedField('');
    } catch (err) {
      setError(err.message || 'Could not issue code.');
    } finally {
      setBusy(false);
    }
  }

  async function copyText(field, text) {
    if (!text || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
    } catch {
      setCopiedField('');
    }
  }

  return (
    <div className="cs-page">
      <header className="cs-header">
        <a className="cs-back" href="./">← Studio</a>
        <div className="cs-title">
          <h1>Owner Code Issuer</h1>
          <p>2 Unlock Ways · 15,000 MMK All-Services VIP &amp; Collector Packs</p>
        </div>
        <a className="cs-cross" href="./?paint=1&theme=all-pictures">🎨 Paint</a>
      </header>

      <main className="admin-main">
        <form className="admin-card" onSubmit={handleSubmit}>
          <div className="admin-head-badge">
            <Crown size={14} /> PRIVATE OWNER APPROVAL
          </div>

          <div className="cs-segment admin-mode-switch" role="group" aria-label="Unlock mode">
            <button
              type="button"
              aria-pressed={mode === 'club'}
              className={mode === 'club' ? 'is-active' : ''}
              onClick={() => setMode('club')}
            >
              🌟 All-Services VIP (CLUB-)
            </button>
            <button
              type="button"
              aria-pressed={mode === 'pack'}
              className={mode === 'pack' ? 'is-active' : ''}
              onClick={() => setMode('pack')}
            >
              👑 Collector Pack (TRN-)
            </button>
          </div>

          <label className="cs-field">
            <span className="cs-label">
              Admin Secret <em>*</em>
              {adminSecret && (
                <button
                  type="button"
                  className="admin-clear-btn"
                  onClick={() => {
                    setAdminSecret('');
                    setRememberDevice(false);
                    saveStoredSecret('', false);
                  }}
                >
                  <Trash2 size={12} /> Clear
                </button>
              )}
            </span>
            <input
              type="password"
              data-testid="admin-secret-input"
              value={adminSecret}
              onChange={(e) => setAdminSecret(e.target.value)}
              placeholder="Paste TRENDY_PACKS_ADMIN_SECRET"
              autoComplete="off"
            />
            <label className="cs-color-option admin-remember">
              <input
                type="checkbox"
                data-testid="admin-remember-checkbox"
                checked={rememberDevice}
                onChange={(e) => {
                  const next = e.target.checked;
                  setRememberDevice(next);
                  if (adminSecret.trim()) {
                    saveStoredSecret(adminSecret.trim(), next);
                  } else if (!next) {
                    saveStoredSecret('', false);
                  }
                }}
              />
              Remember secret on this phone/browser (for 1-tap approvals from Telegram)
            </label>
          </label>

          {mode === 'club' ? (
            <label className="cs-field">
              <span className="cs-label">Club VIP Plan (All Services + New Features + All Paintings)</span>
              <select value={planId} onChange={(e) => setPlanId(e.target.value)} data-testid="admin-plan-select">
                {CLUB_PLANS.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.titleEn} ({plan.priceEn})
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="cs-field">
              <span className="cs-label">Collector Print Pack</span>
              <select value={packId} onChange={(e) => setPackId(e.target.value)} data-testid="admin-pack-select">
                {FALLBACK_PAID_PACKS.map((pack) => (
                  <option key={pack.id} value={pack.id}>
                    {pack.title_en} ({pack.page_count}p)
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="admin-grid">
            <label className="cs-field">
              <span className="cs-label">Customer Name</span>
              <input
                type="text"
                data-testid="admin-name-input"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder="e.g. Khin May"
                maxLength={80}
              />
            </label>
            <label className="cs-field">
              <span className="cs-label">Customer Contact</span>
              <input
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="@telegram or phone"
                maxLength={80}
              />
            </label>
            <label className="cs-field">
              <span className="cs-label">Order / Payment Ref</span>
              <input
                type="text"
                data-testid="admin-ref-input"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder="KBZ-12345 or CLUB-..."
                maxLength={120}
              />
            </label>
            <label className="cs-field">
              <span className="cs-label">Payment Channel</span>
              <select value={channel} onChange={(e) => setChannel(e.target.value)}>
                <option value="telegram">Telegram</option>
                <option value="qr">QR / Bank Transfer</option>
                <option value="manual">Manual Cash / Direct</option>
              </select>
            </label>
          </div>

          <button type="submit" className="cs-btn cs-btn-primary" disabled={busy} data-testid="admin-issue-submit">
            <KeyRound size={16} />
            {busy ? 'Issuing Unlock Code…' : 'Confirm Paid & Issue Code'}
          </button>

          <small className="admin-note">
            <ShieldCheck size={14} /> Only issue after confirming transfer in your KBZPay, PromptPay, or bank account.
          </small>

          {error && (
            <div className="cs-failed" role="alert">
              <p>{error}</p>
            </div>
          )}
        </form>

        {issued && (
          <section className="admin-result" data-testid="admin-issued-result">
            <div className="admin-result-code">
              <span>{issued.meta}</span>
              <strong>{issued.code}</strong>
            </div>

            <div className="admin-result-actions">
              <button
                type="button"
                className="cs-btn cs-btn-secondary"
                onClick={() => copyText('code', issued.code)}
              >
                {copiedField === 'code' ? <Check size={15} /> : <Copy size={15} />}
                {copiedField === 'code' ? 'Code Copied' : 'Copy Code'}
              </button>
              <button
                type="button"
                className="cs-btn cs-btn-secondary"
                onClick={() => copyText('reply', issued.replyText)}
              >
                {copiedField === 'reply' ? <Check size={15} /> : <Copy size={15} />}
                {copiedField === 'reply' ? 'Reply Copied' : 'Copy Customer Reply'}
              </button>
              <a
                className="cs-btn cs-btn-telegram"
                href={buildTelegramPrefillUrl(issued.replyText)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Send size={15} />
                Open Telegram
              </a>
            </div>

            <textarea
              className="admin-reply-preview"
              readOnly
              rows={8}
              value={issued.replyText}
              aria-label="Customer confirmation message"
            />
          </section>
        )}
      </main>
    </div>
  );
}
