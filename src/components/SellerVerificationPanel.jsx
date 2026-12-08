import React, { useEffect, useState } from 'react';
import { useI18n } from '../services/i18n.jsx';
import {
  confirmSellerVerificationCode,
  isSellerVerified,
  requestSellerVerificationCode,
} from '../services/sellerVerification';

export function SellerVerificationPanel({ email, onVerified }) {
  const { t } = useI18n();
  const [verified, setVerified] = useState(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    isSellerVerified(email).then((ok) => {
      if (active) setVerified(ok);
    }).catch(() => {});
    return () => { active = false; };
  }, [email]);

  const verify = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = sent
        ? await confirmSellerVerificationCode(email, code.trim())
        : await requestSellerVerificationCode(email);
      if (result.error) {
        setError(result.error);
      } else if (sent) {
        setCode('');
        setVerified(true);
        onVerified();
      } else {
        setSent(true);
      }
    } catch {
      setError('service');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="admin-settings-group" onSubmit={verify}>
      <div className="admin-settings-group-title">{t('sellerVerify.title')}</div>
      <p className="admin-settings-desc" aria-live="polite">
        {t(verified ? 'sellerVerify.verified' : !email ? 'sellerVerify.noEmail' : sent ? 'sellerVerify.sent' : 'sellerVerify.instructions', { email })}
      </p>
      {error && <p role="alert">{t('sellerVerify.error.' + error)}</p>}
      {!verified && (
        <>
          {sent && (
            <div className="admin-settings-field">
              <label htmlFor="seller-verification-code">{t('sellerVerify.code')}</label>
              <input
                id="seller-verification-code"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/[^\d]/g, '').slice(0, 10))}
                autoComplete="one-time-code"
                inputMode="numeric"
              />
            </div>
          )}
          <button type="submit" className="admin-save-btn" disabled={busy || !email || (sent && code.length < 6)}>
            {t(busy ? 'sellerVerify.working' : sent ? 'sellerVerify.confirm' : 'sellerVerify.send')}
          </button>
          {sent && (
            <button type="button" className="admin-reset-btn" disabled={busy} onClick={() => {
              setSent(false);
              setError('');
              setCode('');
            }}>{t('sellerVerify.resend')}</button>
          )}
        </>
      )}
    </form>
  );
}
