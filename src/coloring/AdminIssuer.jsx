import { useState } from 'react';
import {
  Check, Copy, Crown, Eye, EyeOff, FileText, KeyRound, Mail, RefreshCw, Search, Send, ShieldCheck, Trash2,
} from 'lucide-react';
import SalesDashboard from './SalesDashboard.jsx';
import TrendyInvoiceModal from '../components/TrendyInvoiceModal.jsx';
import {
  CLUB_PLANS,
  FALLBACK_PAID_PACKS,
  adminCheckPayment,
  adminIssueClubSubscription,
  adminIssuePackOrder,
  ownerEmailClubCode,
  ownerIssueClubKey,
  adminListSubscriptions,
  adminSetSubscriptionStatus,
  buildTelegramPrefillUrl,
  buildVipMagicLink,
  normalizeAdminSecret,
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
    const raw = localStorage.getItem(ADMIN_SECRET_LOCAL_KEY) || sessionStorage.getItem(ADMIN_SECRET_STORAGE_KEY) || '';
    return normalizeAdminSecret(raw);
  } catch {
    return '';
  }
}

function saveStoredSecret(value, persistDevice = false) {
  const clean = normalizeAdminSecret(value);
  try {
    if (!clean) {
      localStorage.removeItem(ADMIN_SECRET_LOCAL_KEY);
      sessionStorage.removeItem(ADMIN_SECRET_STORAGE_KEY);
      return;
    }
    if (persistDevice) {
      localStorage.setItem(ADMIN_SECRET_LOCAL_KEY, clean);
      sessionStorage.removeItem(ADMIN_SECRET_STORAGE_KEY);
    } else {
      sessionStorage.setItem(ADMIN_SECRET_STORAGE_KEY, clean);
      localStorage.removeItem(ADMIN_SECRET_LOCAL_KEY);
    }
  } catch {
    // Ignore storage restriction errors in private browsing.
  }
}

function getPlanTitle(planId) {
  return CLUB_PLANS.find((p) => p.id === planId)?.titleEn || 'Trendy Club VIP';
}

function buildCustomerReplyMessage({ code, isClubMode, planLabel, packLabel, renewsAt }) {
  if (isClubMode) {
    const magicLink = buildVipMagicLink(code);
    return [
      'Welcome to Trendy Studio Club VIP.',
      `Plan: ${planLabel || 'Trendy Club VIP'}${renewsAt ? ` (Valid until ${renewsAt.slice(0, 10)})` : ''}`,
      '',
      `👉 1-Tap Auto-Unlock Link: ${magicLink}`,
      `🔑 Backup VIP Code: ${code}`,
      '',
      'Unlocks ALL services, ALL new features & ALL paintings:',
      '• Custom Book Full PDF & all Painting Scenes',
      '• All 11 Bilingual Story Books',
      '• Birthday Studio 30s MP4 + 6 Soundtracks & Themes',
      '• Private Collector Edition Print PDFs',
      '',
      '💡 Pin this message in Telegram — tap the 1-tap link anytime if you clear your browser history or switch phones!',
      '',
      'မင်္ဂလာပါ — အောက်ပါ 1-Tap Link ကို နှိပ်ရုံဖြင့် ဝန်ဆောင်မှုအားလုံး၊ Feature အသစ်များနှင့် ဆေးခြယ်ပုံအားလုံး အလိုအလျောက် ဖွင့်ပေးပါမည် (Browser ဖျက်မိပါက ဤစာကို Pin လုပ်ထားပြီး ပြန်နှိပ်နိုင်ပါသည်):',
      magicLink,
    ].join('\n');
  }

  return [
    'Your Trendy Collector Print Pack is ready.',
    `Pack: ${packLabel}`,
    `Unlock Code: ${code}`,
    '',
    'Open https://trendyshop.app/coloring/#packs -> tap "Unlock with code" -> enter your code to download the PDF.',
    '',
    `မင်္ဂလာပါ — ကုဒ် (${code}) ကို https://trendyshop.app/coloring/#packs တွင် ထည့်ပြီး PDF ဒေါင်းလုဒ်ဆွဲနိုင်ပါပြီ။`,
  ].join('\n');
}

