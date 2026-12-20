// Isolated handler for Trendy Live Translate AI (supabase/functions/trendy-translate).
// Enforces dedicated TRANS- minute-credit wallet (strictly rejects free/CLUB- codes),
// refill support, global daily budget kill-switch, and ephemeral token minting.

const DEFAULT_ORIGINS = [
  'https://trendyshop.app',
  'https://www.trendyshop.app',
  'capacitor://localhost',
  'https://localhost',
  'http://127.0.0.1:5174',
  'http://localhost:5174',
];
const TRANSLATE_MODEL = 'models/gemini-4-live-translate';
const MAX_SESSION_SECONDS = 180;
const VIP_FREE_TRIAL_SECONDS = 120; // One-time 2 free minutes per active CLUB- VIP code
const SILENCE_TIMEOUT_SECONDS = 30;
const GLOBAL_BUCKET = '__GLOBAL__';
const DEFAULT_GLOBAL_DAILY_SECONDS = 1800; // 30 min/day kill-switch (~$1-$2/day max)
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function normalizeTranslateCode(raw = '') {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function generateTranslateCode(randomFn = Math.random) {
  const part = () => Array.from({ length: 4 }, () => CODE_ALPHABET[Math.floor(randomFn() * CODE_ALPHABET.length)]).join('');
  return `TRANS-${part()}-${part()}`;
}

function constantTimeEqual(a, b) {
  const s1 = String(a || '');
  const s2 = String(b || '');
  if (!s1 || s1.length !== s2.length) return false;
  let diff = 0;
  for (let i = 0; i < s1.length; i += 1) diff |= s1.charCodeAt(i) ^ s2.charCodeAt(i);
  return diff === 0;
}

function todayIso(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

function remainingOf(credit) {
  return Math.max(0, Number(credit.total_seconds || 0) - Number(credit.used_seconds || 0));
}

export function createTranslateHandler({
  store,
  allowedOrigins = DEFAULT_ORIGINS,
  adminSecret = '',
  geminiApiKey = '',
  globalDailyLimitSeconds = DEFAULT_GLOBAL_DAILY_SECONDS,
  mintEphemeralToken,
  nowFn = () => new Date(),
}) {
  const originSet = new Set(allowedOrigins);

  function headers(origin) {
    const h = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    };
    if (origin && originSet.has(origin)) {
      h['Access-Control-Allow-Origin'] = origin;
      h['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
      h['Access-Control-Allow-Headers'] = 'Content-Type, X-Admin-Secret';
    }
    return h;
  }

  function json(status, body, origin) {
    return new Response(JSON.stringify(body), { status, headers: headers(origin) });
  }

  function requireAdmin(request, body) {
    const provided = request.headers.get('x-admin-secret') || body.adminSecret || '';
    if (!adminSecret || !constantTimeEqual(provided, adminSecret)) {
      throw new RequestError(401, 'Unauthorized admin request.');
    }
  }

  async function requireActiveCredit(rawCode) {
    const code = normalizeTranslateCode(rawCode);
    if (!code) {
      throw new RequestError(400, 'Enter your CLUB- VIP code (2 free min) or a TRANS- refill code.');
    }

    // Active CLUB- VIP members receive a one-time 2-minute free trial row in studio_translate_credits.
    if (code.startsWith('CLUB-')) {
      if (!/^CLUB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
        throw new RequestError(400, 'Invalid CLUB- code format.');
      }
      if (typeof store.getSubscription !== 'function') {
        throw new RequestError(403, 'Live Translate requires a dedicated TRANS- refill code.');
      }
      const sub = await store.getSubscription(code);
      if (!sub || sub.status !== 'active') {
        throw new RequestError(403, 'Active Club VIP code required for your 2 free trial minutes.');
      }
      const renewsMs = sub.renews_at ? new Date(sub.renews_at).getTime() : NaN;
      if (!Number.isFinite(renewsMs) || renewsMs <= nowFn().getTime()) {
        throw new RequestError(403, 'Your Club VIP code has expired. Renew or use a TRANS- refill code.');
      }
      let credit = await store.getCredit(code);
      if (!credit) {
        const nowIso = nowFn().toISOString();
        credit = await store.createCredit({
          code,
          label: 'VIP 2-min free trial',
          total_seconds: VIP_FREE_TRIAL_SECONDS,
          used_seconds: 0,
          status: 'active',
          expires_at: sub.renews_at || null,
          created_at: nowIso,
          updated_at: nowIso,
        });
      }
      if (credit.status !== 'active') {
        throw new RequestError(403, 'This code is paused or revoked for Live Translate.');
      }
      return credit;
    }

    if (!/^TRANS-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
      throw new RequestError(400, 'Invalid code format. Use CLUB-XXXX-XXXX or TRANS-XXXX-XXXX.');
    }
    const credit = await store.getCredit(code);
    if (!credit) throw new RequestError(404, 'TRANS- credit code not found.');
    if (credit.status !== 'active') throw new RequestError(403, 'This TRANS- credit code is paused or revoked.');
    if (credit.expires_at && new Date(credit.expires_at).getTime() <= nowFn().getTime()) {
      throw new RequestError(403, 'This TRANS- credit code has expired.');
    }
    return credit;
  }

  async function handleUsage(body, origin) {
    const credit = await requireActiveCredit(body.code);
    const remainingSeconds = remainingOf(credit);
    return json(200, {
      ok: true,
      code: credit.code,
      isTrial: credit.code.startsWith('CLUB-'),
      totalSeconds: credit.total_seconds,
      usedSeconds: credit.used_seconds,
      remainingSeconds,
      expiresAt: credit.expires_at || null,
    }, origin);
  }

  async function handleToken(body, origin) {
    const credit = await requireActiveCredit(body.code);
    const remainingSeconds = remainingOf(credit);
    if (remainingSeconds <= 0) {
      const msg = credit.code.startsWith('CLUB-')
        ? 'Your 2 free trial minutes are used up! Want more? Get a TRANS- refill pack to keep translating.'
        : 'No minutes remaining. Want more? Refill your TRANS- balance to keep translating.';
      throw new RequestError(402, msg);
    }

    const today = todayIso(nowFn());
    const globalUsed = await store.getDailyUsage(GLOBAL_BUCKET, today);
    if (globalUsed >= globalDailyLimitSeconds) {
      throw new RequestError(429, 'Daily global translation capacity reached. Please try again tomorrow.');
    }

    const sourceLanguageCode = String(body.sourceLanguageCode || 'en').slice(0, 12);
    const targetLanguageCode = String(body.targetLanguageCode || 'es').slice(0, 12);
    const sessionLimit = Math.min(MAX_SESSION_SECONDS, remainingSeconds, Math.max(1, globalDailyLimitSeconds - globalUsed));

    if (typeof mintEphemeralToken !== 'function' && !geminiApiKey) {
      throw new RequestError(503, 'GEMINI_API_VOICE secret is not configured.');
    }

    const token = typeof mintEphemeralToken === 'function'
      ? await mintEphemeralToken({ sourceLanguageCode, targetLanguageCode, model: TRANSLATE_MODEL })
      : await defaultMintToken({ apiKey: geminiApiKey, sourceLanguageCode, targetLanguageCode });

    return json(200, {
      ok: true,
      token,
      model: TRANSLATE_MODEL,
      sourceLanguageCode,
      targetLanguageCode,
      maxSessionSeconds: sessionLimit,
      silenceTimeoutSeconds: SILENCE_TIMEOUT_SECONDS,
      remainingSeconds,
    }, origin);
  }

  async function handleCommitUsage(body, origin) {
    const credit = await requireActiveCredit(body.code);
    const delta = Math.max(0, Math.min(MAX_SESSION_SECONDS, Math.round(Number(body.elapsedSeconds) || 0)));
    if (delta <= 0) {
      return json(200, {
        ok: true,
        code: credit.code,
        totalSeconds: credit.total_seconds,
        usedSeconds: credit.used_seconds,
        remainingSeconds: remainingOf(credit),
      }, origin);
    }

    const updated = await store.addUsedSeconds(credit.code, delta);
    const today = todayIso(nowFn());
    await store.bumpDailyUsage(GLOBAL_BUCKET, today, delta);
    await store.bumpDailyUsage(credit.code, today, delta);

    return json(200, {
      ok: true,
      code: updated.code,
      totalSeconds: updated.total_seconds,
      usedSeconds: updated.used_seconds,
      remainingSeconds: remainingOf(updated),
      expiresAt: updated.expires_at || null,
    }, origin);
  }

  async function handleAdminIssue(request, body, origin) {
    requireAdmin(request, body);
    const minutes = Math.max(1, Math.min(10000, Math.round(Number(body.minutes) || 60)));
    const code = normalizeTranslateCode(body.code) || generateTranslateCode();
    const label = String(body.label || '').slice(0, 80);
    const daysValid = Math.max(1, Math.min(365, Math.round(Number(body.daysValid) || 90)));
    const expiresAt = new Date(nowFn().getTime() + daysValid * 86400000).toISOString();

    const created = await store.createCredit({
      code,
      label,
      total_seconds: minutes * 60,
      used_seconds: 0,
      status: 'active',
      expires_at: expiresAt,
    });
    return json(201, {
      ok: true,
      code: created.code,
      minutes,
      totalSeconds: created.total_seconds,
      remainingSeconds: remainingOf(created),
      expiresAt: created.expires_at,
    }, origin);
  }

  async function handleAdminRefill(request, body, origin) {
    requireAdmin(request, body);
    const code = normalizeTranslateCode(body.code);
    const minutes = Math.max(1, Math.min(10000, Math.round(Number(body.minutes) || 60)));
    const updated = await store.refillCredit(code, minutes * 60);
    if (!updated) throw new RequestError(404, 'TRANS- credit code not found.');
    return json(200, {
      ok: true,
      code: updated.code,
      addedMinutes: minutes,
      totalSeconds: updated.total_seconds,
      usedSeconds: updated.used_seconds,
      remainingSeconds: remainingOf(updated),
    }, origin);
  }

  return async function handleRequest(request) {
    const origin = request.headers.get('origin') || '';
    if (origin && !originSet.has(origin)) {
      return json(403, { error: 'Origin not allowed.' }, origin);
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: headers(origin) });
    }
    if (request.method !== 'POST') {
      return json(405, { error: 'Method not allowed.' }, origin);
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      return json(400, { error: 'Invalid JSON body.' }, origin);
    }

    try {
      const action = String(body.action || '');
      if (action === 'translate_usage') return await handleUsage(body, origin);
      if (action === 'translate_token') return await handleToken(body, origin);
      if (action === 'translate_commit_usage') return await handleCommitUsage(body, origin);
      if (action === 'admin_issue_translate_credit') return await handleAdminIssue(request, body, origin);
      if (action === 'admin_refill_translate_credit') return await handleAdminRefill(request, body, origin);
      return json(400, { error: 'Unknown translate action.' }, origin);
    } catch (err) {
      const status = err instanceof RequestError ? err.status : 500;
      return json(status, { error: err?.message || 'Internal error.' }, origin);
    }
  };
}

async function defaultMintToken({ apiKey, targetLanguageCode }) {
  const expireTime = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(Date.now() + 60 * 1000).toISOString();
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      uses: 1,
      expireTime,
      newSessionExpireTime,
      bidiGenerateContentSetup: {
        model: TRANSLATE_MODEL,
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        generationConfig: {
          responseModalities: ['AUDIO'],
          translationConfig: {
            targetLanguageCode,
            echoTargetLanguage: false,
          },
        },
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new RequestError(502, `Gemini ephemeral token error (${res.status}): ${text.slice(0, 180)}`);
  }
  const data = await res.json();
  if (!data?.name) throw new RequestError(502, 'Gemini did not return an ephemeral token.');
  return data.name;
}
