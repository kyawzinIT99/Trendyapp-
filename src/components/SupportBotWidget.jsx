import React, { useState, useRef, useEffect } from 'react';
import { Bot, Send, X, ShieldAlert, MessageCircle } from 'lucide-react';
import {
  BOT_MAX_CHARS,
  CUSTOMER_QUICK_QUESTIONS,
  SELLER_QUICK_QUESTIONS,
  replyToBotMessage,
  validateBotInput,
} from '../services/supportBot';
import { askTrendyBotRemote } from '../services/n8nService';

function initialMessages(mode, userName) {
  const hi = userName ? `Hi ${userName}! ` : '';
  return [
    {
      id: 'welcome',
      role: 'bot',
      rejected: false,
      text:
        mode === 'seller'
          ? `${hi}Welcome to Trendy Seller Manager. Ask about listings, Bulk CSV, My Dispatch, or ?shop= links. Note: Trendy Shop does not hold funds or provide financial support — connect directly with buyers and verify payment before shipping.`
          : `${hi}Welcome to Trendy Sales & Support. Ask in English or Burmese about products, orders, selling free, or feedback. Note: Trendy Shop does not hold funds or provide financial support — buyers and sellers pay and connect directly.`,
    },
  ];
}

function SupportBotBody({ mode = 'customer', compact = false, userName = '', sellerItems = [], catalogItems = [] }) {
  const [messages, setMessages] = useState(() => initialMessages(mode, userName));
  const [input, setInput] = useState('');
  const [guardNotice, setGuardNotice] = useState('');
  const [sending, setSending] = useState(false);
  const [sessionId] = useState(() => 'web_' + Math.random().toString(36).slice(2, 10));
  const endRef = useRef(null);

  const quickQuestions = mode === 'seller' ? SELLER_QUICK_QUESTIONS : CUSTOMER_QUICK_QUESTIONS;
  const botContext = { userName, sellerItems, catalogItems };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendQuestion = async (questionText) => {
    const clean = String(questionText ?? input).trim();
    if (!clean || sending) return;
    setGuardNotice('');

    const check = validateBotInput(clean);
    if (!check.ok) {
      setMessages((prev) => [
        ...prev,
        { id: `u_${Date.now()}`, role: 'user', text: clean },
        { id: `b_${Date.now() + 1}`, role: 'bot', text: check.reason, rejected: true },
      ]);
      setInput('');
      return;
    }

    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: clean }]);
    setInput('');
    setSending(true);

    const sellerContext = mode === 'seller' && Array.isArray(sellerItems)
      ? `${sellerItems.length} listed items: ${sellerItems.slice(0, 6).map((it) => it.name).join(', ')}`.slice(0, 280)
      : '';

    try {
      const remote = await askTrendyBotRemote({
        message: clean,
        mode,
        userName,
        sessionId,
        sellerContext,
      });
      if (remote.ok && remote.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `b_${Date.now() + 1}`,
            role: 'bot',
            text: remote.reply,
            rejected: false,
            feedbackLogged: Boolean(remote.isFeedback),
          },
        ]);
        return;
      }
      const fallback = replyToBotMessage(clean, mode, botContext);
      setMessages((prev) => [
        ...prev,
        { id: `b_${Date.now() + 1}`, role: 'bot', text: fallback.text, rejected: fallback.rejected },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handlePaste = (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    if (items.some((it) => it.kind === 'file') || (e.clipboardData?.files?.length || 0) > 0) {
      e.preventDefault();
      setGuardNotice('PNG, image, and file uploads are restricted in this support bot.');
      return;
    }
    const pasted = e.clipboardData?.getData('text') || '';
    if (pasted.length > BOT_MAX_CHARS) {
      e.preventDefault();
      setGuardNotice(`Large text pastes are restricted (max ${BOT_MAX_CHARS} characters).`);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setGuardNotice('PNG, image, and file drops are restricted. Please type a short Trendy website question.');
  };

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      style={{ display: 'flex', flexDirection: 'column', gap: 10, height: compact ? 420 : 'auto' }}
    >
      {/* Guardrail Policy Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '7px 10px',
          borderRadius: 10,
          background: '#f6f3ee',
          border: '1px solid rgba(28,25,23,0.08)',
          fontSize: '0.7rem',
          color: '#57534e',
          fontWeight: 600,
        }}
      >
        <ShieldAlert size={13} color="#4d563c" style={{ flexShrink: 0 }} />
        <span>Trendy Website Help Only · Short text (max {BOT_MAX_CHARS} chars) · No URLs, large text, or PNG uploads</span>
      </div>

      {/* Quick-Tap Topic Chips */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {quickQuestions.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => sendQuestion(q)}
            style={{
              fontSize: '0.7rem',
              fontWeight: 600,
              padding: '5px 9px',
              borderRadius: 999,
              border: '1px solid rgba(28,25,23,0.12)',
              background: '#fff',
              color: '#1c1917',
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Messages */}
      <div
        style={{
          flex: 1,
          minHeight: compact ? 180 : 240,
          maxHeight: compact ? 250 : 340,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          padding: '8px 4px',
        }}
      >
        {messages.map((m) => (
          <div
            key={m.id}
            style={{
              alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '88%',
              padding: '9px 12px',
              borderRadius: m.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
              background:
                m.role === 'user'
                  ? '#171914'
                  : m.rejected
                    ? 'rgba(239,68,68,0.08)'
                    : '#f6f3ee',
              border: m.rejected ? '1px solid rgba(239,68,68,0.28)' : '1px solid rgba(28,25,23,0.07)',
              color: m.role === 'user' ? '#f6f3ee' : m.rejected ? '#991b1b' : '#1c1917',
              fontSize: '0.78rem',
              lineHeight: 1.48,
              whiteSpace: 'pre-line',
              wordBreak: 'break-word',
            }}
          >
            {m.text}
            {m.feedbackLogged && (
              <div style={{ marginTop: 4, fontSize: '0.66rem', fontWeight: 700, color: '#15803d' }}>
                ✓ Feedback sent to Trendy team
              </div>
            )}
          </div>
        ))}
        {sending && (
          <div
            style={{
              alignSelf: 'flex-start',
              padding: '8px 12px',
              borderRadius: '14px 14px 14px 4px',
              background: '#f6f3ee',
              border: '1px solid rgba(28,25,23,0.07)',
              color: '#57534e',
              fontSize: '0.75rem',
              fontStyle: 'italic',
            }}
          >
            Thinking...
          </div>
        )}
        <div ref={endRef} />
      </div>

      {guardNotice && (
        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#b91c1c', padding: '4px 8px', borderRadius: 8, background: 'rgba(239,68,68,0.08)' }}>
          ⚠️ {guardNotice}
        </div>
      )}

      {/* Text-only Input Bar (No File Upload Button, Strict 300-Char Limit) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
      >
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            type="text"
            maxLength={BOT_MAX_CHARS}
            value={input}
            onPaste={handlePaste}
            onChange={(e) => {
              setGuardNotice('');
              setInput(e.target.value.slice(0, BOT_MAX_CHARS));
            }}
            placeholder={
              mode === 'seller'
                ? 'Ask about Bulk CSV, My Dispatch, or products...'
                : 'Ask about orders, tracking, vouchers, or sign-in...'
            }
            style={{
              flex: 1,
              padding: '9px 12px',
              borderRadius: 10,
              border: '1.5px solid rgba(28,25,23,0.2)',
              background: '#f8f7f2',
              color: '#171914',
              caretColor: '#171914',
              fontSize: '0.82rem',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            disabled={sending}
            style={{
              padding: '0 14px',
              borderRadius: 10,
              border: 'none',
              background: '#171914',
              color: '#f6f3ee',
              fontSize: '0.78rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: sending ? 'wait' : 'pointer',
              opacity: sending ? 0.65 : 1,
            }}
          >
            <Send size={13} />
            <span>{sending ? '...' : 'Ask'}</span>
          </button>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', color: '#78716c', padding: '0 2px' }}>
          <span>No links · No PNG/files</span>
          <span>{input.length}/{BOT_MAX_CHARS}</span>
        </div>
      </form>
    </div>
  );
}

/** Embedded Help Bot inside Individual Seller Center / Admin Panel. */
export function SellerSupportBotPanel({ userName = '', sellerItems = [], catalogItems = [] }) {
  return (
    <SupportBotBody
      mode="seller"
      compact={false}
      userName={userName}
      sellerItems={sellerItems}
      catalogItems={catalogItems}
    />
  );
}

/** Floating Customer Support Bot on the Storefront. */
export function FloatingCustomerBot({ userName = '', catalogItems = [] }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {open && (
        <div
          style={{
            position: 'fixed',
            right: 14,
            bottom: 72,
            zIndex: 960,
            width: 'min(360px, calc(100vw - 28px))',
            background: '#ffffff',
            borderRadius: 18,
            boxShadow: '0 18px 44px rgba(23,25,20,0.22)',
            border: '1px solid rgba(28,25,23,0.1)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 14px',
              background: '#171914',
              color: '#f6f3ee',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bot size={16} color="#a9dd35" />
              <div>
                <div style={{ fontSize: '0.82rem', fontWeight: 800 }}>Trendy Support Bot</div>
                <div style={{ fontSize: '0.66rem', color: '#a8a29e' }}>AI Sales &amp; Feedback · EN / မြန်မာ</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <a
                href="https://t.me/TrendyAppShop_bot"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: '#a9dd35',
                  textDecoration: 'none',
                  padding: '3px 8px',
                  borderRadius: 999,
                  border: '1px solid rgba(169,221,53,0.35)',
                }}
              >
                Telegram ↗
              </a>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close support bot"
                style={{ background: 'none', border: 'none', color: '#f6f3ee', cursor: 'pointer', padding: 4 }}
              >
                <X size={16} />
              </button>
            </div>
          </div>
          <div style={{ padding: 12 }}>
            <SupportBotBody mode="customer" compact userName={userName} catalogItems={catalogItems} />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open Trendy Support Bot"
        style={{
          position: 'fixed',
          right: 14,
          bottom: 18,
          zIndex: 950,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '9px 14px',
          borderRadius: 999,
          border: '1px solid rgba(169,221,53,0.45)',
          background: '#171914',
          color: '#f6f3ee',
          fontSize: '0.76rem',
          fontWeight: 800,
          boxShadow: '0 10px 24px rgba(23,25,20,0.24)',
          cursor: 'pointer',
        }}
      >
        <MessageCircle size={15} color="#a9dd35" />
        <span>{open ? 'Close Help' : 'Help Bot'}</span>
      </button>
    </>
  );
}
