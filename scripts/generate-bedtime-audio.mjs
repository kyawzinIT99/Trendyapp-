#!/usr/bin/env node
/**
 * One-time generator for warm, mother-like bedtime narration MP3s.
 * Reads GEMINI_API_VOICE from .env (never logs or commits the key).
 * Compresses PCM 24kHz -> compact mono MP3 (48k, ~25-40KB/scene) via ffmpeg.
 * Writes public/bedtime-audio/manifest.json for instant zero-cost replay.
 *
 * Usage:
 *   node scripts/generate-bedtime-audio.mjs stars sea cake
 *   node scripts/generate-bedtime-audio.mjs stars --limit=1   (test 1 scene)
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { storyThemes } from '../src/coloring/stories.js';
const storyBooks = storyThemes(new Proxy({}, { get: (_, artId) => ({ id: artId, artId, en: String(artId), my: String(artId) }) }));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'bedtime-audio');
const MANIFEST_PATH = path.join(OUT_DIR, 'manifest.json');

const VOICE_NAME = process.env.BEDTIME_VOICE || 'Sulafat'; // Warm, gentle storytelling voice
const TTS_MODEL = process.env.BEDTIME_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
const MAX_CLEAN_SECONDS = 14;

function readEnvKey(name) {
  if (process.env[name]) return process.env[name].trim();
  const envFile = path.join(ROOT, '.env');
  if (!fs.existsSync(envFile)) return '';
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(new RegExp(`^${name}\\s*=\\s*(.+)$`));
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  return '';
}

function loadManifest() {
  try {
    if (fs.existsSync(MANIFEST_PATH)) {
      return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    }
  } catch { /* rebuild fresh */ }
  return { voice: VOICE_NAME, model: TTS_MODEL, stories: {} };
}

function saveManifest(manifest) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');
}

function pcmToMp3(pcmBuffer, outPath) {
  const tmpPcm = `${outPath}.pcm`;
  fs.writeFileSync(tmpPcm, pcmBuffer);
  try {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-f', 's16le',
        '-ar', '24000',
        '-ac', '1',
        '-i', tmpPcm,
        // Gentle warm bedtime EQ + light loudness normalization + compact 48kbps mono MP3
        '-af', 'highpass=f=70,lowpass=f=7800,loudnorm=I=-18:TP=-2:LRA=9',
        '-ar', '24000',
        '-ac', '1',
        '-b:a', '48k',
        '-loglevel', 'error',
        outPath,
      ],
      { stdio: 'pipe' },
    );
  } finally {
    try { fs.unlinkSync(tmpPcm); } catch { /* ignore */ }
  }
}

function audioDurationSeconds(filePath) {
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
      { encoding: 'utf8' },
    ).trim();
    const num = Number(out);
    return Number.isFinite(num) ? num : 0;
  } catch {
    return 0;
  }
}

async function synthesizeScene(apiKey, text) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODEL}:generateContent`;
  const body = {
    contents: [
      {
        // Send ONLY the story sentence so TTS never reads style directions out loud.
        parts: [{ text }],
      },
    ],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: VOICE_NAME,
          },
        },
      },
    },
  };

  let res;
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(body),
      });
      break;
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  if (!res) throw lastErr || new Error('TTS fetch failed');

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`TTS HTTP ${res.status}: ${errText.slice(0, 260)}`);
  }

  const json = await res.json();
  const part = json?.candidates?.[0]?.content?.parts?.find((p) => p?.inlineData?.data);
  if (!part) {
    throw new Error('TTS response did not contain audio inlineData');
  }
  return Buffer.from(part.inlineData.data, 'base64');
}

async function main() {
  const apiKey = readEnvKey('GEMINI_API_VOICE') || readEnvKey('GEMINI_API_KEY');
  if (!apiKey) {
    console.error('Missing GEMINI_API_VOICE in environment or .env');
    process.exit(1);
  }

  const args = process.argv.slice(2);
  const limitArg = args.find((a) => a.startsWith('--limit='));
  const sceneLimit = limitArg ? Math.max(1, Number(limitArg.split('=')[1])) : 10;
  const force = args.includes('--force');
  const onlyLong = args.includes('--only-long');
  const minDurArg = args.find((a) => a.startsWith('--min-dur='));
  const minDur = minDurArg ? Number(minDurArg.split('=')[1]) : MAX_CLEAN_SECONDS;
  const requestedIds = args.filter((a) => !a.startsWith('--'));
  const allShortIds = storyBooks.map((b) => b.id.replace(/^story-/, ''));
  const targetIds = requestedIds.length ? requestedIds : (onlyLong ? allShortIds : ['stars']);

  const manifest = loadManifest();
  manifest.voice = VOICE_NAME;
  manifest.model = TTS_MODEL;

  let generated = 0;
  let skipped = 0;

  for (const rawId of targetIds) {
    const book = storyBooks.find((b) => b.id === `story-${rawId}` || b.id === rawId);
    if (!book) {
      console.warn(`Story not found: ${rawId}`);
      continue;
    }
    const shortId = book.id.replace(/^story-/, '');
    const storyDir = path.join(OUT_DIR, shortId);
    fs.mkdirSync(storyDir, { recursive: true });

    const count = Math.min(sceneLimit, book.pages.length);
    const existingSet = new Set(manifest.stories[shortId] || []);

    for (let i = 0; i < count; i += 1) {
      const page = book.pages[i];
      const text = page?.story?.en?.trim();
      if (!text) continue;
      const fileName = `${String(i + 1).padStart(2, '0')}.mp3`;
      const outPath = path.join(storyDir, fileName);

      const existsGood = fs.existsSync(outPath) && fs.statSync(outPath).size > 2000;
      if (onlyLong && existsGood && audioDurationSeconds(outPath) <= minDur) {
        existingSet.add(i);
        skipped += 1;
        continue;
      }
      if (!onlyLong && !force && existsGood) {
        existingSet.add(i);
        skipped += 1;
        continue;
      }

      process.stdout.write(`Generating ${shortId} scene ${i + 1}/${book.pages.length}... `);
      const pcm = await synthesizeScene(apiKey, text);
      pcmToMp3(pcm, outPath);
      const dur = audioDurationSeconds(outPath);
      if (dur > MAX_CLEAN_SECONDS) {
        process.stdout.write(`WARN (${dur.toFixed(1)}s, retrying once)... `);
        const retryPcm = await synthesizeScene(apiKey, text);
        pcmToMp3(retryPcm, outPath);
      }
      const finalDur = audioDurationSeconds(outPath);
      const kb = Math.round(fs.statSync(outPath).size / 1024);
      console.log(`OK (${kb} KB, ${finalDur.toFixed(1)}s)`);
      existingSet.add(i);
      generated += 1;

      // Polite pause to avoid hitting per-minute TTS rate limits
      await new Promise((r) => setTimeout(r, 900));
    }

    manifest.stories[shortId] = Array.from(existingSet).sort((a, b) => a - b);
    saveManifest(manifest);
  }

  console.log(`Done! generated=${generated}, skipped=${skipped}, manifest=${MANIFEST_PATH}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