const DURATION_PRESETS = [
  { days: 7, label: '7 days (1 Week Trial)' },
  { days: 14, label: '14 days (2 Weeks Trial)' },
  { days: 30, label: '30 days (1 Month)' },
  { days: 60, label: '60 days (2 Months)' },
  { days: 90, label: '90 days (3 Months)' },
  { days: 180, label: '180 days (6 Months)' },
  { days: 365, label: '365 days (1 Year)' },
];

const isEmail = value => /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(value);

function EmailCode({ adminSecret, code, contact }) {
  const [email, setEmail] = useState(isEmail(contact.trim()) ? contact.trim() : '');
  const [state, setState] = useState({});
  async function send() {
    setState({ busy: true });
    try {
      const res = await ownerEmailClubCode({ adminSecret, memberCode: code, email });
      setState({ sent: res.email });
    } catch (err) {
      setState({ error: err.message || 'Could not send the email.' });
    }
  }
  return (
    <div className="admin-email-code" data-testid="admin-email-code">
      <div className="admin-lookup-row">
        <input type="email" value={email} maxLength={254} placeholder="customer@example.com" aria-label="Customer email"
          disabled={state.busy} onChange={(e) => { setEmail(e.target.value); setState({}); }} />
        <button type="button" className="cs-btn cs-btn-primary" onClick={send}
          disabled={state.busy || Boolean(state.sent) || !isEmail(email.trim())}>
          <Mail size={15} /> {state.busy ? 'Sending…' : state.sent ? 'Sent' : 'Email this code'}
        </button>
      </div>
      {state.sent && <p role="status">Sent to {state.sent} from hello@trendyshop.app. If they cannot see it, ask them to check Spam.</p>}
      {state.error && <p role="alert">{state.error}</p>}
    </div>
  );
}

