import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight, Check, ChevronDown, Copy, Globe, KeyRound, Languages,
  Mic, MicOff, Search, Send, Trash2, Volume2, Wallet, X,
} from 'lucide-react';
import InAppBrowserBanner from '../components/InAppBrowserBanner.jsx';
import MobileTabBar from '../components/MobileTabBar.jsx';
import { LANGUAGES, REFILL_PACKS, getLanguage, searchLanguages } from './languages.js';
import { createLiveTranslateSession } from './translateClient.js';
import { openNativeTranslateWeb } from '../services/nativeDownload.js';
import {
  buildRefillTelegramUrl,
  buildRefillWhatsAppUrl,
  fetchTranslateBalance,
  normalizeTranslateCode,
  readSavedTranslateCode,
  reportTranslateUsage,
  requestTranslateToken,
  saveTranslateCode,
  submitTranslateOrderAlert,
} from './translateApi.js';
import './translate.css';

function formatTimer(sec = 0) {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function LanguagePickerModal({ open, title, selectedCode, onSelect, onClose }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  const filtered = useMemo(() => searchLanguages(query), [query]);
  const popular = useMemo(() => LANGUAGES.filter((l) => l.popular), []);

  if (!open) return null;

  return (
    <div className="tr-modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="tr-modal" onClick={(e) => e.stopPropagation()}>
        <div className="tr-modal-head">
          <strong>{title}</strong>
          <button type="button" className="tr-icon-btn" onClick={onClose} aria-label="Close language picker">
            <X size={18} />
          </button>
        </div>
        <div className="tr-search-wrap">
          <Search size={16} aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${LANGUAGES.length} languages…`}
            aria-label="Search languages"
          />
        </div>
        {!query && (
          <div className="tr-popular-row">
            {popular.map((l) => (
              <button
                key={l.code}
                type="button"
                className={`tr-chip ${l.code === selectedCode ? 'is-active' : ''}`}
                onClick={() => { onSelect(l.code); onClose(); }}
              >
                {l.native}
              </button>
            ))}
          </div>
        )}
        <div className="tr-lang-list">
          {filtered.map((l) => {
            const active = l.code === selectedCode;
            return (
              <button
                key={l.code}
                type="button"
                className={`tr-lang-item ${active ? 'is-active' : ''}`}
                onClick={() => { onSelect(l.code); onClose(); }}
              >
                <span className="tr-lang-names" dir="auto">
                  <strong>{l.native}</strong>
                  <small>{l.name} · {l.code.toUpperCase()}</small>
                </span>
                {active && <Check size={17} aria-hidden="true" />}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <p className="tr-empty">No matching language found.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function TranslateStudio() {
  const isNativeMobile = import.meta.env.VITE_MOBILE_APP === '1';
  const isAppEmbed = useMemo(() => {
    if (isNativeMobile) return true;
    try {
      return new URLSearchParams(window.location.search).get('app') === '1';
    } catch {
      return false;
    }
  }, [isNativeMobile]);

  const [sourceCode, setSourceCode] = useState('en');
  const [targetCode, setTargetCode] = useState('es');
  const [pickerSide, setPickerSide] = useState(null); // 'source' | 'target' | null
  const [walletOpen, setWalletOpen] = useState(false);

  const initialTranslateCode = () => {
    try {
      const fromUrl = normalizeTranslateCode(new URLSearchParams(window.location.search).get('code') || '');
      if (/^TRANS-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(fromUrl)) {
        saveTranslateCode(fromUrl);
        return fromUrl;
      }
    } catch { /* ignore */ }
    return readSavedTranslateCode();
  };
  const [creditCode, setCreditCode] = useState(initialTranslateCode);
  const [codeDraft, setCodeDraft] = useState(initialTranslateCode);
  const [balance, setBalance] = useState(null); // { remainingSeconds, totalSeconds, expiresAt }
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletError, setWalletError] = useState('');
  const [refillMode, setRefillMode] = useState('same'); // 'same' | 'new'
  const [orderContact, setOrderContact] = useState('');
  const [reqMinutes, setReqMinutes] = useState(60);
  const [reqBusy, setReqBusy] = useState(false);
  const [orderNotice, setOrderNotice] = useState(null); // { ok, text }
  const noticeRef = useRef(null);

  const [status, setStatus] = useState('idle'); // idle | connecting | listening | speaking | paused | error
  const [muted, setMuted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [remainingSec, setRemainingSec] = useState(180);
  const [errorMsg, setErrorMsg] = useState('');
  const [showWebFallback, setShowWebFallback] = useState(false);

  const [sourceText, setSourceText] = useState('');
  const [targetText, setTargetText] = useState('');
  const [history, setHistory] = useState([]);
  const [copiedId, setCopiedId] = useState(null);

  const sessionRef = useRef(null);
  const startId = useRef(0);
  const activeCodeRef = useRef(creditCode);
  activeCodeRef.current = creditCode;

  const sourceLang = getLanguage(sourceCode);
  const targetLang = getLanguage(targetCode);
  const isLive = status === 'connecting' || status === 'listening' || status === 'speaking' || status === 'paused';

  useEffect(() => {
    if (!creditCode) return;
    fetchTranslateBalance(creditCode)
      .then((data) => {
        if (data?.ok) setBalance(data);
      })
      .catch(() => {});
  }, [creditCode]);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('code')) {
        url.searchParams.delete('code');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch { /* ignore */ }
    window.addEventListener('pagehide', stopSession);
    return () => {
      window.removeEventListener('pagehide', stopSession);
      stopSession();
    };
  }, []);

  function commitCurrentTurnToHistory(src, tgt) {
    if (!src.trim() && !tgt.trim()) return;
    setHistory((prev) => [
      {
        id: `${Date.now()}-${prev.length}`,
        from: sourceCode,
        to: targetCode,
        source: src.trim(),
        target: tgt.trim(),
      },
      ...prev.slice(0, 24),
    ]);
  }

  function swapLanguages() {
    if (isLive) stopSession();
    setSourceCode(targetCode);
    setTargetCode(sourceCode);
    setSourceText(targetText);
    setTargetText(sourceText);
  }

  async function applyCreditCode(e) {
    e?.preventDefault();
    const cleaned = normalizeTranslateCode(codeDraft);
    setWalletError('');
    if (!cleaned.startsWith('TRANS-')) {
      setWalletError('Live Translate uses its own TRANS- minute code (separate from CLUB- VIP).');
      return;
    }
    setWalletBusy(true);
    try {
      const data = await fetchTranslateBalance(cleaned);
      if (!data?.ok) throw new Error(data?.error || 'Could not verify code.');
      if (cleaned !== creditCode) stopSession();
      saveTranslateCode(cleaned);
      setCreditCode(cleaned);
      setBalance(data);
      setWalletOpen(false);
    } catch (err) {
      setWalletError(err?.message || 'Unable to verify TRANS- code.');
    } finally {
      setWalletBusy(false);
    }
  }

  function signOutCredit() {
    stopSession();
    saveTranslateCode('');
    setCreditCode('');
    setCodeDraft('');
    setBalance(null);
    setWalletError('');
  }

  async function startSession() {
    setErrorMsg('');
    setShowWebFallback(false);
    if (!creditCode) {
      setWalletOpen(true);
      setWalletError('Enter a TRANS- minute credit code to start live translation.');
      return;
    }
    if (balance && Number(balance.remainingSeconds) <= 0) {
      const msg = 'No minutes remaining. Refill your TRANS- balance to keep translating.';
      setErrorMsg(msg);
      setWalletError(msg);
      setWalletOpen(true);
      return;
    }

    // Commit previous turn before starting fresh
    if (sourceText || targetText) {
      commitCurrentTurnToHistory(sourceText, targetText);
      setSourceText('');
      setTargetText('');
    }

    const id = ++startId.current;
    setElapsedSec(0);
    setStatus('connecting');
    try {
      const data = await requestTranslateToken({
        code: creditCode,
        sourceLanguageCode: sourceCode,
        targetLanguageCode: targetCode,
      });

      if (id !== startId.current) return;
      const session = createLiveTranslateSession({
        token: data.token,
        model: data.model || 'models/gemini-4-live-translate',
        sourceLanguageCode: sourceCode,
        targetLanguageCode: targetCode,
        echoTargetLanguage: false,
        maxSessionSeconds: data.maxSessionSeconds || 180,
        silenceTimeoutSeconds: data.silenceTimeoutSeconds || 30,
        muted: false,
        onStatus: (next) => setStatus(next),
        onTranscript: ({ role, text }) => {
          if (role === 'source') setSourceText((prev) => `${prev}${text}`);
          else setTargetText((prev) => `${prev}${text}`);
        },
        onTick: ({ remainingSeconds, elapsedSeconds }) => {
          setRemainingSec(remainingSeconds);
          setElapsedSec(elapsedSeconds);
        },
        onError: (msg) => {
          setErrorMsg(msg);
          setShowWebFallback(true);
        },
        onClose: (reason, totalElapsed) => {
          sessionRef.current = null;
          setStatus('idle');
          setMuted(false);
          if (totalElapsed > 0) {
            reportTranslateUsage({ code: creditCode, elapsedSeconds: totalElapsed })
              .then((updated) => {
                if (updated?.ok && activeCodeRef.current === creditCode) {
                  setBalance(updated);
                  if (Number(updated.remainingSeconds) <= 0) {
                    const msg = 'No minutes remaining. Refill your TRANS- balance to keep translating.';
                    setErrorMsg(msg);
                    setWalletError(msg);
                    setWalletOpen(true);
                  }
                }
              });
          }
          if (reason === 'silence') setErrorMsg('Paused after silence to protect your minute balance.');
          if (reason === 'limit') setErrorMsg('Session limit reached. Tap Start to continue.');
        },
      });

      sessionRef.current = session;
      await session.start();
    } catch (err) {
      if (id !== startId.current) return;
      stopSession();
      setStatus('error');
      const msg = err?.message || 'Could not start live translation.';
      setErrorMsg(msg);
      if (/no minutes remaining|expired|trans-/i.test(msg)) {
        setWalletError(msg);
        setWalletOpen(true);
      } else {
        setShowWebFallback(true);
      }
    }
  }

  function stopSession() {
    // Invalidate a pending token even when the microphone session does not exist yet.
    startId.current += 1;
    sessionRef.current?.stop();
    sessionRef.current = null;
    setMuted(false);
    setStatus('idle');
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    sessionRef.current?.setMuted(next);
  }

  async function copyText(id, text) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch { /* ignore */ }
  }

  const remainingSecLabel = balance
    ? (balance.remainingSeconds <= 0
      ? '0:00 left'
      : balance.remainingSeconds < 600
        ? `${formatTimer(balance.remainingSeconds)} left`
        : `${Math.floor(balance.remainingSeconds / 60)} min left`)
    : null;

  return (
    <div className="tr-app">
      {!isAppEmbed && <InAppBrowserBanner lang="en" />}

      <header className={`tr-header${isAppEmbed ? ' is-embed' : ''}`}>
        {!isAppEmbed && (
          <a href="../" className="tr-home-pill" aria-label="Back to Home">← Home</a>
        )}
        {isAppEmbed ? (
          <div className="tr-brand">
            <span className="tr-logo-mark"><Languages size={18} /></span>
            <span>
              <strong>Trendy Translate</strong>
              <small>{LANGUAGES.length} languages · Real-time AI</small>
            </span>
          </div>
        ) : (
          <a href="../" className="tr-brand">
            <span className="tr-logo-mark"><Languages size={18} /></span>
            <span>
              <strong>Trendy Translate</strong>
              <small>{LANGUAGES.length} languages · Real-time AI</small>
            </span>
          </a>
        )}
        <button
          type="button"
          className={`tr-wallet-pill ${creditCode ? 'is-ready' : ''}`}
          onClick={() => setWalletOpen(true)}
          data-testid="translate-wallet-btn"
        >
          <Wallet size={15} />
          <span>{remainingSecLabel || (creditCode ? 'Wallet' : 'Refill / Code')}</span>
        </button>
      </header>

      <main className="tr-main">
        {/* Google-Translate-style Any-to-Any Language Bar */}
        <section className="tr-lang-bar" aria-label="Language selection">
          <button
            type="button"
            className="tr-lang-btn"
            onClick={() => setPickerSide('source')}
            data-testid="translate-source-btn"
          >
            <small>Speak</small>
            <strong>{sourceLang.native}</strong>
            <ChevronDown size={16} />
          </button>

          <button
            type="button"
            className="tr-swap-btn"
            onClick={swapLanguages}
            aria-label="Swap languages"
            title="Swap languages"
          >
            <ArrowLeftRight size={18} />
          </button>

          <button
            type="button"
            className="tr-lang-btn"
            onClick={() => setPickerSide('target')}
            data-testid="translate-target-btn"
          >
            <small>Translate to</small>
            <strong>{targetLang.native}</strong>
            <ChevronDown size={16} />
          </button>
        </section>

        {/* Live Dual Transcript Stage */}
        <section className="tr-stage">
          <div className="tr-card">
            <div className="tr-card-head">
              <span>{sourceLang.name} ({sourceLang.code.toUpperCase()})</span>
              {sourceText && (
                <button type="button" className="tr-mini-btn" onClick={() => copyText('src', sourceText)}>
                  {copiedId === 'src' ? <Check size={13} /> : <Copy size={13} />} Copy
                </button>
              )}
            </div>
            <p className={`tr-transcript ${sourceText ? '' : 'is-placeholder'}`} dir="auto">
              {sourceText || (isLive ? 'Listening… speak naturally into your microphone.' : 'Tap the microphone below to speak in any language.')}
            </p>
          </div>

          <div className="tr-card is-target">
            <div className="tr-card-head">
              <span><Volume2 size={14} /> {targetLang.name} ({targetLang.code.toUpperCase()})</span>
              {targetText && (
                <button type="button" className="tr-mini-btn" onClick={() => copyText('tgt', targetText)}>
                  {copiedId === 'tgt' ? <Check size={13} /> : <Copy size={13} />} Copy
                </button>
              )}
            </div>
            <p className={`tr-transcript is-large ${targetText ? '' : 'is-placeholder'}`} dir="auto">
              {targetText || 'Live translated voice & subtitles will appear here in real time.'}
            </p>
          </div>
        </section>

        {/* Status, Timer & Live Mic Dock */}
        <section className="tr-dock">
          <div className="tr-status-row">
            <span className={`tr-status-pill is-${status}`}>
              <i /> {status === 'idle' ? 'Ready' : status}
            </span>
            <span className="tr-timer">
              {isLive ? `${formatTimer(elapsedSec)} · ${formatTimer(remainingSec)} left` : 'Max 3:00 / session'}
            </span>
          </div>

          {errorMsg && <p className="tr-error" role="alert">{errorMsg}</p>}
          {isNativeMobile && showWebFallback && !isLive && (
            <a
              className="tr-web-fallback"
              href="https://trendyshop.app/translate/?app=1"
              onClick={(e) => {
                if (openNativeTranslateWeb(creditCode)) e.preventDefault();
              }}
            >
              <Globe size={15} /> Open Live Translate
            </a>
          )}

          <div className="tr-mic-controls">
            {isLive && (
              <button
                type="button"
                className={`tr-side-btn ${muted ? 'is-muted' : ''}`}
                disabled={status === 'connecting'}
                onClick={toggleMute}
                aria-label={muted ? 'Resume microphone' : 'Mute microphone'}
              >
                {muted ? <MicOff size={20} /> : <Mic size={20} />}
                <span>{muted ? 'Paused' : 'Mute'}</span>
              </button>
            )}

            <button
              type="button"
              className={`tr-mic-btn ${isLive ? 'is-live' : ''}`}
              onClick={isLive ? stopSession : startSession}
              aria-label={isLive ? 'Stop translation' : 'Start live translation'}
              data-testid="translate-mic-btn"
            >
              {status === 'speaking' ? <Volume2 size={30} /> : <Mic size={30} />}
            </button>

            {isLive && (
              <button
                type="button"
                className="tr-side-btn is-swap"
                onClick={swapLanguages}
                aria-label="Switch speaker direction"
              >
                <ArrowLeftRight size={20} />
                <span>Turn</span>
              </button>
            )}
          </div>
          <p className="tr-dock-note">
            <Globe size={13} /> Powered by Gemini Live Translate · Separate <strong>TRANS-</strong> minute wallet (not included in free or CLUB- VIP).
          </p>
        </section>

        {/* Recent Conversation Log */}
        {history.length > 0 && (
          <section className="tr-history">
            <div className="tr-history-head">
              <strong>Recent conversation</strong>
              <button type="button" className="tr-mini-btn" onClick={() => setHistory([])}>
                <Trash2 size={13} /> Clear
              </button>
            </div>
            {history.map((item) => (
              <article key={item.id} className="tr-history-item">
                <small>{item.from.toUpperCase()} → {item.to.toUpperCase()}</small>
                {item.source && <p dir="auto">{item.source}</p>}
                {item.target && <p className="is-target-line" dir="auto">{item.target}</p>}
              </article>
            ))}
          </section>
        )}
      </main>

      {/* Searchable 70+ Language Picker Modal */}
      <LanguagePickerModal
        open={Boolean(pickerSide)}
        title={pickerSide === 'source' ? 'Speak Language' : 'Translate To'}
        selectedCode={pickerSide === 'source' ? sourceCode : targetCode}
        onSelect={(code) => {
          if (pickerSide === 'source') setSourceCode(code);
          else setTargetCode(code);
        }}
        onClose={() => setPickerSide(null)}
      />

      {/* Dedicated TRANS- Refill & Wallet Sheet */}
      {walletOpen && (
        <div className="tr-modal-backdrop" role="dialog" aria-modal="true" aria-label="Translate Credit Wallet" onClick={() => setWalletOpen(false)}>
          <div className="tr-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tr-modal-head">
              <strong><Wallet size={17} /> Translate Credit Wallet</strong>
              <button type="button" className="tr-icon-btn" onClick={() => setWalletOpen(false)} aria-label="Close wallet">
                <X size={18} />
              </button>
            </div>
            <p className="tr-wallet-copy">
              Live Translate uses its own <strong>TRANS-</strong> minute credit wallet (separate from free access and CLUB- VIP codes).
            </p>

            {balance && (
              <div className="tr-balance-box">
                <div>
                  <small>Active code: {creditCode}</small>
                  <strong>{formatTimer(balance.remainingSeconds)} remaining</strong>
                  {balance.expiresAt && (
                    <small className="tr-balance-exp">Valid until {String(balance.expiresAt).slice(0, 10)}</small>
                  )}
                </div>
                <button type="button" className="tr-mini-btn" onClick={signOutCredit}>Sign out</button>
              </div>
            )}

            {creditCode && (
              <div className="tr-refill-mode" role="group" aria-label="Refill option">
                <button
                  type="button"
                  className={refillMode === 'same' ? 'is-active' : ''}
                  onClick={() => { setRefillMode('same'); setOrderNotice(null); }}
                >
                  Same code (add minutes)
                </button>
                <button
                  type="button"
                  className={refillMode === 'new' ? 'is-active' : ''}
                  onClick={() => { setRefillMode('new'); setOrderNotice(null); }}
                >
                  New separate code
                </button>
              </div>
            )}

            <p className="tr-refill-hint">
              {creditCode && refillMode === 'same'
                ? `Refill adds minutes to your SAME code (${creditCode}). You will receive confirmation back via email or Telegram.`
                : 'Requesting a new code gives you a DIFFERENT separate TRANS- code (for another phone or gift), sent back via email or Telegram.'}
            </p>

            <form className="tr-code-form" onSubmit={applyCreditCode}>
              <label htmlFor="trans-code-input">
                <KeyRound size={14} /> Enter TRANS- credit code
              </label>
              <div className="tr-code-row">
                <input
                  id="trans-code-input"
                  value={codeDraft}
                  onChange={(e) => setCodeDraft(e.target.value)}
                  placeholder="TRANS-XXXX-XXXX"
                  autoCapitalize="characters"
                  autoComplete="off"
                />
                <button type="submit" className="tr-primary-btn" disabled={walletBusy}>
                  {walletBusy ? '…' : 'Apply'}
                </button>
              </div>
              {walletError && <p className="tr-error" role="alert">{walletError}</p>}
            </form>

            <div className="tr-packs">
              <strong>
                {creditCode && refillMode === 'same'
                  ? `Request top-up for ${creditCode}`
                  : 'Request a separate TRANS- code'}
              </strong>

              {!isAppEmbed ? (
                <>
                  <input
                    className="tr-contact-input"
                    type="text"
                    value={orderContact}
                    onChange={(e) => setOrderContact(e.target.value)}
                    placeholder="Email or @telegram to receive your code (optional)"
                    maxLength={80}
                  />
                  {REFILL_PACKS.map((pack) => {
                    const packMinutes = pack.minutes || (pack.id === 'starter' ? 15 : pack.id === 'pro' ? 180 : 60);
                    const fireAlert = () => {
                      submitTranslateOrderAlert({
                        packLabel: pack.label,
                        minutes: packMinutes,
                        price: pack.price,
                        code: creditCode,
                        refillMode: creditCode ? refillMode : 'new',
                        buyerContact: orderContact.trim(),
                      }).then((res) => {
                        const same = res.isSameCode;
                        setOrderNotice({
                          ok: res.ok,
                          text: res.ok
                            ? (same
                              ? `✅ Refill request sent (${res.orderRef}). After confirmation, +${packMinutes} min will be added to your SAME code (${creditCode}) and sent back via email or Telegram.`
                              : `✅ New code request sent (${res.orderRef}). After confirmation, your NEW separate TRANS- code (${packMinutes} min) will be sent back via email or Telegram.`)
                            : `Request opened (${res.orderRef}). Send the message in Telegram/WhatsApp so we can reply with your ${same ? 'refilled' : 'new'} TRANS- code via email or Telegram.`,
                        });
                        setTimeout(() => noticeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
                      }).catch(() => {});
                    };
                    return (
                      <div key={pack.id} className="tr-pack-row">
                        <div>
                          <strong>{pack.label}</strong>
                          <small>{pack.price}</small>
                        </div>
                        <div className="tr-pack-actions">
                          <a
                            href={buildRefillTelegramUrl({
                              packLabel: pack.label,
                              code: creditCode,
                              refillMode: creditCode ? refillMode : 'new',
                              contact: orderContact.trim(),
                            })}
                            target="_blank"
                            rel="noreferrer"
                            onClick={fireAlert}
                          >
                            <Send size={13} /> Telegram
                          </a>
                          <a
                            href={buildRefillWhatsAppUrl({
                              packLabel: pack.label,
                              code: creditCode,
                              refillMode: creditCode ? refillMode : 'new',
                              contact: orderContact.trim(),
                            })}
                            target="_blank"
                            rel="noreferrer"
                            onClick={fireAlert}
                          >
                            WhatsApp
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </>
              ) : (
                <form
                  className="tr-code-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const email = orderContact.trim();
                    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                      setOrderNotice({ ok: false, text: 'Enter a valid email address to receive your TRANS- code.' });
                      return;
                    }
                    setReqBusy(true);
                    setOrderNotice(null);
                    const packLabel = `${reqMinutes} min`;
                    const res = await submitTranslateOrderAlert({
                      packLabel,
                      minutes: reqMinutes,
                      code: creditCode,
                      refillMode: creditCode ? refillMode : 'new',
                      buyerContact: email,
                    });
                    setReqBusy(false);
                    const same = res.isSameCode;
                    setOrderNotice({
                      ok: res.ok,
                      text: res.ok
                        ? (same
                          ? `✅ Request sent (${res.orderRef}). Once confirmed, +${reqMinutes} min will be added to your SAME code (${creditCode}) and emailed to ${email}.`
                          : `✅ Request sent (${res.orderRef}). Once confirmed, your NEW separate TRANS- code (${reqMinutes} min) will be emailed to ${email}.`)
                        : 'Could not send request right now. Please try again in a moment.',
                    });
                    if (res.ok) setOrderContact('');
                    setTimeout(() => noticeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
                  }}
                >
                  <div className="tr-refill-mode is-packs" role="group" aria-label="Minutes">
                    {REFILL_PACKS.map((pack) => (
                      <button
                        key={pack.id}
                        type="button"
                        className={reqMinutes === pack.minutes ? 'is-active' : ''}
                        onClick={() => setReqMinutes(pack.minutes)}
                      >
                        <strong>{pack.minutes} min</strong>
                        <small>{pack.price}</small>
                      </button>
                    ))}
                  </div>
                  <div className="tr-code-row">
                    <input
                      type="email"
                      required
                      value={orderContact}
                      onChange={(e) => setOrderContact(e.target.value)}
                      placeholder="your@gmail.com"
                      maxLength={80}
                      autoComplete="email"
                    />
                    <button type="submit" className="tr-primary-btn" disabled={reqBusy}>
                      {reqBusy ? '…' : 'Request'}
                    </button>
                  </div>
                </form>
              )}

              {orderNotice && (
                <p
                  ref={noticeRef}
                  className={orderNotice.ok ? 'tr-order-ok' : 'tr-error'}
                  role="status"
                >
                  {orderNotice.text}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
      {!isAppEmbed && <MobileTabBar active="translate" lang="en" dark basePrefix="../" />}
    </div>
  );
}
