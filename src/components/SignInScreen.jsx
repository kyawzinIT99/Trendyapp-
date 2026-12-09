import React, { useState, useEffect } from 'react';
import { Sparkles, Mail, Shield, ArrowRight, User, Lock } from 'lucide-react';
import {
  initGoogleSignIn,
  renderGoogleButton,
  GOOGLE_CLIENT_ID,
} from '../services/authService';
import { ROLE_KEEPER, ROLE_OWNER, isSheetOwner, userFromSheetRow } from '../services/roles';
import { syncSaveSellerProfile, sellerKeyFromUser, looksLikeCardNumber, compressQrImageFile } from '../services/sellerProfiles';
import { DELIVERY_COUNTRIES, LOCATIONS } from '../services/courierOptions';
import {
  joinOrdersSheet,
  loginWithPassword,
  requestOwnerOtp,
  verifyOwnerOtp,
} from '../services/n8nService';
import { useI18n } from '../services/i18n.jsx';

export function SignInScreen({ onSignIn, onContinueAsGuest, initialTab = 'login' }) {
  const { t } = useI18n();
  const [authTab, setAuthTab] = useState(
    initialTab === 'register' || initialTab === 'forgot' ? initialTab : 'login'
  ); // 'login' | 'register' | 'forgot'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [infoNote, setInfoNote] = useState('');

  // Instant Sign-In fields (no email code required)
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register / Set Password fields (one-time email code)
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [code, setCode] = useState('');
  const [otpSentTo, setOtpSentTo] = useState('');
  const [otpPurpose, setOtpPurpose] = useState('signup');
  const [role, setRole] = useState(ROLE_OWNER);
  const [showOptionalSetup, setShowOptionalSetup] = useState(false);

  // Essential trading contact & primary seller payout setup
  const [primarySocialApp, setPrimarySocialApp] = useState('viber');
  const [primarySocialValue, setPrimarySocialValue] = useState('');
  const [primaryPayoutType, setPrimaryPayoutType] = useState('auPayId');
  const [primaryPayoutValue, setPrimaryPayoutValue] = useState('');
  const [regPaymentQr, setRegPaymentQr] = useState('');
  const [regQrError, setRegQrError] = useState('');

  // Optional extra registration setup: Delivery Address + Additional Payout & Contact Apps
  const [regAddress, setRegAddress] = useState({
    country: 'Australia',
    street: '',
    township: '',
    regionState: '',
  });
  const [regPayout, setRegPayout] = useState({
    auPayId: '',
    auBsbAccount: '',
    thPromptPay: '',
    whatsapp: '',
    lineId: '',
    viber: '',
    telegram: '',
  });

  const hasRealClientId = GOOGLE_CLIENT_ID !== 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';

  useEffect(() => {
    if (!hasRealClientId) return;
    const script = document.getElementById('google-gsi-script');
    if (!script) {
      const s = document.createElement('script');
      s.id = 'google-gsi-script';
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = () => {
        initGoogleSignIn((user) => { onSignIn(user); });
        setTimeout(() => renderGoogleButton('google-sign-in-btn'), 100);
      };
      document.head.appendChild(s);
    } else {
      initGoogleSignIn((user) => { onSignIn(user); });
      setTimeout(() => renderGoogleButton('google-sign-in-btn'), 100);
    }
  }, [hasRealClientId, onSignIn]);

  const emailOk = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const explainOtp = (payload) => {
    const errorKeys = {
      not_configured: 'signin.otpNotConfigured',
      service_disabled: 'signin.otpDisabled',
      unauthorized: 'signin.otpUnauthorized',
      webhook_missing: 'signin.otpWebhookMissing',
      rate_limited: 'signin.otpWait',
      service_error: 'signin.otpServiceError',
      invalid_response: 'signin.otpInvalidResponse',
      timeout: 'signin.otpTimeout',
      network_error: 'signin.otpNetworkError',
    };
    if (errorKeys[payload?.errorCode]) return t(errorKeys[payload.errorCode]);
    const msg = String(payload?.message || '');
    if (msg) return msg;
    return t('signin.otpFailed');
  };

  const persistRegistrationExtras = (sheetUser) => {
    if (authTab !== 'register' || !sheetUser) return;
    const socialClean = primarySocialValue.trim();
    const payoutClean = primaryPayoutValue.trim();
    const socialPatch = {};
    if (socialClean) {
      if (primarySocialApp === 'line') socialPatch.lineId = socialClean;
      else socialPatch[primarySocialApp] = socialClean;
    }

    let noteText = 'Please include your Order ID (TRN-...) as the transfer reference.';
    const payoutPatch = {};
    if (primaryPayoutType === 'codOnly') {
      noteText = 'Cash on Delivery (COD) accepted — contact seller for any transfer details.';
    } else if (primaryPayoutType === 'qrPay') {
      payoutPatch.qrPayLabel = payoutClean || 'LINE Pay · Viber Pay · QR Pay';
    } else if (primaryPayoutType === 'localBank' && payoutClean) {
      noteText = `Bank Transfer: ${payoutClean} · Include Order ID (TRN-...) as reference.`;
    } else if (payoutClean) {
      payoutPatch[primaryPayoutType] = payoutClean;
    }

    if (regPaymentQr) {
      payoutPatch.paymentQr = regPaymentQr;
      if (!payoutPatch.qrPayLabel) {
        payoutPatch.qrPayLabel = primaryPayoutType === 'thPromptPay'
          ? 'Thailand PromptPay QR'
          : primaryPayoutType === 'auPayId' || primaryPayoutType === 'auBsbAccount'
            ? 'Australia Bank / PayID QR'
            : 'QR Pay (LINE / Viber / Bank QR)';
      }
    }

    const mergedPayout = {
      ...regPayout,
      ...socialPatch,
      ...payoutPatch,
      note: noteText,
    };

    const hasPayoutOrContact =
      sheetUser.role === ROLE_OWNER ||
      Object.entries(mergedPayout).some(([k, v]) => k !== 'note' && String(v || '').trim());
    if (sheetUser.role === ROLE_OWNER && hasPayoutOrContact) {
      syncSaveSellerProfile(
        sellerKeyFromUser(sheetUser),
        {
          shopName: sheetUser.name || '',
          ...mergedPayout,
        },
        sheetUser
      ).catch(() => {});
    }

    const formattedContact = socialClean
      ? (primarySocialApp === 'telegram'
        ? `@${socialClean.replace(/^@/, '')}`
        : primarySocialApp === 'line'
          ? `LINE:${socialClean}`
          : socialClean)
      : '';

    try {
      const keyEmail = String(sheetUser.email || '').trim().toLowerCase();
      const keyPhone = String(sheetUser.phone || '').replace(/\D/g, '');
      const key = `trendy_saved_checkout_v1:${keyEmail || keyPhone || 'guest'}`;
      localStorage.setItem(key, JSON.stringify({
        details: {
          name: sheetUser.name || '',
          email: sheetUser.email || '',
          phone: sheetUser.phone || '',
          contact: formattedContact,
          street: regAddress.street.trim(),
          township: regAddress.township.trim(),
          regionState: regAddress.regionState,
          country: regAddress.country || 'Australia',
        },
        paymentMethod: 'bank_transfer',
      }));
    } catch {
      // ignore storage errors
    }
  };

  const finishVerifiedLogin = async (rawRow) => {
    const sheetUser = userFromSheetRow(rawRow);
    if (!sheetUser || sheetUser.active === 'No') {
      setError(t('signin.inactive'));
      return;
    }
    persistRegistrationExtras(sheetUser);
    if (isSheetOwner(sheetUser) || sheetUser.role !== ROLE_OWNER) {
      onSignIn(sheetUser);
      return;
    }
    setLoading(true);
    const joined = await joinOrdersSheet({
      name: sheetUser.name,
      phone: sheetUser.phone,
      email: sheetUser.email,
    });
    setLoading(false);
    onSignIn({
      ...sheetUser,
      ordersSheetUrl: joined.sheetUrl || '',
      ordersSheetId: joined.spreadsheetId || '',
    });
  };

  // ── Instant Sign-In for already-registered users (no email code!) ─────────
  const handlePasswordLogin = async (e) => {
    e?.preventDefault?.();
    setError(null);
    setInfoNote('');
    const idClean = identifier.trim();
    if (!idClean) {
      setError('Enter your registered email or mobile number.');
      return;
    }
    if (!loginPassword || loginPassword.length < 6) {
      setError('Enter your password (at least 6 characters).');
      return;
    }

    setLoading(true);
    const result = await loginWithPassword({ identifier: idClean, password: loginPassword });
    setLoading(false);

    if (!result.connected) {
      setError(explainOtp(result));
      return;
    }

    // Existing account created before passwords existed -> prompt Forgot Password once
    if (result.needsPasswordSetup) {
      if (result.name) setName(result.name);
      if (result.phone) setPhone(result.phone);
      if (result.email) setEmail(result.email);
      if (result.role) setRole(result.role);
      setNewPassword(loginPassword);
      setOtpPurpose('reset');
      setAuthTab('forgot');
      setInfoNote('Your account predates passwords — set your password once via email code, then Sign In anytime without a code.');
      return;
    }

    if (!result.found || !result.authenticated) {
      setError(result.message || 'Incorrect email/mobile or password.');
      return;
    }

    await finishVerifiedLogin(result);
  };

  const sendOwnerCode = async (typedEmail, purpose) => {
    const sent = await requestOwnerOtp({ name, phone, email: typedEmail, purpose });
    if (!sent.connected || !sent.sent) {
      setError(explainOtp(sent));
      return false;
    }
    setOtpPurpose(purpose);
    setOtpSentTo(typedEmail.toLowerCase());
    setCode('');
    return true;
  };

  const handleResendCode = async () => {
    setError(null);
    const typedEmail = email.trim();
    if (name.trim().length < 2 || String(phone).replace(/\D/g, '').length < 6) {
      setError(t('signin.invalid'));
      return;
    }
    if (!emailOk(typedEmail)) {
      setError(t('signin.otpNeedEmail'));
      return;
    }
    setLoading(true);
    await sendOwnerCode(typedEmail, 'reset');
    setLoading(false);
  };

  // ── Register or Reset Password (one-time email code) ──────────────────────
  const handleRegisterOrReset = async (e) => {
    e?.preventDefault?.();
    setError(null);
    const typedEmail = email.trim();
    if (name.trim().length < 2 || String(phone).replace(/\D/g, '').length < 6) {
      setError(t('signin.invalid'));
      return;
    }
    if (!emailOk(typedEmail)) {
      setError(t('signin.otpNeedEmail'));
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setError('Create a password of at least 6 characters for future sign-ins.');
      return;
    }

    if (authTab === 'register') {
      const hasSocial = Boolean(
        primarySocialValue.trim() ||
        regPayout.whatsapp.trim() ||
        regPayout.viber.trim() ||
        regPayout.telegram.trim() ||
        regPayout.lineId.trim()
      );
      if (!hasSocial) {
        setError('Add at least one messaging app (Viber, WhatsApp, Telegram, or LINE) so buyers and sellers can connect.');
        return;
      }
      if (role === ROLE_OWNER) {
        const sensitiveCard = [
          primaryPayoutValue,
          regPayout.auPayId,
          regPayout.auBsbAccount,
          regPayout.thPromptPay,
        ].some(looksLikeCardNumber);
        if (sensitiveCard) {
          setError('Never enter a debit/credit card number — use deposit-only PayID, BSB/Account, PromptPay, or bank account details.');
          return;
        }
        const hasPayout =
          primaryPayoutType === 'codOnly' ||
          Boolean(
            regPaymentQr ||
            primaryPayoutValue.trim() ||
            regPayout.auPayId.trim() ||
            regPayout.auBsbAccount.trim() ||
            regPayout.thPromptPay.trim()
          );
        if (!hasPayout) {
          setError('Add a deposit-only bank / PayID / PromptPay detail, upload a QR Pay screenshot, or choose Cash on Delivery Only.');
          return;
        }
      }
    }

    setLoading(true);
    if (otpSentTo && otpSentTo === typedEmail.toLowerCase()) {
      if (String(code).replace(/\D/g, '').length < 6) {
        setLoading(false);
        setError(t('signin.otpWrong'));
        return;
      }
      const socialTrimmed = primarySocialValue.trim();
      const formattedSocialContact = socialTrimmed ? `${primarySocialApp}:${socialTrimmed}` : '';
      const verified = await verifyOwnerOtp({
        name,
        phone,
        email: typedEmail,
        code,
        purpose: otpPurpose,
        password: newPassword,
        role,
        socialContact: formattedSocialContact,
      });
      setLoading(false);
      if (!verified.connected || !verified.verified) {
        setError(explainOtp(verified));
        return;
      }
      await finishVerifiedLogin({ ...verified, role: verified.role || role });
      return;
    }

    await sendOwnerCode(typedEmail, otpPurpose || 'signup');
    setLoading(false);
  };

  return (
    <div className="signin-screen">
      <div className="signin-glow signin-glow-1" />
      <div className="signin-glow signin-glow-2" />

      <div className="signin-logo-area">
        <div className="signin-logo-orb">
          <Sparkles size={28} color="#6366f1" />
        </div>
        <div className="signin-brand">Trendy</div>
        <div className="signin-tagline">{t('signin.tagline')}</div>
      </div>

      <div className="signin-card">
        {/* Sign In vs Register Switch */}
        <div className="region-switch" role="tablist" aria-label="Authentication mode" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={authTab === 'login' ? 'on' : ''}
            onClick={() => { setAuthTab('login'); setError(null); setInfoNote(''); setOtpSentTo(''); }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={authTab === 'register' ? 'on' : ''}
            onClick={() => { setAuthTab('register'); setOtpPurpose('signup'); setError(null); setInfoNote(''); setOtpSentTo(''); }}
          >
            Register
          </button>
        </div>

        {hasRealClientId ? (
          <div id="google-sign-in-btn" className="google-btn-wrapper" />
        ) : null}

        {infoNote && (
          <p className="staff-otp-note" style={{ marginBottom: 10 }}>{infoNote}</p>
        )}

        {authTab === 'login' ? (
          <form onSubmit={handlePasswordLogin}>
            <div className="signin-card-title">{t('signin.welcome')}</div>
            <div className="signin-card-sub">
              Sign in directly with your registered email or mobile and password — no email code needed.
            </div>

            <label className="staff-field">
              <span>Email or Mobile</span>
              <input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                placeholder="name@email.com or 04… / 08… / 09…"
              />
            </label>

            <label className="staff-field">
              <span>Password</span>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Your password"
              />
            </label>

            <button
              type="submit"
              className={`google-demo-btn ${loading ? 'loading' : ''}`}
              disabled={loading}
            >
              {loading ? <><span className="signin-spinner" />{t('signin.signing')}</> : <><Lock size={14} /> Sign In</>}
            </button>

            <button
              type="button"
              className="staff-otp-resend"
              onClick={() => {
                if (identifier.includes('@')) setEmail(identifier.trim());
                else if (identifier.trim()) setPhone(identifier.trim());
                setOtpPurpose('reset');
                setAuthTab('forgot');
                setOtpSentTo('');
                setError(null);
              }}
              disabled={loading}
            >
              Forgot password? Reset via email code
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterOrReset}>
            <div className="signin-card-title">
              {authTab === 'forgot' ? 'Reset Forgotten Password' : 'Create Your Account'}
            </div>
            <div className="signin-card-sub">
              {authTab === 'forgot'
                ? 'Verify your email with a code to save a new password.'
                : 'A verification code is only sent once during initial registration.'}
            </div>

            <label className="staff-field">
              <span>{t('signin.name')}</span>
              <input value={name} onChange={(e) => { setName(e.target.value); setOtpSentTo(''); }} autoComplete="name" />
            </label>
            <label className="staff-field">
              <span>{t('signin.phone')} *</span>
              <input value={phone} onChange={(e) => { setPhone(e.target.value); setOtpSentTo(''); }} inputMode="tel" autoComplete="tel" placeholder="04…, 08…, 09… or +61…" />
            </label>
            <label className="staff-field">
              <span>{t('signin.email')}</span>
              <input value={email} onChange={(e) => { setEmail(e.target.value); setOtpSentTo(''); }} type="email" inputMode="email" autoComplete="email" placeholder="name@email.com" />
            </label>
            <label className="staff-field">
              <span>{authTab === 'forgot' ? 'New Password (min 6 chars)' : 'Create Password (min 6 chars)'}</span>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="At least 6 characters"
              />
            </label>

            {otpSentTo && (
              <>
                <p className="staff-otp-note">
                  {otpPurpose === 'reset' ? t('signin.otpReset', { email: otpSentTo }) : t('signin.otpSent', { email: otpSentTo })}
                </p>
                <label className="staff-field">
                  <span>{t('signin.otpCode')}</span>
                  <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" />
                </label>
                <button type="button" className="staff-otp-resend" onClick={handleResendCode} disabled={loading}>
                  {t('signin.otpResend')}
                </button>
              </>
            )}

            <div className="staff-role-label">{t('signin.role')}</div>
            <div className="staff-role-row">
              <button
                type="button"
                className={`staff-role ${role === ROLE_OWNER ? 'on' : ''}`}
                onClick={() => { setRole(ROLE_OWNER); setOtpSentTo(''); }}
              >
                <strong>{t('signin.owner')}</strong>
                <span>{t('signin.ownerHint')}</span>
              </button>
              <button
                type="button"
                className={`staff-role ${role === ROLE_KEEPER ? 'on' : ''}`}
                onClick={() => { setRole(ROLE_KEEPER); setOtpSentTo(''); }}
              >
                <strong>{t('signin.keeper')}</strong>
                <span>{t('signin.keeperHint')}</span>
              </button>
            </div>

            {authTab === 'register' && (
              <div style={{ marginTop: 10, marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* Always-visible Primary Trading Setup (Social App + Seller Payout/Bank Info) */}
                <div style={{ padding: '11px 12px', borderRadius: 14, background: 'rgba(169,221,53,0.12)', border: '1px solid rgba(101,163,13,0.24)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#1c1917' }}>
                      💬 Messaging App for Trading *
                    </div>
                    {(primarySocialApp === 'viber' || primarySocialApp === 'whatsapp') && phone.trim() && (
                      <button
                        type="button"
                        onClick={() => setPrimarySocialValue(phone.trim())}
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          border: '1px solid rgba(28,25,23,0.18)',
                          background: '#ffffff',
                          color: '#1c1917',
                          fontSize: '0.67rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Same as phone
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '122px minmax(0, 1fr)', gap: 8 }}>
                    <select
                      aria-label="Primary messaging app"
                      value={primarySocialApp}
                      onChange={(e) => setPrimarySocialApp(e.target.value)}
                      style={{ width: '100%', padding: '9px 8px', borderRadius: 10, border: '1px solid rgba(28,25,23,0.14)', background: '#fff', color: '#1c1917', fontSize: '0.8rem', fontWeight: 700 }}
                    >
                      <option value="viber">Viber</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="telegram">Telegram</option>
                      <option value="line">LINE</option>
                    </select>
                    <input
                      aria-label="Messaging number or handle"
                      value={primarySocialValue}
                      onChange={(e) => setPrimarySocialValue(e.target.value)}
                      placeholder={
                        primarySocialApp === 'telegram'
                          ? '@username'
                          : primarySocialApp === 'line'
                            ? 'LINE ID'
                            : 'e.g. +95 9… or +61 4…'
                      }
                      style={{ width: '100%', padding: '9px 10px', borderRadius: 10, border: '1px solid rgba(28,25,23,0.14)', background: '#fff', color: '#1c1917', fontSize: '0.82rem' }}
                    />
                  </div>

                  {role === ROLE_OWNER && (
                    <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px dashed rgba(28,25,23,0.15)' }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#1c1917', marginBottom: 4 }}>
                        💳 Seller Bank / Payout Method *
                      </div>
                      <select
                        aria-label="Seller payout method"
                        value={primaryPayoutType}
                        onChange={(e) => setPrimaryPayoutType(e.target.value)}
                        style={{ width: '100%', padding: '9px 10px', borderRadius: 10, border: '1px solid rgba(28,25,23,0.14)', background: '#fff', color: '#1c1917', fontSize: '0.8rem', fontWeight: 700, marginBottom: primaryPayoutType === 'codOnly' ? 4 : 7 }}
                      >
                        <option value="auPayId">🇦🇺 Australia PayID (Phone or Email)</option>
                        <option value="auBsbAccount">🇦🇺 Australia BSB &amp; Account #</option>
                        <option value="thPromptPay">🇹🇭 Thailand PromptPay</option>
                        <option value="qrPay">📱 QR Pay (LINE Pay / Viber Pay / PromptPay / KBZPay)</option>
                        <option value="localBank">🏦 Myanmar / Local Bank Account</option>
                        <option value="codOnly">💵 Cash on Delivery (COD) Only</option>
                      </select>
                      {primaryPayoutType !== 'codOnly' && (
                        <>
                          <input
                            aria-label="Deposit-only payout detail"
                            value={primaryPayoutValue}
                            onChange={(e) => setPrimaryPayoutValue(e.target.value)}
                            placeholder={
                              primaryPayoutType === 'auPayId'
                                ? 'e.g. 0412 345 678 or pay@shop.com.au'
                                : primaryPayoutType === 'auBsbAccount'
                                  ? 'e.g. BSB 062-000 · Acc 1234 5678'
                                  : primaryPayoutType === 'thPromptPay'
                                    ? 'e.g. 081-234-5678'
                                    : primaryPayoutType === 'qrPay'
                                      ? 'e.g. LINE Pay · Viber Pay · PromptPay (optional label)'
                                      : 'e.g. KBZ / CB Bank · Acc name & #'
                            }
                            style={{ width: '100%', padding: '9px 10px', borderRadius: 10, border: '1px solid rgba(28,25,23,0.14)', background: '#fff', color: '#1c1917', fontSize: '0.82rem', marginBottom: 6 }}
                          />
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                            <label
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                padding: '7px 11px',
                                borderRadius: 10,
                                border: '1px dashed rgba(28,25,23,0.28)',
                                background: '#fff',
                                color: '#1c1917',
                                fontSize: '0.73rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              <span>📷 {regPaymentQr ? 'Change Payment QR' : (primaryPayoutType === 'qrPay' ? 'Upload Payment QR Photo *' : 'Add Payment QR Photo (LINE / Viber / Bank)')}</span>
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                style={{ display: 'none' }}
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!file) return;
                                  setRegQrError('');
                                  try {
                                    const compressed = await compressQrImageFile(file);
                                    setRegPaymentQr(compressed);
                                  } catch (err) {
                                    setRegQrError(err.message || 'Could not load QR image.');
                                  }
                                }}
                              />
                            </label>
                            {regPaymentQr && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <img
                                  src={regPaymentQr}
                                  alt="Payment QR preview"
                                  style={{ width: 54, height: 54, objectFit: 'contain', borderRadius: 8, background: '#fff', border: '1px solid rgba(28,25,23,0.14)', padding: 3 }}
                                />
                                <button
                                  type="button"
                                  onClick={() => setRegPaymentQr('')}
                                  style={{ fontSize: '0.69rem', fontWeight: 700, color: '#dc2626', background: 'none', border: 'none', cursor: 'pointer' }}
                                >
                                  Remove
                                </button>
                              </div>
                            )}
                          </div>
                          {regQrError && (
                            <div style={{ fontSize: '0.7rem', color: '#dc2626', fontWeight: 700, marginBottom: 4 }}>
                              {regQrError}
                            </div>
                          )}
                        </>
                      )}
                      <div style={{ fontSize: '0.67rem', color: '#44403c', lineHeight: 1.4 }}>
                        🔒 Deposit-only info (never card numbers or PINs) so buyers can pay and verify delivery.
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowOptionalSetup((v) => !v)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    borderRadius: 12,
                    border: '1px dashed rgba(28,25,23,0.2)',
                    background: 'rgba(28,25,23,0.03)',
                    color: '#44403c',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <span>{showOptionalSetup ? '− Hide optional address & extra apps' : '+ Optional: Add Delivery Address or Extra Payout / Social Apps'}</span>
                  <span style={{ fontSize: '0.67rem', color: '#78716c' }}>Optional</span>
                </button>

                {showOptionalSetup && (
                  <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {/* Saved Delivery Address (auto-fills Checkout so buyers never retype) */}
                    <div style={{ padding: '10px 11px', borderRadius: 12, background: 'rgba(28,25,23,0.04)', border: '1px solid rgba(28,25,23,0.08)' }}>
                      <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#1c1917', marginBottom: 6 }}>
                        📦 Default Delivery Address
                      </div>
                      <label className="staff-field">
                        <span>Country</span>
                        <select
                          value={regAddress.country}
                          onChange={(e) => setRegAddress((a) => ({ ...a, country: e.target.value, regionState: '' }))}
                          style={{ width: '100%', padding: '9px 10px', borderRadius: 10, border: '1px solid rgba(28,25,23,0.14)', background: '#fff', color: '#1c1917', fontSize: '0.82rem' }}
                        >
                          {DELIVERY_COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </label>
                      <label className="staff-field">
                        <span>Street Address</span>
                        <input
                          value={regAddress.street}
                          onChange={(e) => setRegAddress((a) => ({ ...a, street: e.target.value }))}
                          placeholder="Unit / Street name"
                        />
                      </label>
                      <label className="staff-field">
                        <span>Suburb / District / Township</span>
                        <input
                          value={regAddress.township}
                          onChange={(e) => setRegAddress((a) => ({ ...a, township: e.target.value }))}
                          placeholder="Suburb or city"
                        />
                      </label>
                      <label className="staff-field">
                        <span>State / Province / Region</span>
                        <select
                          value={regAddress.regionState}
                          onChange={(e) => setRegAddress((a) => ({ ...a, regionState: e.target.value }))}
                          style={{ width: '100%', padding: '9px 10px', borderRadius: 10, border: '1px solid rgba(28,25,23,0.14)', background: '#fff', color: '#1c1917', fontSize: '0.82rem' }}
                        >
                          <option value="">Select state / region</option>
                          {(LOCATIONS[regAddress.country] || []).map((loc) => (
                            <option key={loc} value={loc}>{loc}</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Seller Payout & Direct Contact Apps (only when registering as Seller/Owner) */}
                    {role === ROLE_OWNER && (
                      <div style={{ padding: '10px 11px', borderRadius: 12, background: 'rgba(169,221,53,0.12)', border: '1px solid rgba(101,163,13,0.22)' }}>
                        <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#1c1917', marginBottom: 4 }}>
                          💳 Seller Payout & Contact Apps
                        </div>
                        <div style={{ fontSize: '0.68rem', color: '#57534e', marginBottom: 6 }}>
                          🔒 Deposit-only transfer info (never card numbers or passwords). You can also edit this later in Seller Center.
                        </div>
                        <label className="staff-field">
                          <span>🇦🇺 Australia PayID (Phone or Email)</span>
                          <input
                            value={regPayout.auPayId}
                            onChange={(e) => setRegPayout((p) => ({ ...p, auPayId: e.target.value }))}
                            placeholder="e.g. 0412 345 678 or pay@shop.com.au"
                          />
                        </label>
                        <label className="staff-field">
                          <span>🇦🇺 Australia BSB & Account #</span>
                          <input
                            value={regPayout.auBsbAccount}
                            onChange={(e) => setRegPayout((p) => ({ ...p, auBsbAccount: e.target.value }))}
                            placeholder="e.g. BSB 062-000 · Acc 1234 5678"
                          />
                        </label>
                        <label className="staff-field">
                          <span>🇹🇭 Thailand PromptPay</span>
                          <input
                            value={regPayout.thPromptPay}
                            onChange={(e) => setRegPayout((p) => ({ ...p, thPromptPay: e.target.value }))}
                            placeholder="e.g. 081-234-5678"
                          />
                        </label>
                        <label className="staff-field">
                          <span>WhatsApp</span>
                          <input
                            value={regPayout.whatsapp}
                            onChange={(e) => setRegPayout((p) => ({ ...p, whatsapp: e.target.value }))}
                            placeholder="e.g. +61 412 345 678"
                          />
                        </label>
                        <label className="staff-field">
                          <span>LINE ID</span>
                          <input
                            value={regPayout.lineId}
                            onChange={(e) => setRegPayout((p) => ({ ...p, lineId: e.target.value }))}
                            placeholder="e.g. myshop_th"
                          />
                        </label>
                        <label className="staff-field">
                          <span>Viber</span>
                          <input
                            value={regPayout.viber}
                            onChange={(e) => setRegPayout((p) => ({ ...p, viber: e.target.value }))}
                            placeholder="e.g. +95 9… or +61…"
                          />
                        </label>
                        <label className="staff-field">
                          <span>Telegram</span>
                          <input
                            value={regPayout.telegram}
                            onChange={(e) => setRegPayout((p) => ({ ...p, telegram: e.target.value }))}
                            placeholder="e.g. @myshop_support"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              className={`google-demo-btn ${loading ? 'loading' : ''}`}
              disabled={loading}
            >
              {loading
                ? <><span className="signin-spinner" />{t('signin.signing')}</>
                : (otpSentTo ? t('signin.otpVerify') : 'Send One-Time Email Code')}
            </button>
          </form>
        )}

        {error && (
          <div className="signin-error">{error}</div>
        )}

        <div className="signin-divider">
          <span />{t('signin.or')}<span />
        </div>

        <button className="signin-guest-btn" onClick={onContinueAsGuest} type="button">
          <User size={15} />
          {t('signin.guest')}
          <ArrowRight size={13} />
        </button>

        <div className="signin-privacy">
          <Shield size={11} color="#10b981" />
          {t('signin.privacy')}
        </div>
      </div>

      <div className="signin-footer">
        <Mail size={11} />
        {t('signin.footer')}
      </div>
    </div>
  );
}