export default function AdminIssuer() {
  const params = new URLSearchParams(window.location.search);
  const rawMode = params.get('mode');
  const initialMode = rawMode === 'pack' ? 'pack' : rawMode === 'translate' ? 'translate' : 'club';
  const paramMinutes = Number(params.get('minutes'));
  const initialTransMinutes = [5, 15, 60, 180].includes(paramMinutes) ? paramMinutes : 60;
  const initialTransRefill = (params.get('code') || '').trim().toUpperCase().slice(0, 20);
  const initialPlan = CLUB_PLANS.some((p) => p.id === params.get('plan')) ? params.get('plan') : 'club-monthly';
  const paramDays = Number(params.get('days'));
  const initialDays = Number.isFinite(paramDays) && paramDays >= 1 && paramDays <= 1095
    ? Math.round(paramDays)
    : (initialPlan === 'club-yearly' ? 365 : 30);
  const initialPack = FALLBACK_PAID_PACKS.some((p) => p.id === params.get('pack'))
    ? params.get('pack')
    : FALLBACK_PAID_PACKS[0].id;

  const [adminSecret, setAdminSecret] = useState(readStoredSecret);
  const [showSecret, setShowSecret] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(hasDeviceSecret);
  const [mode, setMode] = useState(initialMode);
  const [planId, setPlanId] = useState(initialPlan);
  const [durationDays, setDurationDays] = useState(initialDays);
  const [packId, setPackId] = useState(initialPack);
  const [transMinutes, setTransMinutes] = useState(initialTransMinutes);
  const [transRefillCode, setTransRefillCode] = useState(initialTransRefill);
  const [memberName, setMemberName] = useState((params.get('name') || '').slice(0, 80));
  const [contact, setContact] = useState((params.get('contact') || '').slice(0, 80));
  const [paymentRef, setPaymentRef] = useState((params.get('ref') || '').slice(0, 175));
  const [channel, setChannel] = useState('telegram');
  const [busy, setBusy] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState('');
  const [freeGift, setFreeGift] = useState(false);
  const inquiry = params.has('ref') || params.has('contact') || params.has('name');
  const offline = mode === 'translate' && !inquiry && ['manual', 'qr'].includes(channel);
  const [error, setError] = useState('');
  const [issued, setIssued] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  const [memberQuery, setMemberQuery] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [members, setMembers] = useState(null);
  const [statusBusyId, setStatusBusyId] = useState('');
  const [invoiceModal, setInvoiceModal] = useState({ open: false, data: null });

  function handleSecretChange(rawValue) {
    const clean = normalizeAdminSecret(rawValue);
    setAdminSecret(clean);
    if (rememberDevice || clean) {
      saveStoredSecret(clean, rememberDevice);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const secret = normalizeAdminSecret(adminSecret);
    if (!secret) {
      setError('Enter your 64-character TRENDY_PACKS_ADMIN_SECRET from line 19 of .env first.');
      return;
    }

    if (!offline || !paymentRef.trim()) return;
    setBusy(true);
    setError('');
    setAdminSecret(secret);
    saveStoredSecret(secret, rememberDevice);

    try {
      if (mode === 'club') {
        const res = await adminIssueClubSubscription({
          adminSecret: secret,
          planId,
          memberName,
          contact,
          paymentRef,
          channel,
          durationDays,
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
      } else if (mode === 'translate') {
        const endpoint = `${(import.meta.env.VITE_SUPABASE_URL || 'https://ieromrzmwnnhvxufjyqq.supabase.co').replace(/\/$/, '')}/functions/v1/trendy-translate`;
        const cleanRefill = transRefillCode.trim().toUpperCase();
        const isRefill = cleanRefill.startsWith('TRANS-');
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-secret': secret,
          },
          body: JSON.stringify(
            isRefill
              ? { action: 'admin_refill_translate_credit', code: cleanRefill, minutes: Number(transMinutes) || 60 }
              : { action: 'admin_issue_translate_credit', minutes: Number(transMinutes) || 60, label: memberName || 'Customer' },
          ),
        });
        const res = await response.json().catch(() => ({}));
        if (!response.ok || !res?.ok) throw new Error(res?.error || `Failed (${response.status})`);
        const totalMin = Math.round((res.remainingSeconds || 0) / 60);
        const replyText = [
          `🌐 ${isRefill ? `Refilled! +${transMinutes} min added to your SAME code.` : 'Your NEW Trendy Live Translate AI code is ready!'}`,
          `Code: ${res.code}`,
          `Balance: ${totalMin} minutes remaining (74 global languages)`,
          isRefill ? 'Use the SAME code — no need to change anything in the app.' : 'This is a NEW separate TRANS- code.',
          '',
          'Open https://trendyshop.app/translate/ -> tap "Refill / Code" -> paste your TRANS- code to start talking!',
          '',
          `Note: Live Translate uses its own TRANS- minute wallet (separate from free & CLUB- VIP).`,
        ].join('\n');
        setIssued({
          mode: 'translate',
          code: res.code,
          meta: `${isRefill ? `Refilled +${transMinutes}m · ` : ''}${totalMin} min remaining`,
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

  async function generateOwnerKey() {
    const secret = normalizeAdminSecret(adminSecret);
    setBusy(true);
    setError('');
    setIssued(null);
    try {
      const res = await ownerIssueClubKey({
        adminSecret: secret, memberName, contact, durationDays, confirmNotStripe: true, confirmFreeGift: freeGift,
      });
      const until = String(res.renewsAt || '').slice(0, 10);
      saveStoredSecret(secret, rememberDevice);
      setFreeGift(false);
      setIssued({
        mode: 'club',
        owner: true,
        code: res.memberCode,
        meta: `Free gift from owner · not paid · valid until ${until}`,
        replyText: buildCustomerReplyMessage({
          code: res.memberCode, isClubMode: true, planLabel: getPlanTitle(res.planId), renewsAt: res.renewsAt,
        }),
      });
      setCopiedField('');
    } catch (err) {
      setError(err.message || 'Could not generate a key.');
    } finally {
      setBusy(false);
    }
  }

  async function checkPayment() {
    setBusy(true);
    setError('');
    setPaymentStatus('');
    try {
      const result = await adminCheckPayment(adminSecret, paymentRef.trim());
      const label = ['verified', 'partially_refunded'].includes(result.payment)
        ? `Stripe test: ${result.product} · ${result.payment} · ${result.method} · ${result.currency.toUpperCase()} ${(result.netAmount / 100).toFixed(2)} after refunds. Delivery: ${result.delivery}.`
        : result.payment === 'refunded' ? 'Test payment refunded.'
        : result.payment === 'revoked' ? 'Access revoked.' : 'Awaiting verified payment notification.';
      setPaymentStatus(label);
    } catch (err) {
      setError(err.message || 'Payment not verified.');
    } finally {
      setBusy(false);
    }
  }

  async function handleMemberLookup(event) {
    event.preventDefault();
    const secret = normalizeAdminSecret(adminSecret);
    if (!secret) {
      setLookupError('Enter your 64-character Admin Secret above first.');
      return;
    }

    setLookupBusy(true);
    setLookupError('');
    saveStoredSecret(secret, rememberDevice);
    try {
      const res = await adminListSubscriptions({ adminSecret: secret, query: memberQuery });
      setMembers(Array.isArray(res?.subscriptions) ? res.subscriptions : []);
    } catch (err) {
      setLookupError(err.message || 'Could not look up members.');
    } finally {
      setLookupBusy(false);
    }
  }

  async function handleToggleStatus(sub) {
    const secret = normalizeAdminSecret(adminSecret);
    if (!secret || !sub?.id) return;
    const nextStatus = sub.status === 'active' ? 'paused' : 'active';
    setStatusBusyId(sub.id);
    setLookupError('');
    try {
      const res = await adminSetSubscriptionStatus({
        adminSecret: secret,
        subscriptionId: sub.id,
        status: nextStatus,
      });
      if (res?.subscription) {
        setMembers((prev) => (prev || []).map((row) => (row.id === sub.id ? res.subscription : row)));
      }
    } catch (err) {
      setLookupError(err.message || 'Could not update member status.');
    } finally {
      setStatusBusyId('');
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

  const secretLen = adminSecret.length;

  return (
    <div className="cs-page">
      <header className="cs-header">
        <a className="cs-back" href="./">← Studio</a>
        <div className="cs-title">
          <h1>Trendy owner page</h1>
          <p>Sales, gift codes and members</p>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {mode !== 'club' && <button
            type="button"
            className="cs-cross"
            data-testid="admin-open-invoice-btn"
            onClick={() => setInvoiceModal({ open: true, data: null })}
          >
            <FileText size={14} /> Invoice
          </button>}
          <a className="cs-cross" href="./?paint=1&theme=all-pictures">🎨 Paint</a>
        </div>
      </header>

      <main className="admin-main">
        {!inquiry && <SalesDashboard adminSecret={adminSecret} onSecret={handleSecretChange} />}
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
            <button
              type="button"
              aria-pressed={mode === 'translate'}
              className={mode === 'translate' ? 'is-active' : ''}
              onClick={() => setMode('translate')}
              data-testid="admin-mode-translate"
            >
              🌐 Translate (TRANS-)
            </button>
          </div>

          <div className="cs-field">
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
            <div className="admin-secret-row">
              <input
                type={showSecret ? 'text' : 'password'}
                name="trendy-owner-secret"
                data-testid="admin-secret-input"
                value={adminSecret}
                onChange={(e) => handleSecretChange(e.target.value)}
                placeholder="Paste TRENDY_PACKS_ADMIN_SECRET (line 19 of .env)"
                autoComplete="new-password"
                spellCheck="false"
              />
              <button
                type="button"
                className="admin-eye-btn"
                data-testid="admin-secret-toggle"
                aria-label={showSecret ? 'Hide admin secret' : 'Show admin secret'}
                onClick={() => setShowSecret((s) => !s)}
              >
                {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <small
              data-testid="admin-secret-hint"
              className={`admin-secret-hint ${secretLen === 64 ? 'is-ok' : secretLen > 0 ? 'is-warn' : ''}`}
            >
              {secretLen === 0 && 'Copy line 19 (TRENDY_PACKS_ADMIN_SECRET) from .env — 64 chars (key prefix is auto-stripped).'}
              {secretLen === 64 && 'Secret length: 64 / 64 chars ✓'}
              {secretLen > 0 && secretLen !== 64 && `Secret length: ${secretLen} chars — copy line 19 (TRENDY_PACKS_ADMIN_SECRET) from .env (expected 64 chars).`}
            </small>
            <label className="cs-color-option admin-remember">
              <input
                type="checkbox"
                data-testid="admin-remember-checkbox"
                checked={rememberDevice}
                onChange={(e) => {
                  const next = e.target.checked;
                  setRememberDevice(next);
                  saveStoredSecret(adminSecret, next);
                }}
              />
              Remember secret on this device
            </label>
          </div>

          {mode === 'club' ? (
            <div className="admin-grid">
              <label className="cs-field">
                <span className="cs-label">Club VIP Plan (All Services + New Features + All Paintings)</span>
                <select
                  value={planId}
                  onChange={(e) => {
                    const next = e.target.value;
                    setPlanId(next);
                    setDurationDays(next === 'club-yearly' ? 365 : 30);
                  }}
                  data-testid="admin-plan-select"
                >
                  {CLUB_PLANS.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.titleEn} ({plan.priceEn})
                    </option>
                  ))}
                </select>
              </label>
              <label className="cs-field">
                <span className="cs-label">Access Duration (Free Trial / Charity / Custom)</span>
                <select
                  value={DURATION_PRESETS.some((d) => d.days === durationDays) ? String(durationDays) : 'custom'}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'custom') return;
                    const days = Number(v);
                    setDurationDays(days);
                    setPlanId(days >= 365 ? 'club-yearly' : 'club-monthly');
                  }}
                  data-testid="admin-duration-select"
                >
                  {DURATION_PRESETS.map((opt) => (
                    <option key={opt.days} value={String(opt.days)}>
                      {opt.label}
                    </option>
                  ))}
                  {!DURATION_PRESETS.some((d) => d.days === durationDays) && (
                    <option value="custom">{durationDays} days (Custom)</option>
                  )}
                </select>
              </label>
            </div>
          ) : mode === 'translate' ? (
            <div className="admin-grid">
              <label className="cs-field">
                <span className="cs-label">Translate Minute Pack</span>
                <select value={transMinutes} onChange={(e) => setTransMinutes(Number(e.target.value))}>
                  <option value={15}>Starter · 15 min ($1.49 · 49 THB · 5,000 MMK)</option>
                  <option value={60}>Popular · 60 min ($4.49 · 149 THB · 15,000 MMK)</option>
                  <option value={180}>Pro · 180 min ($11.99 · 399 THB · 40,000 MMK)</option>
                  <option value={5}>Test · 5 min (Owner smoke test)</option>
                </select>
              </label>
              <label className="cs-field">
                <span className="cs-label">Refill Existing Code (Optional)</span>
                <input
                  type="text"
                  value={transRefillCode}
                  onChange={(e) => setTransRefillCode(e.target.value)}
                  placeholder="Leave blank for new TRANS- code"
                />
              </label>
            </div>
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
                onChange={(e) => { setContact(e.target.value); setFreeGift(false); }}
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
                disabled={busy}
                onChange={(e) => { setPaymentRef(e.target.value); setPaymentStatus(''); setIssued(null); }}
                placeholder="Payment reference"
                maxLength={175}
              />
            </label>
            <label className="cs-field">
              <span className="cs-label">Payment Channel</span>
              <select value={channel} disabled={busy} onChange={(e) => {
                setChannel(e.target.value);
                setIssued(null);
                setError('');
                setPaymentStatus('');
                setPaymentRef('');
              }}>
                <option value="telegram">Telegram inquiry (unpaid)</option>
                <option value="stripe">Stripe payment</option>
                {!inquiry && mode === 'translate' && <option value="qr">QR / Bank Transfer</option>}
                {!inquiry && mode === 'translate' && <option value="manual">Manual Cash / Direct</option>}
              </select>
            </label>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {channel === 'stripe' ? (
              <button type="button" className="cs-btn cs-btn-secondary" onClick={checkPayment}
                disabled={busy || !adminSecret || !/^cs_(test|live)_/.test(paymentRef.trim())}>
                <Search size={16} /> Check payment
              </button>
            ) : offline ? (
              <button type="submit" className="cs-btn cs-btn-primary" disabled={busy || !paymentRef.trim()}
                data-testid="admin-issue-submit">
                <KeyRound size={16} /> {busy ? 'Issuing...' : 'Confirm offline payment & issue code'}
              </button>
            ) : <small className="admin-note" data-testid="admin-inquiry">
              <ShieldCheck size={14} /> {mode === 'club' ? 'Inquiry only. No Stripe payment is verified.' : 'Inquiry only. No verified payment, no code.'}
            </small>}
            {mode === 'club' && channel === 'telegram' && (
              <>
                <button type="button" className="cs-btn cs-btn-primary" data-testid="admin-owner-issue"
                  onClick={generateOwnerKey}
                  disabled={busy || secretLen !== 64 || !contact.trim()}>
                  <KeyRound size={16} /> {busy ? 'Checking…' : freeGift ? 'Give free VIP key' : 'Check payment'}
                </button>
                <label className="admin-note">
                  <input type="checkbox" data-testid="admin-free-gift" checked={freeGift} disabled={busy}
                    onChange={(e) => setFreeGift(e.target.checked)} /> Free gift: this customer has not paid
                </label>
                <small className="admin-note">Paid customers get their code by email automatically.</small>
              </>
            )}
          </div>
          {paymentStatus && <p role="status">{paymentStatus}</p>}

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
                {copiedField === 'reply' ? 'Reply Copied' : 'Copy 1-Tap Reply'}
              </button>
              {!issued.owner && <button
                type="button"
                className="cs-btn cs-btn-secondary"
                data-testid="admin-create-invoice-btn"
                onClick={() => {
                  const isClubMode = issued.mode === 'club';
                  const isTrans = issued.mode === 'translate';
                  const planObj = CLUB_PLANS.find((p) => p.id === planId) || CLUB_PLANS[0];
                  const packObj = FALLBACK_PAID_PACKS.find((p) => p.id === packId) || FALLBACK_PAID_PACKS[0];
                  const itemDesc = isClubMode
                    ? planObj.titleEn
                    : isTrans
                      ? `Trendy Live Translate AI (${transMinutes} min)`
                      : packObj.title_en;
                  const unitPrice = isClubMode
                    ? (planObj.id === 'club-yearly' ? 120000 : 15000)
                    : isTrans
                      ? Math.round((Number(transMinutes) || 60) * (10000 / 60))
                      : (packObj.price_mmk || 6500);
                  setInvoiceModal({
                    open: true,
                    data: {
                      status: 'pending',
                      currency: 'MMK',
                      customerName: memberName || '',
                      customerContact: contact || '',
                      paymentMethod: channel === 'manual' ? 'Cash' : 'QR / Bank transfer',
                      referenceCode: paymentRef.trim(),
                      items: [{ id: 'item-1', description: itemDesc, qty: 1, unitPrice }],
                    },
                  });
                }}
              >
                <FileText size={15} />
                Create Invoice
              </button>}
              <a
                className="cs-btn cs-btn-telegram"
                href={buildTelegramPrefillUrl(issued.replyText)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Send size={15} />
                Open Telegram
              </a>
              {issued.mode !== 'club' && isEmail(contact.trim()) && (
                <a
                  className="cs-btn cs-btn-secondary"
                  href={`mailto:${encodeURIComponent(contact.trim())}?subject=${encodeURIComponent('Your Trendy Club VIP Access Code')}&body=${encodeURIComponent(issued.replyText)}`}
                >
                  <Mail size={15} />
                  Send Email
                </a>
              )}
            </div>

            {issued.mode === 'club' && <EmailCode key={issued.code} adminSecret={adminSecret} code={issued.code} contact={contact} />}

            <textarea
              className="admin-reply-preview"
              readOnly
              rows={9}
              value={issued.replyText}
              aria-label="Customer confirmation message"
            />
          </section>
        )}

        <form className="admin-card" onSubmit={handleMemberLookup} data-testid="admin-member-lookup">
          <div className="admin-lookup-head">
            <div>
              <strong>Find / Recover Member (Lost Code Support)</strong>
              <small>Search customer name, @telegram, phone, or CLUB- code to resend a 1-tap login link or pause abuse.</small>
            </div>
          </div>

          <div className="admin-lookup-row">
            <input
              type="text"
              data-testid="admin-lookup-input"
              value={memberQuery}
              onChange={(e) => setMemberQuery(e.target.value)}
              placeholder="Name, @telegram, phone, or CLUB-..."
              maxLength={80}
            />
            <button type="submit" className="cs-btn cs-btn-secondary" disabled={lookupBusy} data-testid="admin-lookup-submit">
              {lookupBusy ? <RefreshCw size={15} /> : <Search size={15} />}
              {lookupBusy ? 'Searching…' : 'Find Members'}
            </button>
          </div>

          {lookupError && (
            <div className="cs-failed" role="alert">
              <p>{lookupError}</p>
            </div>
          )}

          {Array.isArray(members) && (
            <div className="admin-member-list">
              {members.length === 0 ? (
                <small className="admin-note">No matching VIP subscriptions found.</small>
              ) : (
                members.map((sub) => {
                  const recoveryMsg = buildCustomerReplyMessage({
                    code: sub.memberCode,
                    isClubMode: true,
                    planLabel: getPlanTitle(sub.planId),
                    renewsAt: sub.renewsAt,
                  });
                  const copyKey = `member-${sub.id}`;
                  return (
                    <article key={sub.id} className="admin-member-item">
                      <div className="admin-member-top">
                        <code>{sub.memberCode}</code>
                        <span className={`admin-status is-${sub.status}`}>{sub.status}</span>
                      </div>
                      <p className="admin-member-meta">
                        <strong>{sub.memberName || 'Member'}</strong>
                        {sub.contact ? ` · ${sub.contact}` : ''}
                        {sub.renewsAt ? ` · ${sub.channel === 'stripe' ? 'Renews' : 'Ends'} ${String(sub.renewsAt).slice(0, 10)}` : ''}
                        {sub.channel === 'stripe' ? ' · Stripe' : ' · Issued by owner, not Stripe'}
                      </p>
                      <div className="admin-member-actions">
                        <button
                          type="button"
                          className="cs-btn cs-btn-outline"
                          onClick={() => copyText(copyKey, recoveryMsg)}
                        >
                          {copiedField === copyKey ? <Check size={14} /> : <Copy size={14} />}
                          {copiedField === copyKey ? 'Copied Recovery Link' : 'Copy 1-Tap Recovery Reply'}
                        </button>
                        <button
                          type="button"
                          className="cs-btn cs-btn-secondary"
                          disabled={sub.channel === 'stripe' || statusBusyId === sub.id}
                          onClick={() => handleToggleStatus(sub)}
                        >
                          {statusBusyId === sub.id
                            ? 'Updating…'
                            : (sub.status === 'active' ? 'Pause Code' : 'Reactivate')}
                        </button>
                      </div>
                      {sub.channel !== 'stripe' && sub.status === 'active' && new Date(sub.renewsAt) > new Date() && (
                        <EmailCode adminSecret={adminSecret} code={sub.memberCode} contact={sub.contact || ''} />
                      )}
                    </article>
                  );
                })
              )}
            </div>
          )}
        </form>
      </main>
      <TrendyInvoiceModal
        open={invoiceModal.open}
        initialInvoice={invoiceModal.data}
        editable
        lang="en"
        onClose={() => setInvoiceModal({ open: false, data: null })}
      />
    </div>
  );
}
