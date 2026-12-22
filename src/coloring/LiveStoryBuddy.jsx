import { useEffect, useRef, useState } from 'react';
import { BookOpen, Mic, Sparkles, Square } from 'lucide-react';
import { requestLiveVoiceToken } from './paidPacks.js';
import { createGeminiLiveSession } from '../services/geminiLiveVoice.js';
import { THEMES } from './catalog.js';
import { gifts } from '../gift/offers.js';
import { useClubAccess } from '../services/clubAccess.js';

function formatTimer(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const rem = String(s % 60).padStart(2, '0');
  return `${m}:${rem}`;
}

function buildStorySystemPrompt(storyTitleEn, storyTitleMy, voiceMode) {
  const burmeseRule = voiceMode === 'both'
    ? 'Speak mainly in clear, simple English (1–3 short sentences per turn). Only when the child asks or seems stuck, give a brief, gentle Burmese hint, then return to English.'
    : 'CRITICAL: Speak in ENGLISH ONLY. Do NOT speak Burmese unless the child explicitly asks for a Burmese translation. Keep every sentence simple, warm, slow, and crystal-clear for English learners.';
  return [
    'You are Trendy Studio’s friendly, encouraging AI English Story Buddy for children (ages 5–14) and English learners.',
    `Today’s featured storybook is "${storyTitleEn}" (${storyTitleMy}).`,
    burmeseRule,
    'Start by greeting the child, briefly introducing the story, teaching 1 fun English word from the story, and asking them to say it or answer an easy question.',
    'Always keep every word kid-safe, positive, and fun.',
  ].join(' ');
}

