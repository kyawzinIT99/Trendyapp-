import { useEffect, useRef, useState } from 'react';
import { Mic, Sparkles, Square } from 'lucide-react';
import { requestLiveVoiceToken } from '../coloring/paidPacks.js';
import { createGeminiLiveSession } from '../services/geminiLiveVoice.js';
import { SCENES } from './themes.js';
import { SOUNDTRACKS } from './soundtracks.js';

const SCENE_IDS = SCENES.map((s) => s.id);
const TRACK_IDS = [...SOUNDTRACKS.map((t) => t.id), 'silent'];

const SYSTEM_INSTRUCTION = [
  'You are Trendy Studio’s warm, joyful bilingual birthday card voice helper for Burmese- and English-speaking families.',
  'Speak concisely (1–2 short friendly sentences per turn). Match the parent’s language (Burmese or English).',
  'Your job is to collect: child’s name, optional age, language (my, en, or both), a warm short birthday greeting (max 2 short lines), a theme sceneId, and a soundtrack trackId.',
  'As soon as you know the child’s name, immediately call the apply_birthday_card tool with all details you have so the parent sees the card update live!',
  'If the parent asks for a tweak (different theme, age, language, or message), call apply_birthday_card again with the updated fields.',
  `Available sceneId values: ${SCENE_IDS.join(', ')}.`,
  `Available trackId values: ${TRACK_IDS.join(', ')}.`,
].join(' ');

const TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'apply_birthday_card',
        description: 'Updates the live birthday card preview with name, optional age, language, greeting, theme sceneId, and music trackId.',
        parameters: {
          type: 'OBJECT',
          properties: {
            name: { type: 'STRING', description: 'Birthday person name (Burmese or English).' },
            age: { type: 'STRING', description: 'Optional age as digits only, e.g. "6".' },
            language: { type: 'STRING', enum: ['my', 'en', 'both'], description: 'Language of the card.' },
            greeting: { type: 'STRING', description: 'Short warm birthday wish (1–2 lines).' },
            sceneId: { type: 'STRING', enum: SCENE_IDS, description: 'Visual theme ID.' },
            trackId: { type: 'STRING', enum: TRACK_IDS, description: 'Music soundtrack ID.' },
          },
          required: ['name'],
        },
      },
    ],
  },
];

function formatTimer(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const rem = String(s % 60).padStart(2, '0');
  return `${m}:${rem}`;
}

