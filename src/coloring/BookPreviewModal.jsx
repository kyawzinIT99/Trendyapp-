import { useEffect, useState } from 'react';
import {
  ArrowRight, BookOpen, CheckCircle2, ChevronLeft, ChevronRight, Download, ShieldCheck, X,
} from 'lucide-react';
import './book-preview.css';

export default function BookPreviewModal({ book, lang = 'en', onClose, onPrimaryAction, isNativeMobile = false }) {
  const my = lang === 'my';
  const pages = Array.isArray(book?.pages) ? book.pages : [];
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [book?.id]);

  useEffect(() => {
    if (!book) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
      if (e.key === 'ArrowRight') setIdx((cur) => Math.min(pages.length - 1, cur + 1));
      if (e.key === 'ArrowLeft') setIdx((cur) => Math.max(0, cur - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [book, pages.length, onClose]);

  if (!book || pages.length === 0) return null;

  const safeIdx = Math.min(idx, pages.length - 1);
  const current = pages[safeIdx];

  return (
    <div
      className="bp-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={my ? (book.titleMy || book.title) : book.title}
      onClick={onClose}
      data-testid="book-preview-modal"
    >
      <div className="bp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="bp-head">
          <div className="bp-title-wrap">
            <span className="bp-eyebrow">
              <BookOpen size={13} />
              {my ? 'အတွင်းစာမျက်နှာ နမူနာ (Look Inside)' : 'LOOK INSIDE · REAL PAGES'}
            </span>
            <h3>{my ? (book.titleMy || book.title) : book.title}</h3>
          </div>
          <button type="button" className="bp-close" onClick={onClose} aria-label="Close preview">
            <X size={20} />
          </button>
        </div>

        {Array.isArray(book.specs) && book.specs.length > 0 && (
          <div className="bp-specs">
            {book.specs.map((spec) => (
              <span key={spec} className="bp-spec-chip">
                <CheckCircle2 size={12} /> {spec}
              </span>
            ))}
          </div>
        )}

        <div className="bp-stage">
          <button
            type="button"
            className="bp-nav bp-prev"
            disabled={safeIdx === 0}
            onClick={() => setIdx((cur) => Math.max(0, cur - 1))}
            aria-label="Previous preview page"
          >
            <ChevronLeft size={22} />
          </button>

          <figure className="bp-sheet">
            <img
              src={current.src}
              alt={current.label || `Page ${safeIdx + 1}`}
              decoding="async"
            />
            <span className="bp-page-pill">
              {safeIdx + 1} / {pages.length} · {current.label}
            </span>
          </figure>

          <button
            type="button"
            className="bp-nav bp-next"
            disabled={safeIdx >= pages.length - 1}
            onClick={() => setIdx((cur) => Math.min(pages.length - 1, cur + 1))}
            aria-label="Next preview page"
          >
            <ChevronRight size={22} />
          </button>
        </div>

        <div className="bp-thumbs" role="tablist" aria-label="Preview pages">
          {pages.map((p, i) => (
            <button
              key={p.src}
              type="button"
              role="tab"
              aria-selected={safeIdx === i}
              className={`bp-thumb ${safeIdx === i ? 'is-active' : ''}`}
              onClick={() => setIdx(i)}
            >
              <img src={p.src} alt="" loading="lazy" />
              <span>{i + 1}</span>
            </button>
          ))}
        </div>

        {book.note && (
          <p className="bp-note">
            <ShieldCheck size={14} />
            <span>{book.note}</span>
          </p>
        )}

        <div className="bp-foot">
          {book.samplePdfHref && !isNativeMobile && (
            <a
              className="bp-btn bp-btn-secondary"
              href={book.samplePdfHref}
              target="_blank"
              rel="noreferrer"
            >
              <Download size={15} />
              {book.samplePdfLabel || (my ? 'နမူနာ PDF ဖွင့်မည်' : 'Open Sample PDF')}
            </a>
          )}
          {book.customizeHref && (
            <a className="bp-btn bp-btn-secondary" href={book.customizeHref}>
              {my ? 'စိတ်ကြိုက် ပြင်ဆင်မည်' : 'Customize in Studio'}
            </a>
          )}
          {book.primaryLabel && (
            <button
              type="button"
              className="bp-btn bp-btn-primary"
              onClick={() => onPrimaryAction?.(book)}
            >
              {book.primaryIcon === 'download' ? <Download size={15} /> : null}
              <span>{book.primaryLabel}</span>
              {book.primaryIcon !== 'download' ? <ArrowRight size={15} /> : null}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
