import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, Star } from 'lucide-react';
import { getFiveFactsForArt } from './scratchFacts.js';

export default function ScratchFactsCard({ artId, title = '', language = 'en' }) {
  const my = language === 'my';
  const facts = useMemo(() => getFiveFactsForArt(artId), [artId]);
  const [open, setOpen] = useState(false);
  const [factIndex, setFactIndex] = useState(0);
  const [revealed, setRevealed] = useState(() => new Set());
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const strokesRef = useRef(0);

  // Reset progress cleanly when the child picks a new picture
  useEffect(() => {
    setFactIndex(0);
    setRevealed(new Set());
  }, [artId]);

  const paintFoil = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    strokesRef.current = 0;

    ctx.globalCompositeOperation = 'source-over';
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#ffd166');
    grad.addColorStop(0.35, '#f4a261');
    grad.addColorStop(0.7, '#e9c46a');
    grad.addColorStop(1, '#c77dff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle sparkle dots
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let i = 0; i < 24; i += 1) {
      const x = ((i * 53) % (w - 20)) + 10;
      const y = ((i * 37) % (h - 20)) + 10;
      ctx.beginPath();
      ctx.arc(x, y, (i % 3) + 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#1b1340';
    ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      my ? `✨ ခြစ်ပြီး Fact ${factIndex + 1}/5 ဖတ်မယ်!` : `✨ Scratch here for Fact ${factIndex + 1} of 5!`,
      w / 2,
      h / 2 - 8,
    );
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      my ? 'လက်ချောင်းနဲ့ ပွတ်ခြစ်ပါ' : 'Rub with finger or mouse',
      w / 2,
      h / 2 + 16,
    );
  }, [factIndex, my]);

  const isRevealed = revealed.has(factIndex);

  useEffect(() => {
    if (open && !isRevealed) {
      paintFoil();
    }
  }, [open, factIndex, isRevealed, paintFoil]);

  function markRevealed() {
    setRevealed((prev) => {
      if (prev.has(factIndex)) return prev;
      const next = new Set(prev);
      next.add(factIndex);
      return next;
    });
  }

  function scratchAt(clientX, clientY) {
    const canvas = canvasRef.current;
    if (!canvas || isRevealed) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext('2d');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();

    strokesRef.current += 1;
    if (strokesRef.current % 8 === 0) {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let cleared = 0;
      const step = 32;
      let total = 0;
      for (let i = 3; i < data.length; i += step) {
        total += 1;
        if (data[i] < 120) cleared += 1;
      }
      if (total > 0 && cleared / total > 0.38) {
        markRevealed();
      }
    }
  }

  const [enFact, myFact] = facts[factIndex] || facts[0];

  if (!open) {
    return (
      <button
        type="button"
        className="scratch-toggle-btn"
        onClick={() => setOpen(true)}
        data-testid="scratch-facts-open"
      >
        <Sparkles size={16} aria-hidden="true" />
        {my
          ? `ခြစ်ပြီး အံ့သြစရာ ၅ ချက် ဖတ်မယ် (${revealed.size}/5 ⭐)`
          : `Scratch & Reveal 5 Fun Facts (${revealed.size}/5 ⭐)`}
      </button>
    );
  }

  return (
    <section className="scratch-panel" data-testid="scratch-facts-panel" aria-label="Scratch and Reveal 5 Fun Facts">
      <div className="scratch-panel-head">
        <div>
          <strong>
            <Sparkles size={14} aria-hidden="true" />{' '}
            {title ? `${title} · ` : ''}5 Fun Facts
          </strong>
          <span className="scratch-stars">
            {[0, 1, 2, 3, 4].map((idx) => (
              <Star
                key={idx}
                size={13}
                fill={revealed.has(idx) ? '#ffd166' : 'none'}
                color={revealed.has(idx) ? '#f59e0b' : '#94a3b8'}
              />
            ))}
          </span>
        </div>
        <button type="button" className="scratch-close-btn" onClick={() => setOpen(false)}>
          {my ? 'ပိတ်မယ်' : 'Hide'}
        </button>
      </div>

      <div className="scratch-card">
        <div className="scratch-fact-text">
          <span className="scratch-fact-num">Fact {factIndex + 1} / 5</span>
          <p>{enFact}</p>
          <p className="scratch-fact-my" lang="my">{myFact}</p>
        </div>

        {!isRevealed && (
          <canvas
            ref={canvasRef}
            width={340}
            height={136}
            className="scratch-foil"
            data-testid="scratch-foil-canvas"
            onPointerDown={(e) => {
              drawingRef.current = true;
              try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* Ignore synthetic/released pointer. */ }
              scratchAt(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!drawingRef.current) return;
              scratchAt(e.clientX, e.clientY);
            }}
            onPointerUp={() => { drawingRef.current = false; }}
            onPointerCancel={() => { drawingRef.current = false; }}
          />
        )}
      </div>

      <div className="scratch-nav">
        <button
          type="button"
          onClick={() => setFactIndex((i) => (i - 1 + 5) % 5)}
          aria-label="Previous fact"
        >
          <ChevronLeft size={16} /> Prev
        </button>
        {!isRevealed ? (
          <button type="button" className="scratch-reveal-btn" onClick={markRevealed}>
            {my ? 'ဖွင့်ကြည့်မယ်' : 'Tap to Reveal'}
          </button>
        ) : (
          <span className="scratch-done-pill">⭐ Unlocked!</span>
        )}
        <button
          type="button"
          onClick={() => setFactIndex((i) => (i + 1) % 5)}
          aria-label="Next fact"
        >
          Next <ChevronRight size={16} />
        </button>
      </div>
    </section>
  );
}