export default function LiveVoiceCardHelper({
  isClub,
  session,
  disabled = false,
  language = 'en',
  onApplyCard,
  onRequireVip,
}) {
  const my = language === 'my';
  const [status, setStatus] = useState('idle'); // idle | fetching | connecting | listening | speaking
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [quota, setQuota] = useState(null); // { used, limit }
  const [subtitle, setSubtitle] = useState('');
  const [error, setError] = useState('');
  const [appliedFlash, setAppliedFlash] = useState(false);
  const liveRef = useRef(null);
  const flashTimerRef = useRef(null);

  useEffect(() => () => {
    liveRef.current?.stop();
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
  }, []);

  async function handleStart() {
    if (!isClub) {
      onRequireVip?.();
      return;
    }
    const memberCode = session?.memberCode || '';
    if (!memberCode) {
      onRequireVip?.();
      return;
    }

    setError('');
    setSubtitle('');
    setAppliedFlash(false);
    setStatus('fetching');

    try {
      const tokenResp = await requestLiveVoiceToken({
        memberCode,
        feature: 'birthday_helper',
      });
      if (!tokenResp?.token) {
        throw new Error('Could not start live voice session.');
      }
      setQuota({
        used: Number(tokenResp.sessionsUsedToday || 1),
        limit: Number(tokenResp.dailySessionLimit || 5),
      });
      const maxSec = Number(tokenResp.maxSessionSeconds || 180);
      setSecondsLeft(maxSec);

      const live = createGeminiLiveSession({
        token: tokenResp.token,
        model: tokenResp.model,
        systemInstruction: SYSTEM_INSTRUCTION,
        greetingPrompt: 'Greet the parent briefly and ask who the birthday card is for (name, age, Burmese or English, theme).',
        tools: TOOLS,
        maxSessionSeconds: maxSec,
        silenceTimeoutSeconds: Number(tokenResp.silenceTimeoutSeconds || 25),
        onStatus: (next) => setStatus(next),
        onTick: (sec) => setSecondsLeft(sec),
        onTranscript: ({ role, text }) => {
          if (!text) return;
          setSubtitle((prev) => {
            const label = role === 'ai' ? 'AI: ' : 'You: ';
            if (prev.startsWith(label)) return (prev + text).slice(-180);
            return (label + String(text).trimStart()).slice(-180);
          });
        },
        onToolCall: (name, args) => {
          if (name === 'apply_birthday_card' && onApplyCard) {
            onApplyCard(args);
            setAppliedFlash(true);
            if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
            flashTimerRef.current = setTimeout(() => setAppliedFlash(false), 3200);
            return { ok: true, applied: true };
          }
          return { ok: false, error: 'Unknown tool.' };
        },
        onError: (msg) => setError(msg),
        onClose: (reason) => {
          liveRef.current = null;
          setStatus('idle');
          if (reason === 'limit') {
            setSubtitle('Session finished (3:00 limit). Tap again for a new card!');
          } else if (reason === 'silence') {
            setSubtitle('Auto-paused after silence to save your VIP minutes.');
          }
        },
      });
      liveRef.current = live;
      await live.start();
    } catch (err) {
      liveRef.current = null;
      setStatus('idle');
      setError(err?.message || 'Could not start microphone or voice session.');
    }
  }

  function handleStop() {
    liveRef.current?.stop();
    liveRef.current = null;
    setStatus('idle');
  }

  const busy = status !== 'idle';
  const statusLabel = {
    fetching: my ? 'ချိတ်ဆက်နေပါတယ်…' : 'Starting…',
    connecting: my ? 'မိုက်ခရိုဖုန်း ဖွင့်နေပါတယ်…' : 'Connecting…',
    listening: my ? 'နားထောင်နေပါတယ်…' : 'Listening…',
    speaking: my ? 'ပြောနေပါတယ်…' : 'Speaking…',
  }[status] || '';

  return (
    <div className={`bs-live-voice ${busy ? 'is-live' : ''}`} data-testid="bs-live-voice">
      <div className="bs-live-voice-head">
        <div>
          <strong>
            <Sparkles size={14} aria-hidden="true" />{' '}
            {my ? 'အသံဖြင့် ကတ်လုပ်ရန်' : 'Live AI Voice Helper'}
          </strong>
          <small>
            {my
              ? 'မြန်မာ / English လိုပြောရုံနဲ့ နာမည်၊ ဆုတောင်းစာနှင့် Theme ကို အလိုအလျောက် ဖြည့်ပေးပါမည်။'
              : 'Club VIP feature — just speak naturally in your language to fill out your card automatically.'}
          </small>
        </div>
        {!isClub && <em className="bs-vip-pill">VIP</em>}
      </div>

      <div className="bs-live-voice-actions">
        {!busy ? (
          <button
            type="button"
            className="bs-live-btn"
            onClick={handleStart}
            disabled={disabled}
            data-testid="bs-live-voice-start"
          >
            <Mic size={16} aria-hidden="true" />
            {isClub ? (my ? 'စကားပြောပြီး ကတ်လုပ်မယ် (၃ မိနစ်)' : 'Speak to Create (3 min)') : '🌟 Unlock Live Voice with Club VIP'}
          </button>
        ) : (
          <button
            type="button"
            className="bs-live-btn is-stop"
            onClick={handleStop}
            data-testid="bs-live-voice-stop"
          >
            <Square size={14} aria-hidden="true" />
            {my ? 'ရပ်မယ်' : 'Stop'} ({formatTimer(secondsLeft)})
          </button>
        )}

        {busy && <span className="bs-live-status" aria-live="polite">{statusLabel}</span>}
        {appliedFlash && (
          <span className="bs-live-applied" data-testid="bs-live-voice-applied">
            ✨ Card updated!
          </span>
        )}
      </div>

      {quota && (
        <div className="bs-live-quota">
          Today: {quota.used}/{quota.limit} VIP voice sessions used (3 min max each)
        </div>
      )}
      {subtitle && <div className="bs-live-subtitle" aria-live="polite">{subtitle}</div>}
      {error && <div className="bs-live-error" role="alert">{error}</div>}
      <div className="bs-live-trust">
        <span>🛡️ Kid-Safe · No Ads · Voice audio is never stored</span>
        {' · '}
        <a href="/privacy/" target="_blank" rel="noreferrer">Privacy &amp; Safety</a>
      </div>
    </div>
  );
}
