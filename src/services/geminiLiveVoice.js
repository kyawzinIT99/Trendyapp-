// Browser WebSocket client for Gemini Live API using short-lived ephemeral tokens.
// Audio format: 16kHz mono PCM16 input, 24kHz mono PCM16 output.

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
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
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
    const sample = count ? sum / count : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return out;
}

export function createGeminiLiveSession({
  token,
  model = 'models/gemini-2.5-flash-native-audio-latest',
  systemInstruction = '',
  greetingPrompt = 'Greet the user warmly in one short friendly sentence and ask how you can help.',
  tools = [],
  maxSessionSeconds = 180,
  silenceTimeoutSeconds = 25,
  onStatus = () => {},
  onTranscript = () => {},
  onToolCall = () => ({ ok: true }),
  onTick = () => {},
  onError = () => {},
  onClose = () => {},
}) {
  let ws = null;
  let micStream = null;
  let audioCtx = null;
  let processor = null;
  let sourceNode = null;
  let muteGain = null;
  let nextPlayTime = 0;
  let lastPlaybackEndMs = 0;
  let lastSpeechMs = 0;
  let sentSilenceTail = true;
  let activeSources = [];
  let closed = false;
  let lastActivityMs = Date.now();
  let remainingSeconds = maxSessionSeconds;
  let timerId = null;
  let lastTranscript = { ai: '', user: '' };

  function emitTranscript(role, text) {
    const chunk = String(text || '');
    if (!chunk.trim() || lastTranscript[role] === chunk) return;
    lastTranscript[role] = chunk;
    onTranscript({ role, text: chunk });
  }

  function stopPlaybackQueue() {
    for (const src of activeSources) {
      try { src.stop(); } catch { /* ignore */ }
    }
    activeSources = [];
    if (audioCtx) nextPlayTime = audioCtx.currentTime;
  }

  function playPcm24(base64Data) {
    if (!audioCtx || closed) return;
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    const int16 = int16FromBase64(base64Data);
    if (!int16.length) return;
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i += 1) {
      float32[i] = int16[i] / 0x8000;
    }
    const buffer = audioCtx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(audioCtx.destination);
    // Small 80ms jitter cushion on the first chunk of a turn keeps playback smooth on mobile WebViews.
    if (!Number.isFinite(nextPlayTime) || nextPlayTime < audioCtx.currentTime) {
      nextPlayTime = audioCtx.currentTime + 0.08;
    }
    const startAt = Math.max(audioCtx.currentTime + (activeSources.length === 0 ? 0.04 : 0), nextPlayTime);
    src.start(startAt);
    nextPlayTime = startAt + buffer.duration;
    lastPlaybackEndMs = Math.max(lastPlaybackEndMs, Date.now() + Math.ceil((nextPlayTime - audioCtx.currentTime) * 1000));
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
    lastPlaybackEndMs = 0;
    lastSpeechMs = 0;
    sentSilenceTail = true;
    lastTranscript = { ai: '', user: '' };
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
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    if (ws && ws.readyState <= WebSocket.OPEN) {
      try { ws.close(); } catch { /* ignore */ }
    }
    ws = null;
    onClose(reason);
  }

  async function start() {
    if (!token) throw new Error('Missing live voice token.');
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone access is not supported in this browser.');
    }

    onStatus('connecting');
    // Use ONE AudioContext at the device's native sample rate with latencyHint: 'playback'.
    // Default 'interactive' uses AAudio MMAP on Android WebView, which stalls on Samsung Android 17
    // (PAL GetMmapPosition: 0) and freezes onaudioprocess callbacks; 'playback' uses the buffered AudioTrack path.
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    try {
      audioCtx = new AudioCtx({ latencyHint: 'playback' });
    } catch {
      audioCtx = new AudioCtx();
    }
    try {
      await audioCtx.resume();
      const unlockBuf = audioCtx.createBuffer(1, 1, audioCtx.sampleRate || 24000);
      const unlockSrc = audioCtx.createBufferSource();
      unlockSrc.buffer = unlockBuf;
      unlockSrc.connect(audioCtx.destination);
      unlockSrc.start(0);
    } catch { /* ignore unlock failures */ }
    nextPlayTime = audioCtx.currentTime;

    micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    audioCtx.resume().catch(() => {});

    const url = `${LIVE_WS_BASE}?access_token=${encodeURIComponent(token)}`;
    ws = new WebSocket(url);

    ws.onopen = () => {
      const setup = {
        model,
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Aoede' },
            },
          },
        },
        outputAudioTranscription: {},
        inputAudioTranscription: {},
      };
      if (systemInstruction) {
        setup.systemInstruction = { parts: [{ text: systemInstruction }] };
      }
      if (tools.length) {
        setup.tools = tools;
      }
      sendJson({ setup });
    };

    ws.onmessage = async (event) => {
      if (closed) return;
      let raw = '';
      if (typeof event.data === 'string') {
        raw = event.data;
      } else if (event.data instanceof Blob) {
        raw = await event.data.text();
      } else {
        return;
      }
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      if (msg.setupComplete) {
        lastActivityMs = Date.now();
        onStatus('listening');
        sourceNode = audioCtx.createMediaStreamSource(micStream);
        // 2048 samples (~42ms at 48kHz) reduces latency and keeps playback smoother on mobile WebViews.
        processor = audioCtx.createScriptProcessor(2048, 1, 1);
        processor.onaudioprocess = (e) => {
          if (closed || !ws || ws.readyState !== WebSocket.OPEN) return;
          // Half-duplex echo guard: block mic uplink while AI speaker output is playing (plus 260ms tail)
          // so Gemini never hears itself or interrupts/repeats on phone speakers.
          if (activeSources.length > 0 || Date.now() < lastPlaybackEndMs + 320) {
            lastSpeechMs = 0;
            sentSilenceTail = true;
            return;
          }

          const samples = e.inputBuffer.getChannelData(0);
          let peak = 0;
          for (let i = 0; i < samples.length; i += 8) {
            const abs = Math.abs(samples[i]);
            if (abs > peak) peak = abs;
          }
          const nowMs = Date.now();
          if (peak >= 0.008) {
            lastSpeechMs = nowMs;
            lastActivityMs = nowMs;
            sentSilenceTail = false;
          }

          // Gentle noise gate (0.008) with 550ms hangover hears soft mobile voices while filtering dead room hiss.
          if (nowMs - lastSpeechMs <= 550) {
            const pcm16 = downsampleTo16k(samples, audioCtx.sampleRate);
            sendJson({
              realtimeInput: {
                audio: {
                  data: base64FromInt16(pcm16),
                  mimeType: 'audio/pcm;rate=16000',
                },
              },
            });
          } else if (!sentSilenceTail) {
            // Send one short zeroed frame so Gemini VAD cleanly finishes the user's turn.
            sentSilenceTail = true;
            const zeros = new Int16Array(640);
            sendJson({
              realtimeInput: {
                audio: {
                  data: base64FromInt16(zeros),
                  mimeType: 'audio/pcm;rate=16000',
                },
              },
            });
          }
        };
        sourceNode.connect(processor);
        if (typeof audioCtx.createGain === 'function') {
          muteGain = audioCtx.createGain();
          muteGain.gain.value = 0;
          processor.connect(muteGain);
          muteGain.connect(audioCtx.destination);
        } else {
          processor.connect(audioCtx.destination);
        }

        // Gentle opening prompt tailored to the active studio feature.
        sendJson({
          clientContent: {
            turns: [{ role: 'user', parts: [{ text: greetingPrompt }] }],
            turnComplete: true,
          },
        });

        remainingSeconds = maxSessionSeconds;
        onTick(remainingSeconds);
        timerId = setInterval(() => {
          if (closed) return;
          remainingSeconds -= 1;
          onTick(Math.max(0, remainingSeconds));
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
      if (content?.interrupted) {
        stopPlaybackQueue();
      }
      if (content?.modelTurn?.parts) {
        for (const part of content.modelTurn.parts) {
          if (part.inlineData?.data && String(part.inlineData.mimeType || '').startsWith('audio/pcm')) {
            lastActivityMs = Date.now();
            onStatus('speaking');
            playPcm24(part.inlineData.data);
          }
        }
      }
      if (content?.outputTranscription?.text) {
        lastActivityMs = Date.now();
        emitTranscript('ai', content.outputTranscription.text);
      }
      if (content?.inputTranscription?.text) {
        lastActivityMs = Date.now();
        emitTranscript('user', content.inputTranscription.text);
      }
      if (content?.turnComplete && !closed) {
        onStatus('listening');
      }

      if (msg.toolCall?.functionCalls?.length) {
        lastActivityMs = Date.now();
        const responses = [];
        for (const call of msg.toolCall.functionCalls) {
          let result = { ok: true };
          try {
            result = (await onToolCall(call.name, call.args || {})) || { ok: true };
          } catch (err) {
            result = { ok: false, error: err?.message || 'Failed to apply tool call.' };
          }
          responses.push({
            id: call.id,
            name: call.name,
            response: result,
          });
        }
        sendJson({ toolResponse: { functionResponses: responses } });
      }
    };

    ws.onerror = () => {
      if (!closed) {
        onError('Voice connection interrupted. Please try again.');
        cleanup('error');
      }
    };

    ws.onclose = (event) => {
      if (!closed) {
        if (event && event.code !== 1000 && event.code !== 1005) {
          onError(event.reason ? `Voice closed (${event.code}): ${event.reason}` : `Voice connection closed (${event.code}).`);
        }
        cleanup('closed');
      }
    };
  }

  return {
    start,
    stop: () => cleanup('user'),
  };
}
