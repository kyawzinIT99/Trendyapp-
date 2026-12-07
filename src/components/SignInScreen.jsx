import React, { useState, useEffect } from 'react';
import { Sparkles, Mail, Shield, ArrowRight, User, Lock } from 'lucide-react';
import {
  initGoogleSignIn,
  renderGoogleButton,
  GOOGLE_CLIENT_ID,
} from '../services/authService';
import { ROLE_KEEPER, ROLE_OWNER, isSheetOwner, userFromSheetRow } from '../services/roles';
import {
  joinOrdersSheet,
  loginWithPassword,
  requestOwnerOtp,
  verifyOwnerOtp,
} from '../services/n8nService';
import { useI18n } from '../services/i18n.jsx';

export function SignInScreen({ onSignIn, onContinueAsGuest }) {
  const { t } = useI18n();
  const [authTab, setAuthTab] = useState('login'); // 'login' | 'register' | 'forgot'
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

  const finishVerifiedLogin = async (rawRow) => {
    const sheetUser = userFromSheetRow(rawRow);
    if (!sheetUser || sheetUser.active === 'No') {
      setError(t('signin.inactive'));
      return;
    }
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

    setLoading(true);
    if (otpSentTo && otpSentTo === typedEmail.toLowerCase()) {
      if (String(code).replace(/\D/g, '').length < 6) {
        setLoading(false);
        setError(t('signin.otpWrong'));
        return;
      }
      const verified = await verifyOwnerOtp({
        name,
        phone,
        email: typedEmail,
        code,
        purpose: otpPurpose,
        password: newPassword,
        role,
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
              <span>{t('signin.phone')}</span>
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
