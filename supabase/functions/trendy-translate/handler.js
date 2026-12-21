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
const SILENCE_TIMEOUT_SECONDS = 30;
const GLOBAL_BUCKET = '__GLOBAL__';
const DEFAULT_GLOBAL_DAILY_SECONDS = 1800; // 30 min/day kill-switch (~$1-$2/day max)
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_FAILED_GUESSES_PER_IP_PER_DAY = 100;
const SESSION_MAX_AGE_MS = 15 * 60 * 1000;
// A tampered client could under-report usage. The server therefore never bills less than this
// share of the wall-clock time between token issue and usage report (honest idle time is cheap).
const MIN_BILLED_WALL_RATIO = 0.4;

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function normalizeTranslateCode(raw = '') {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
}

function secureRandomFn() {
  const buf = new Uint32Array(1);
  return () => {
    globalThis.crypto.getRandomValues(buf);
    return buf[0] / 0x100000000;
  };
}

export function generateTranslateCode(randomFn = secureRandomFn()) {
  const part = () => Array.from({ length: 4 }, () => CODE_ALPHABET[Math.floor(randomFn() * CODE_ALPHABET.length)]).join('');
  return `TRANS-${part()}-${part()}`;
}

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomNonce() {
  const bytes = new Uint8Array(9);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function clientIp(request) {
  const raw = request.headers.get('cf-connecting-ip')
    || (request.headers.get('x-forwarded-for') || '').split(',')[0]
    || request.headers.get('x-real-ip')
    || '';
  return raw.trim().slice(0, 64);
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
  onSessionReport,
  nowFn = () => new Date(),
}) {
  const originSet = new Set(allowedOrigins);
  const signingSecret = adminSecret || geminiApiKey || '';

  async function signSession(code, reserved, issuedMs, nonce) {
    return hmacHex(signingSecret, `${code}|${reserved}|${issuedMs}|${nonce}`);
  }

  async function parseSession(sessionId, code) {
    if (!signingSecret || typeof sessionId !== 'string') return null;
    const [reservedRaw, issuedRaw, nonce, sig] = sessionId.split('.');
    const reserved = Number(reservedRaw);
    const issuedMs = Number(issuedRaw);
    if (!Number.isFinite(reserved) || !Number.isFinite(issuedMs) || !nonce || !sig) return null;
    const expected = await signSession(code, reserved, issuedMs, nonce);
    if (!constantTimeEqual(sig, expected)) return null;
    if (nowFn().getTime() - issuedMs > SESSION_MAX_AGE_MS) return null;
    return { reserved, issuedMs, nonce };
  }

  async function assertNotBruteForcing(ip) {
    if (!ip) return;
    const failed = await store.getDailyUsage(`fail:${ip}`, todayIso(nowFn()));
    if (failed >= MAX_FAILED_GUESSES_PER_IP_PER_DAY) {
      throw new RequestError(429, 'Too many invalid codes from this network. Please try again tomorrow.');
    }
  }

  async function noteFailedGuess(ip) {
    if (!ip) return;
    try { await store.bumpDailyUsage(`fail:${ip}`, todayIso(nowFn()), 1); } catch { /* best effort */ }
  }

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

  async function requireActiveCredit(rawCode, ip = '') {
    const code = normalizeTranslateCode(rawCode);
    if (!code || code.startsWith('CLUB-')) {
      throw new RequestError(403, 'Live Translate requires a dedicated TRANS- refill code (not included in free or CLUB- VIP).');
    }
    await assertNotBruteForcing(ip);
    if (!/^TRANS-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
      await noteFailedGuess(ip);
      throw new RequestError(400, 'Invalid TRANS- credit code format.');
    }
    const credit = await store.getCredit(code);
    if (!credit) {
      await noteFailedGuess(ip);
      throw new RequestError(404, 'TRANS- credit code not found.');
    }
    if (credit.status !== 'active') throw new RequestError(403, 'This TRANS- credit code is paused or revoked.');
    if (credit.expires_at && new Date(credit.expires_at).getTime() <= nowFn().getTime()) {
      throw new RequestError(403, 'This TRANS- credit code has expired.');
    }
    return credit;
  }

  async function handleUsage(body, origin, ip) {
    const credit = await requireActiveCredit(body.code, ip);
    const remainingSeconds = remainingOf(credit);
    return json(200, {
      ok: true,
      code: credit.code,
      totalSeconds: credit.total_seconds,
      usedSeconds: credit.used_seconds,
      remainingSeconds,
      expiresAt: credit.expires_at || null,
    }, origin);
  }

  async function handleToken(body, origin, ip) {
    const credit = await requireActiveCredit(body.code, ip);
    const remainingSeconds = remainingOf(credit);
    if (remainingSeconds <= 0) {
      throw new RequestError(402, 'No minutes remaining. Please refill your TRANS- balance.');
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

    // Charge the whole session UP FRONT so a modified client cannot skip reporting usage.
    // The unused part is refunded exactly once when the session is committed.
    const reserved = Math.max(1, Math.round(sessionLimit));
    let sessionId = null;
    let remainingAfter = remainingSeconds;
    if (signingSecret) {
      const issuedMs = nowFn().getTime();
      const nonce = randomNonce();
      const sig = await signSession(credit.code, reserved, issuedMs, nonce);
      sessionId = `${reserved}.${issuedMs}.${nonce}.${sig}`;
      const charged = await store.addUsedSeconds(credit.code, reserved);
      await store.bumpDailyUsage(GLOBAL_BUCKET, today, reserved);
      await store.bumpDailyUsage(credit.code, today, reserved);
      remainingAfter = remainingOf(charged);
    }

    return json(200, {
      ok: true,
      token,
      sessionId,
      model: TRANSLATE_MODEL,
      sourceLanguageCode,
      targetLanguageCode,
      maxSessionSeconds: sessionLimit,
      silenceTimeoutSeconds: SILENCE_TIMEOUT_SECONDS,
      remainingSeconds: remainingAfter,
    }, origin);
  }

  async function handleCommitUsage(body, origin, ip) {
    const credit = await requireActiveCredit(body.code, ip);
    const snapshot = (c) => ({
      ok: true,
      code: c.code,
      totalSeconds: c.total_seconds,
      usedSeconds: c.used_seconds,
      remainingSeconds: remainingOf(c),
      expiresAt: c.expires_at || null,
    });

    // Usage was already charged when the token was issued. Here we only refund the unused part,
    // once per signed session, and never below a share of the real elapsed wall-clock time.
    const session = await parseSession(body.sessionId, credit.code);
    if (!session) return json(200, snapshot(credit), origin);

    const issueDay = todayIso(new Date(session.issuedMs));
    const clientElapsed = Math.max(0, Math.round(Number(body.elapsedSeconds) || 0));
    const wallSeconds = Math.max(0, (nowFn().getTime() - session.issuedMs) / 1000);
    const billed = Math.min(
      session.reserved,
      Math.max(clientElapsed, Math.ceil(wallSeconds * MIN_BILLED_WALL_RATIO)),
    );
    const refund = Math.max(0, session.reserved - billed);

    let updated = credit;
    if (typeof store.claimRefund === 'function') {
      const claim = await store.claimRefund(credit.code, session.nonce, issueDay, refund);
      if (!claim?.applied) {
        return json(200, snapshot(claim?.credit || credit), origin);
      }
      updated = claim.credit || credit;
    } else {
      const markerBucket = `sess:${session.nonce}`;
      if (await store.getDailyUsage(markerBucket, issueDay) > 0) {
        return json(200, snapshot(credit), origin);
      }
      await store.bumpDailyUsage(markerBucket, issueDay, 1);
      updated = refund > 0 ? await store.addUsedSeconds(credit.code, -refund) : credit;
      if (refund > 0) {
        await store.bumpDailyUsage(GLOBAL_BUCKET, issueDay, -refund);
        await store.bumpDailyUsage(credit.code, issueDay, -refund);
      }
    }

    if (typeof onSessionReport === 'function') {
      const remainingAfter = remainingOf(updated);
      const globalDailyUsedSeconds = await store.getDailyUsage(GLOBAL_BUCKET, issueDay).catch(() => 0);
      const ratio = globalDailyLimitSeconds > 0 ? globalDailyUsedSeconds / globalDailyLimitSeconds : 0;

      let alertReason = '';
      if (ratio >= 1) alertReason = 'global_100';
      else if (ratio >= 0.8) alertReason = 'global_80';
      else if (remainingAfter <= 0) alertReason = 'credit_empty';

      if (alertReason) {
        const alertBucket = alertReason === 'credit_empty'
          ? `alert:empty:${updated.code}`
          : `alert:${alertReason}`;
        const alreadySent = await store.getDailyUsage(alertBucket, issueDay).catch(() => 0);
        if (alreadySent <= 0) {
          await store.bumpDailyUsage(alertBucket, issueDay, 1).catch(() => {});
          try {
            await onSessionReport({
              event: 'session_alert',
              alertReason,
              code: updated.code,
              label: updated.label || 'Customer',
              billedSeconds: billed,
              reservedSeconds: session.reserved,
              refundedSeconds: refund,
              clientElapsedSeconds: clientElapsed,
              wallSeconds: Math.round(wallSeconds),
              remainingSeconds: remainingAfter,
              totalSeconds: updated.total_seconds,
              globalDailyUsedSeconds,
              globalDailyLimitSeconds,
            });
          } catch { /* never block usage refund on alert errors */ }
        }
      }
    }

    return json(200, snapshot(updated), origin);
  }

  async function handleAdminIssue(request, body, origin) {
    requireAdmin(request, body);
    const rawMinutes = Number(body.minutes);
    if (!Number.isFinite(rawMinutes) || rawMinutes < 1 || rawMinutes > 10000) {
      throw new RequestError(400, 'minutes must be between 1 and 10000.');
    }
    const minutes = Math.round(rawMinutes);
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
    const rawMinutes = Number(body.minutes);
    if (!Number.isFinite(rawMinutes) || rawMinutes < 1 || rawMinutes > 10000) {
      throw new RequestError(400, 'minutes must be between 1 and 10000.');
    }
    const minutes = Math.round(rawMinutes);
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

    const ip = clientIp(request);
    let body = {};
    try {
      const parsed = await request.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return json(400, { error: 'JSON body must be an object.' }, origin);
      }
      body = parsed;
    } catch {
      return json(400, { error: 'Invalid JSON body.' }, origin);
    }

    try {
      const action = String(body.action || '');
      if (action === 'translate_usage') return await handleUsage(body, origin, ip);
      if (action === 'translate_token') return await handleToken(body, origin, ip);
      if (action === 'translate_commit_usage') return await handleCommitUsage(body, origin, ip);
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
