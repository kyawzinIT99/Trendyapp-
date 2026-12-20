// Browser WebSocket client for Gemini Live Translate API using short-lived ephemeral tokens.
// Streams 16kHz mono PCM16 mic input directly to Gemini and plays 24kHz mono PCM16 translated audio.
// Never uses or exposes a permanent Gemini API key in the browser.

const LIVE_WS_BASE =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';

function base64FromInt16(int16) {
  const bytes = new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function int16FromBase64(b64) {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
}

function downsampleTo16k(float32, inputRate) {
  if (inputRate === 16000) {
    const out = new Int16Array(float32.length);
    for (let i = 0; i < float32.length; i += 1) {
      const s = Math.max(-1, Math.min(1, float32[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }
  const ratio = inputRate / 16000;
  const outLength = Math.floor(float32.length / ratio);
  const out = new Int16Array(outLength);
  for (let i = 0; i < outLength; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(float32.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j += 1) {
      sum += float32[j];
      count += 1;
    }
    const clamped = Math.max(-1, Math.min(1, count ? sum / count : 0));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return out;
}

export function createLiveTranslateSession({
  token,
  model = 'models/gemini-4-live-translate',
  sourceLanguageCode = 'en',
  targetLanguageCode = 'es',
  echoTargetLanguage = false,
  maxSessionSeconds = 180,
  silenceTimeoutSeconds = 30,
  muted = false,
  onStatus = () => {},
  onTranscript = () => {},
  onTick = () => {},
  onError = () => {},
  onClose = () => {},
}) {
  let ws = null;
  let micStream = null;
  let inputCtx = null;
  let outputCtx = null;
  let processor = null;
  let sourceNode = null;
  let muteGain = null;
  let nextPlayTime = 0;
  let activeSources = [];
  let closed = false;
  let isMuted = muted;
  let lastActivityMs = Date.now();
  let remainingSeconds = maxSessionSeconds;
  let elapsedSeconds = 0;
  let timerId = null;

  function stopPlaybackQueue() {
    for (const src of activeSources) {
      try { src.stop(); } catch { /* ignore */ }
    }
    activeSources = [];
    if (outputCtx) nextPlayTime = outputCtx.currentTime;
  }

  function playPcm24(base64Data) {
    if (!outputCtx || closed) return;
    if (outputCtx.state === 'suspended') outputCtx.resume().catch(() => {});
    const int16 = int16FromBase64(base64Data);
    if (!int16.length) return;
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i += 1) float32[i] = int16[i] / 0x8000;
    const buffer = outputCtx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);
    const src = outputCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(outputCtx.destination);
    const startAt = Math.max(outputCtx.currentTime, nextPlayTime);
    src.start(startAt);
    nextPlayTime = startAt + buffer.duration;
    activeSources.push(src);
    src.onended = () => {
      activeSources = activeSources.filter((item) => item !== src);
    };
  }

  function sendJson(payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function cleanup(reason = 'ended') {
    if (closed) return;
    closed = true;
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    stopPlaybackQueue();
    if (processor) {
      processor.onaudioprocess = null;
      try { processor.disconnect(); } catch { /* ignore */ }
      processor = null;
    }
    if (sourceNode) {
      try { sourceNode.disconnect(); } catch { /* ignore */ }
      sourceNode = null;
    }
    if (muteGain) {
      try { muteGain.disconnect(); } catch { /* ignore */ }
      muteGain = null;
    }
    if (micStream) {
      for (const track of micStream.getTracks()) track.stop();
      micStream = null;
    }
    if (inputCtx) {
      inputCtx.close().catch(() => {});
      inputCtx = null;
    }
    if (outputCtx) {
      outputCtx.close().catch(() => {});
      outputCtx = null;
    }
    if (ws && ws.readyState <= WebSocket.OPEN) {
      try { ws.close(); } catch { /* ignore */ }
    }
    ws = null;
    onClose(reason, elapsedSeconds);
  }

  async function start() {
    if (closed) return;
    if (!token) throw new Error('Missing translation token.');
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone access is not supported in this browser.');
    }

    onStatus('connecting');

    // Unlock AudioContext before async getUserMedia so iOS Safari / Telegram WebView allow audio playback.
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    outputCtx = new AudioCtx({ sampleRate: 24000 });
    try {
      await outputCtx.resume();
      if (closed) return;
      const buf = outputCtx.createBuffer(1, 1, 24000);
      const src = outputCtx.createBufferSource();
      src.buffer = buf;
      src.connect(outputCtx.destination);
      src.start(0);
    } catch { /* ignore unlock failure */ }
    if (closed) return;
    nextPlayTime = outputCtx.currentTime;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    // Permission can resolve after Stop has already released the session.
    if (closed) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }
    micStream = stream;
    inputCtx = new AudioCtx();
    inputCtx.resume().catch(() => {});

    const url = `${LIVE_WS_BASE}?access_token=${encodeURIComponent(token)}`;
    ws = new WebSocket(url);

    ws.onopen = () => {
      const setup = {
        model,
        generationConfig: {
          responseModalities: ['AUDIO'],
          translationConfig: {
            targetLanguageCode,
            echoTargetLanguage,
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
      };
      sendJson({ setup });
    };

    ws.onmessage = async (event) => {
      if (closed) return;
      const raw = typeof event.data === 'string'
        ? event.data
        : event.data instanceof Blob
          ? await event.data.text()
          : '';
      if (closed || !raw) return;
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      if (msg.setupComplete && !processor) {
        lastActivityMs = Date.now();
        onStatus(isMuted ? 'paused' : 'listening');
        sourceNode = inputCtx.createMediaStreamSource(micStream);
        processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processor.onaudioprocess = (e) => {
          if (closed || isMuted || !ws || ws.readyState !== WebSocket.OPEN) return;
          const samples = e.inputBuffer.getChannelData(0);
          let peak = 0;
          for (let i = 0; i < samples.length; i += 16) {
            const abs = Math.abs(samples[i]);
            if (abs > peak) peak = abs;
          }
          if (peak > 0.02) lastActivityMs = Date.now();
          const pcm16 = downsampleTo16k(samples, inputCtx.sampleRate);
          sendJson({
            realtimeInput: {
              audio: {
                data: base64FromInt16(pcm16),
                mimeType: 'audio/pcm;rate=16000',
              },
            },
          });
        };
        sourceNode.connect(processor);
        if (typeof inputCtx.createGain === 'function') {
          muteGain = inputCtx.createGain();
          muteGain.gain.value = 0;
          processor.connect(muteGain);
          muteGain.connect(inputCtx.destination);
        } else {
          processor.connect(inputCtx.destination);
        }

        remainingSeconds = maxSessionSeconds;
        elapsedSeconds = 0;
        onTick({ remainingSeconds, elapsedSeconds });
        timerId = setInterval(() => {
          if (closed || isMuted) return;
          elapsedSeconds += 1;
          remainingSeconds = Math.max(0, remainingSeconds - 1);
          onTick({ remainingSeconds, elapsedSeconds });
          if (remainingSeconds <= 0) {
            cleanup('limit');
            return;
          }
          const idleSec = (Date.now() - lastActivityMs) / 1000;
          if (idleSec >= silenceTimeoutSeconds) {
            cleanup('silence');
          }
        }, 1000);
        return;
      }

      const content = msg.serverContent;
      if (content?.interrupted) stopPlaybackQueue();
      if (content?.modelTurn?.parts) {
        for (const part of content.modelTurn.parts) {
          if (part.inlineData?.data && String(part.inlineData.mimeType || '').startsWith('audio/pcm')) {
            lastActivityMs = Date.now();
            if (!isMuted) onStatus('speaking');
            playPcm24(part.inlineData.data);
          } else if (part.text) {
            lastActivityMs = Date.now();
            onTranscript({ role: 'target', text: part.text });
          }
        }
      }
      if (content?.inputTranscription?.text) {
        lastActivityMs = Date.now();
        onTranscript({ role: 'source', text: content.inputTranscription.text });
      }
      if (content?.outputTranscription?.text) {
        lastActivityMs = Date.now();
        onTranscript({ role: 'target', text: content.outputTranscription.text });
      }
      if (content?.turnComplete && !closed) {
        onStatus(isMuted ? 'paused' : 'listening');
      }
    };

    ws.onerror = () => {
      if (!closed) {
        onError('Translation stream interrupted. Please reconnect.');
        cleanup('error');
      }
    };

    ws.onclose = (event) => {
      if (!closed) {
        if (event && event.code !== 1000 && event.code !== 1005) {
          onError(event.reason ? `Stream closed (${event.code}): ${event.reason}` : `Stream closed (${event.code}).`);
        }
        cleanup('closed');
      }
    };
  }

  function setMuted(next) {
    isMuted = Boolean(next);
    if (!closed) {
      for (const track of micStream?.getTracks() || []) track.enabled = !isMuted;
      lastActivityMs = Date.now();
      onStatus(isMuted ? 'paused' : 'listening');
    }
  }

  return {
    start,
    setMuted,
    stop: () => cleanup('user'),
  };
}