export default function LiveStoryBuddy({ lang = 'en' }) {
  const my = lang === 'my';
  const { hasLiveVoice, session } = useClubAccess();
  const [selectedId, setSelectedId] = useState(gifts[0]?.id || 'stars');
  const [voiceMode, setVoiceMode] = useState('en'); // 'en' (English only default) | 'both' (Optional Burmese hints)
  const [status, setStatus] = useState('idle'); // idle | fetching | connecting | listening | speaking
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [quota, setQuota] = useState(null);
  const [subtitle, setSubtitle] = useState('');
  const [error, setError] = useState('');
  const liveRef = useRef(null);

  useEffect(() => () => {
    liveRef.current?.stop();
  }, []);

  const currentStory = gifts.find((g) => g.id === selectedId) || gifts[0];
  const currentTheme = THEMES.find((t) => t.id === `story-${currentStory?.id}`);
  const titleEn = currentTheme?.label?.en || 'Trendy Story';
  const titleMy = currentTheme?.label?.my || 'Trendy ပုံပြင်';

  async function handleStart() {
    if (!hasLiveVoice || !session?.memberCode) {
      window.dispatchEvent(new Event('trendy-open-unlock'));
      return;
    }

    setError('');
    setSubtitle('');
    setStatus('fetching');

    try {
      const tokenResp = await requestLiveVoiceToken({
        memberCode: session.memberCode,
        feature: 'story_buddy',
      });
      if (!tokenResp?.token) {
        throw new Error('Could not start Live AI Story Buddy.');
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
        systemInstruction: buildStorySystemPrompt(titleEn, titleMy, voiceMode),
        greetingPrompt: voiceMode === 'both'
          ? `Greet the child warmly in simple English, introduce the story "${titleEn}" in 1–2 short sentences, teach 1 easy English word with a short Burmese meaning, and ask the child to say the English word out loud.`
          : `Speak in ENGLISH ONLY. Greet the child warmly in simple English, introduce the story "${titleEn}" in 1–2 short sentences, teach 1 easy English word from it, and ask the child to say that English word out loud.`,
        maxSessionSeconds: maxSec,
        silenceTimeoutSeconds: Number(tokenResp.silenceTimeoutSeconds || 25),
        onStatus: (next) => setStatus(next),
        onTick: (sec) => setSecondsLeft(sec),
        onTranscript: ({ role, text }) => {
          if (!text) return;
          const clean = String(text).replace(/\*\*/g, '');
          setSubtitle((prev) => {
            const label = role === 'ai' ? 'Buddy: ' : 'You: ';
            if (prev.startsWith(label)) return (prev + clean).slice(-180);
            return (label + clean.trimStart()).slice(-180);
          });
        },
        onError: (msg) => setError(msg),
        onClose: (reason) => {
          liveRef.current = null;
          setStatus('idle');
          if (reason === 'limit') {
            setSubtitle(my
              ? '၃ မိနစ် ပြည့်ပါပြီ။ နောက်ထပ် ပုံပြင်တစ်ပုဒ် ပြန်စမ်းနိုင်ပါတယ်။'
              : '3:00 session finished! Tap again to practice another story.');
          } else if (reason === 'silence') {
            setSubtitle(my
              ? 'အသံငြိမ်နေ၍ VIP မိနစ်များ မကုန်အောင် ရပ်လိုက်ပါပြီ။'
              : 'Auto-paused after silence to protect your VIP minutes.');
          }
        },
      });
      liveRef.current = live;
      await live.start();
    } catch (err) {
      liveRef.current = null;
      setStatus('idle');
      setError(err?.message || 'Could not start microphone or story voice session.');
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
    connecting: my ? 'မိုက်ဖွင့်နေပါတယ်…' : 'Connecting mic…',
    listening: my ? 'နားထောင်နေပါတယ်…' : 'Listening…',
    speaking: my ? 'ပုံပြင်ပြောနေပါတယ်…' : 'Speaking…',
  }[status] || '';

  return (
    <div className={`studio-story-buddy ${busy ? 'is-live' : ''}`} data-testid="studio-story-buddy">
      <div className="studio-story-buddy-head">
        <div>
          <span className="studio-story-buddy-badge">
            <Sparkles size={12} aria-hidden="true" />{' '}
            {my ? 'AI အသံဖြင့် အင်္ဂလိပ်စာ လေ့ကျင့်ရန် · CLUB VIP' : 'AI VOICE ENGLISH TUTOR · CLUB VIP'}
          </span>
          <h3>
            <BookOpen size={18} aria-hidden="true" />{' '}
            {my ? 'ပုံပြင်ပြော AI မိတ်ဆွေ (Story Buddy)' : 'Live AI Voice Story Buddy'}
          </h3>
          <p>
            {my
              ? 'ပုံပြင်တစ်ပုဒ်ရွေးပြီး AI နှင့် အင်္ဂလိပ်လို စကားပြော၊ စာလုံးအသစ်လေ့ကျင့်ပါ (မြန်မာလိုပါ ရှင်းပြပေးပါမည်)။'
              : 'Pick a storybook and practice speaking & listening live with a friendly AI tutor.'}
          </p>
        </div>
        {!hasLiveVoice && <span className="studio-tier-vip">VIP</span>}
      </div>

      {my && (
        <div className="studio-story-buddy-mode" role="radiogroup" aria-label="AI အသံ ဘာသာစကား">
          <button
            type="button"
            role="radio"
            aria-checked={voiceMode === 'en'}
            className={voiceMode === 'en' ? 'is-active' : ''}
            disabled={busy}
            onClick={() => setVoiceMode('en')}
            data-testid="story-buddy-mode-en"
          >
            🇬🇧 English Only (Default)
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={voiceMode === 'both'}
            className={voiceMode === 'both' ? 'is-active' : ''}
            disabled={busy}
            onClick={() => setVoiceMode('both')}
            data-testid="story-buddy-mode-both"
          >
            🌐 + Optional Burmese Hints
          </button>
        </div>
      )}

      <div className="studio-story-buddy-controls">
        <label className="studio-story-buddy-select">
          <span>{my ? 'ပုံပြင်ရွေးပါ' : 'Choose a story'}</span>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            disabled={busy}
          >
            {gifts.map((g) => {
              const t = THEMES.find((x) => x.id === `story-${g.id}`);
              return (
                <option key={g.id} value={g.id}>
                  {t ? (my ? `${t.label.my} · ${t.label.en}` : t.label.en) : g.id}
                </option>
              );
            })}
          </select>
        </label>

        {!busy ? (
          <button
            type="button"
            className="studio-story-buddy-btn"
            onClick={handleStart}
            data-testid="studio-story-buddy-start"
          >
            <Mic size={16} aria-hidden="true" />
            {hasLiveVoice
              ? (my ? 'အင်္ဂလိပ်လို စပြောမယ် (3 min)' : 'Start English Story Chat (3 min)')
              : (my ? '🌟 Club VIP နှင့် ဖွင့်မယ်' : '🌟 Unlock with Club VIP')}
          </button>
        ) : (
          <button
            type="button"
            className="studio-story-buddy-btn is-stop"
            onClick={handleStop}
            data-testid="studio-story-buddy-stop"
          >
            <Square size={14} aria-hidden="true" />
            {my ? `ရပ်မယ် (${formatTimer(secondsLeft)})` : `Stop (${formatTimer(secondsLeft)})`}
          </button>
        )}
      </div>

      {busy && <div className="studio-story-buddy-status" aria-live="polite">{statusLabel}</div>}
      {quota && (
        <div className="studio-story-buddy-quota">
          {my
            ? `ယနေ့ အသုံးပြုပြီး: ${quota.used}/${quota.limit} ကြိမ် (တစ်ကြိမ်လျှင် အများဆုံး ၃ မိနစ်)`
            : `Today: ${quota.used}/${quota.limit} VIP voice sessions (3 min max each)`}
        </div>
      )}
      {subtitle && <div className="studio-story-buddy-subtitle" aria-live="polite">{subtitle}</div>}
      {error && <div className="studio-story-buddy-error" role="alert">{error}</div>}
      <div className="studio-story-buddy-trust">
        <span>🛡️ Kid-Safe · No Ads · Voice audio is never stored</span>
        {' · '}
        <a href="/privacy/" target="_blank" rel="noreferrer">Privacy &amp; Safety</a>
      </div>
    </div>
  );
}
