import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Star, ShoppingBag, Heart, ShieldCheck, Truck, Layers, Zap, Minus, Plus, RotateCcw, RotateCw, Maximize2, Play, Store, MessageSquarePlus, Share2, Copy, Briefcase
} from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';
import { formatItemOriginalPrice, formatItemPrice } from '../services/currency';
import { resolveItemLocation } from '../services/locations';
import {
  getReviewsForItem,
  hydrateReviewsForItem,
  submitAndSyncReviewForItem,
  summarizeItemRating,
  skuVariantsForItem,
} from '../services/reviews';
import { buildItemShareUrl, buildSocialShareLinks } from '../services/sellerProfiles';
import { openExternalUrl } from '../services/telegramMiniApp';

export function ItemDetailSheet({
  item,
  onClose,
  onAddToCart,
  isFavorite,
  onToggleFavorite,
  onVisitSellerShop,
  onShowToast,
}) {
  const { t, lang } = useI18n();
  const variants = skuVariantsForItem(item);
  const [selectedPhoto]                        = useState(item?.image || '');
  const [rotationDeg, setRotationDeg]         = useState(0);
  const [tilt, setTilt]                       = useState({ x: 0, y: 0, active: false });
  const [fullScreenPhoto, setFullScreenPhoto] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState(variants[0]?.name || 'Standard');
  const [quantity, setQuantity]               = useState(1);
  const [showVideo, setShowVideo]             = useState(false);
  const [previewEnded, setPreviewEnded]       = useState(false);
  const [reviews, setReviews]                 = useState(() => getReviewsForItem(item?.id));
  const [reviewOpen, setReviewOpen]           = useState(false);
  const [reviewRating, setReviewRating]       = useState(5);
  const [reviewAuthor, setReviewAuthor]       = useState('');
  const [reviewComment, setReviewComment]     = useState('');
  const [shareOpen, setShareOpen]             = useState(false);
  const [copiedShare, setCopiedShare]         = useState(false);
  const videoRef                              = useRef(null);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!item?.id) return undefined;
    hydrateReviewsForItem(item.id).then((merged) => {
      if (active && Array.isArray(merged)) setReviews(merged);
    }).catch(() => {});
    return () => { active = false; };
  }, [item?.id]);

  if (!item) return null;

  const ratingSummary = summarizeItemRating(item, reviews);
  const sellerLabel = item.ownerName && String(item.ownerEmail || '').toLowerCase() !== 'kyawzin.ccna@gmail.com'
    ? item.ownerName
    : 'Trendy Official Store';
  const isOfficialStore = sellerLabel === 'Trendy Official Store';
  const hasVisitSeller = Boolean(typeof onVisitSellerShop === 'function' && (item.ownerEmail || item.ownerPhone));

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;
    const payload = {
      author: reviewAuthor.trim() || 'Verified Shopper',
      rating: reviewRating,
      comment: reviewComment.trim(),
    };
    setReviewComment('');
    setReviewAuthor('');
    setReviewOpen(false);
    const { reviews: updated, error } = await submitAndSyncReviewForItem(item.id, payload);
    setReviews(updated);
    onShowToast?.(error ? 'Saved review on this device.' : 'Review posted!');
  };

  const hasVideo = Boolean(item.video);
  const previewSeconds = Math.max(3, Math.min(30, Number(item.videoDurationSec) || 10));

  const handleReplayVideo = () => {
    setPreviewEnded(false);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }
  };

  const isService = item.type === 'service' || item.category_slug === 'services';
  const isDigital = !isService && item.type === 'digital';
  const isShowcase = Boolean(item.demoOnly);
  const maxQty    = (isDigital || isService) ? 10 : Math.max(1, Math.min(10, item.stock || 10));

  const mainPhoto = selectedPhoto || (Array.isArray(item.photos) && item.photos[0]) || item.image;

  const handlePhotoPointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) - 0.5;
    const ny = ((e.clientY - rect.top) / rect.height) - 0.5;
    setTilt({
      x: Math.max(-16, Math.min(16, -ny * 26)),
      y: Math.max(-22, Math.min(22, nx * 34)),
      active: true,
    });
  };

  const resetTilt = () => setTilt({ x: 0, y: 0, active: false });

  const discount = item.original_price
    ? Math.round(((item.original_price - item.price) / item.original_price) * 100)
    : 0;

  const handleAdd = () => {
    if (isShowcase) return;
    onAddToCart({
      ...item,
      name: (isDigital || isService) ? item.name : `${item.name} (${selectedVariant})`,
      image: selectedPhoto || item.image,
    }, quantity);
    onClose();
  };

  const sheetContent = (
    <>
      <div className="sheet-backdrop" onClick={onClose}>
        <div className="bottom-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle-bar" onClick={onClose}>
          <div className="sheet-drag-pill" />
        </div>

        <div className="sheet-scroll-body">
          {/* Media */}
          <div
            className="sheet-media-header"
            style={{
              aspectRatio: showVideo && hasVideo ? '16 / 10' : 'auto',
              minHeight: 330,
              maxHeight: '62dvh',
              background: '#f6f3ee',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {showVideo && hasVideo ? (
              <>
                <video
                  ref={videoRef}
                  src={item.video}
                  playsInline
                  autoPlay
                  muted
                  controls
                  style={{ width: '100%', height: '100%', objectFit: 'cover', background: '#171914' }}
                  onTimeUpdate={(e) => {
                    if (e.currentTarget.currentTime >= previewSeconds) {
                      e.currentTarget.pause();
                      setPreviewEnded(true);
                    }
                  }}
                  onEnded={() => setPreviewEnded(true)}
                />
                {previewEnded && (
                  <button
                    type="button"
                    onClick={handleReplayVideo}
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      transform: 'translate(-50%, -50%)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '8px 14px',
                      borderRadius: 999,
                      border: '1px solid rgba(255,255,255,0.35)',
                      background: 'rgba(23,25,20,0.85)',
                      color: '#fff',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <RotateCcw size={13} /> Replay {previewSeconds}s Preview
                  </button>
                )}
              </>
            ) : (
              <div
                onPointerMove={handlePhotoPointerMove}
                onPointerDown={handlePhotoPointerMove}
                onPointerUp={resetTilt}
                onPointerLeave={resetTilt}
                onPointerCancel={resetTilt}
                onClick={() => setFullScreenPhoto(true)}
                title="Click to view full photo"
                style={{
                  width: '100%',
                  minHeight: 330,
                  maxHeight: '62dvh',
                  padding: '6px 6px 38px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  perspective: '900px',
                  cursor: 'zoom-in',
                  touchAction: 'pan-y',
                  background: '#f6f3ee',
                }}
              >
                <img
                  src={mainPhoto}
                  alt={item.name}
                  draggable={false}
                  style={{
                    width: '100%',
                    height: '54dvh',
                    maxWidth: '100%',
                    maxHeight: '56dvh',
                    objectFit: 'contain',
                    borderRadius: 10,
                    transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) rotate(${rotationDeg}deg) scale(${tilt.active ? 1.03 : 1})`,
                    transition: tilt.active ? 'transform 80ms ease-out' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                    willChange: 'transform',
                    userSelect: 'none',
                  }}
                />
              </div>
            )}
            <button className="sheet-close-btn" onClick={onClose} aria-label={t('sheet.close')}>
              <X size={16} />
            </button>
            {discount > 0 && <span className="sheet-discount-pill">−{discount}%</span>}
            {!showVideo && (
              <div
                style={{
                  position: 'absolute',
                  right: 12,
                  bottom: 10,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFullScreenPhoto(true);
                  }}
                  aria-label="View full photo"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '5px 10px',
                    borderRadius: 999,
                    border: '1px solid rgba(255,255,255,0.28)',
                    background: 'rgba(23,25,20,0.78)',
                    color: '#ffffff',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Maximize2 size={11} />
                  <span>Full View</span>
                </button>
                {rotationDeg !== 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setRotationDeg(0);
                      resetTilt();
                    }}
                    aria-label="Reset photo rotation"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '5px 10px',
                      borderRadius: 999,
                      border: '1px solid rgba(255,255,255,0.28)',
                      background: 'rgba(23,25,20,0.78)',
                      color: '#ffffff',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <RotateCcw size={12} />
                    <span>Reset</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRotationDeg((deg) => (deg + 90) % 360);
                  }}
                  aria-label="Rotate photo 90 degrees"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '5px 11px',
                    borderRadius: 999,
                    border: '1px solid rgba(255,255,255,0.28)',
                    background: 'rgba(23,25,20,0.82)',
                    color: '#ffffff',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                  }}
                >
                  <RotateCw size={12} />
                  <span>Rotate</span>
                </button>
              </div>
            )}
            {hasVideo && (
              <button
                type="button"
                onClick={() => {
                  setPreviewEnded(false);
                  setShowVideo((v) => !v);
                }}
                style={{
                  position: 'absolute',
                  left: 12,
                  bottom: 12,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.28)',
                  background: showVideo ? 'rgba(23,25,20,0.86)' : 'rgba(169,221,53,0.95)',
                  color: showVideo ? '#fff' : '#171914',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  boxShadow: '0 6px 16px rgba(0,0,0,0.22)',
                }}
              >
                <Play size={12} fill="currentColor" />
                {showVideo ? 'Back to Photo' : `Watch ${previewSeconds}s Preview`}
              </button>
            )}
          </div>

          {/* Eyebrow + rating */}
          <div className="sheet-eyebrow-row">
            <span className="sheet-eyebrow">
              {t(`cat.${item.category_slug}`) || item.category_name} · {isService ? t('sheet.remoteService') : isDigital ? t('sheet.digital') : t('sheet.physical')}
            </span>
            <span className="sheet-rating">
              <Star size={12} fill="currentColor" />
              {ratingSummary.rating} <span className="sheet-rating-count">({ratingSummary.count})</span>
            </span>
          </div>

          <h2 className="sheet-title">{item.name}</h2>

          {(() => {
            const loc = resolveItemLocation(item);
            const isSecondhand = !isService && (['like_new', 'good', 'fair'].includes(item.condition) || item.category_slug === 'secondhand');
            const condKey = ['like_new', 'good', 'fair'].includes(item.condition)
              ? `cond.${item.condition}`
              : (item.category_slug === 'secondhand' ? 'cond.good' : 'cond.new');
            const isDigitalItem = isDigital || (!isService && item.category_slug === 'digital');
            const hasCollect = Boolean(item.localCollect) && !isDigital;
            return (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                {isShowcase && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '3px 9px', borderRadius: 999, background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' }}>
                    👁️ {t('showcase.badge')}
                  </span>
                )}
                <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '3px 9px', borderRadius: 999, background: '#f5f5f4', color: '#1c1917', border: '1px solid rgba(28,25,23,0.12)' }}>
                  {loc.fullLabel}
                </span>
                {isService && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '3px 9px', borderRadius: 999, background: '#ede9fe', color: '#5b21b6', border: '1px solid #ddd6fe' }}>
                    💼 {t('courier.remoteService')}{item.pickupArea ? ` · ${item.pickupArea}` : ''}
                  </span>
                )}
                {isSecondhand && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '3px 9px', borderRadius: 999, background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' }}>
                    {t(condKey)}
                  </span>
                )}
                {hasCollect && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '3px 9px', borderRadius: 999, background: '#d1fae5', color: '#065f46', border: '1px solid #a7f3d0' }}>
                    📍 {isService ? `In-person option${item.pickupArea ? ` · ${item.pickupArea}` : ''}` : `${t('mkt.collect')}${item.pickupArea ? ` · ${item.pickupArea}` : ''}`}
                  </span>
                )}
                {isDigitalItem && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '3px 9px', borderRadius: 999, background: '#e0e7ff', color: '#3730a3', border: '1px solid #c7d2fe' }}>
                    ⚡ {t('courier.digitalInstant')}
                  </span>
                )}
              </div>
            );
          })()}

          <div className="sheet-price-row">
            <span className="sheet-price">{formatItemPrice(item, lang)}</span>
            {formatItemOriginalPrice(item, lang) && (
              <span className="sheet-price-strike">{formatItemOriginalPrice(item, lang)}</span>
            )}
            {item.badge && (
              <span className={`item-badge-pill badge-${item.badge_type} sheet-badge`}>{item.badge}</span>
            )}
            <button
              type="button"
              onClick={() => setShareOpen((prev) => !prev)}
              aria-expanded={shareOpen}
              style={{
                marginLeft: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 10px',
                borderRadius: 999,
                border: '1px solid rgba(28,25,23,0.14)',
                background: shareOpen ? '#1c1917' : '#f6f3ee',
                color: shareOpen ? '#f6f3ee' : '#1c1917',
                fontSize: '0.72rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Share2 size={12} />
              <span>Share Product</span>
            </button>
          </div>

          {shareOpen && (() => {
            const itemUrl = buildItemShareUrl(item.id);
            const socials = buildSocialShareLinks({
              url: itemUrl,
              title: item.name,
              summary: `${formatItemPrice(item, lang)} · Available on Trendy`,
            });
            return (
              <div
                style={{
                  marginBottom: 12,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: '#f6f3ee',
                  border: '1px solid rgba(28,25,23,0.1)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#44403c', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {itemUrl}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(itemUrl).catch(() => {});
                      setCopiedShare(true);
                      setTimeout(() => setCopiedShare(false), 1800);
                      onShowToast?.('Copied product link!');
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '4px 10px',
                      borderRadius: 999,
                      border: 'none',
                      background: '#1c1917',
                      color: '#f6f3ee',
                      fontSize: '0.69rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <Copy size={11} />
                    <span>{copiedShare ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {socials.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(itemUrl).catch(() => {});
                        openExternalUrl(s.url);
                      }}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 999,
                        border: 'none',
                        background: s.color,
                        color: '#ffffff',
                        fontSize: '0.69rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {s.label} ↗
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Variants — physical items only */}
          {!isDigital && !isService && (
            <div className="variant-selector-box">
              <div className="variant-title-row">
                <span>{t('sheet.finish')}</span>
                <span className="variant-current">{selectedVariant}</span>
              </div>
              <div className="variant-chips-row">
                {variants.map((v) => (
                  <button
                    key={v.name}
                    className={`variant-pill-btn ${selectedVariant === v.name ? 'active' : ''}`}
                    onClick={() => setSelectedVariant(v.name)}
                  >
                    <span className="variant-color-dot" style={{ background: v.color }} />
                    <span>{v.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="sheet-desc">{item.description}</p>

          {/* Lazada-style Seller Store Card */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 14,
              background: '#f6f3ee',
              border: '1px solid rgba(28,25,23,0.08)',
              marginBottom: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: isOfficialStore ? '#171914' : '#e8f4cb',
                  color: isOfficialStore ? '#a9dd35' : '#365314',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Store size={16} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1c1917', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span>{sellerLabel}</span>
                  <span style={{ fontSize: '0.64rem', fontWeight: 800, padding: '2px 6px', borderRadius: 999, background: isOfficialStore ? '#a9dd35' : '#e2e8f0', color: '#171914' }}>
                    {isOfficialStore ? 'Flagship' : 'Verified Seller'}
                  </span>
                </div>
                <div style={{ fontSize: '0.7rem', color: '#57534e' }}>
                  100% Authentic · Tracked Courier Dispatch
                </div>
              </div>
            </div>
            {hasVisitSeller && (
              <button
                type="button"
                onClick={() => onVisitSellerShop(item)}
                style={{
                  padding: '6px 11px',
                  borderRadius: 999,
                  border: '1px solid rgba(28,25,23,0.16)',
                  background: '#ffffff',
                  color: '#1c1917',
                  fontSize: '0.71rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                Visit Shop →
              </button>
            )}
          </div>

          {/* Assurance chips */}
          <div className="sheet-assurance-row">
            <div className="sheet-assurance">
              {isService ? <Briefcase size={15} color="#6366f1" /> : isDigital ? <Zap size={15} color="#f59e0b" /> : <Truck size={15} color="#10b981" />}
              <span>{isService ? t('courier.remoteService') : isDigital ? t('sheet.instantAcct') : t('sheet.shipFree')}</span>
            </div>
            <div className="sheet-assurance">
              <ShieldCheck size={15} color="#818cf8" />
              <span>{t('sheet.vault')}</span>
            </div>
            <div className="sheet-assurance">
              <RotateCcw size={15} color="#38bdf8" />
              <span>{isDigital ? t('sheet.noRefund') : t('sheet.returns')}</span>
            </div>
          </div>

          {item.specs && Object.entries(item.specs).filter(([k]) => !String(k).startsWith('_')).length > 0 && (
            <div className="specs-matrix-box">
              <div className="specs-header">
                <Layers size={14} />
                <span>{t('sheet.specs')}</span>
              </div>
              <div className="specs-grid">
                {Object.entries(item.specs)
                  .filter(([k]) => !String(k).startsWith('_'))
                  .map(([key, value]) => (
                  <div key={key} className="spec-row">
                    <span className="spec-key">{key}</span>
                    <span className="spec-val">{String(value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isShowcase && (
            <div style={{ marginBottom: 12, padding: '10px 12px', borderRadius: 12, background: '#fffbeb', border: '1px solid #fcd34d', fontSize: '0.75rem', fontWeight: 600, color: '#92400e', lineHeight: 1.45 }}>
              👁️ {t('showcase.notice')}
            </div>
          )}

          {/* Quantity */}
          {!isShowcase && (
            <div className="sheet-qty-row">
              <div>
                <div className="sheet-qty-label">{t('sheet.qty')}</div>
                {!isDigital && !isService && item.stock <= 15 && (
                  <div className="sheet-qty-hint">{t('sheet.stock', { n: item.stock })}</div>
                )}
              </div>
              <div className="sheet-qty-stepper">
                <button onClick={() => setQuantity(q => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label="Decrease">
                  <Minus size={14} />
                </button>
                <span className="sheet-qty-value">{quantity}</span>
                <button onClick={() => setQuantity(q => Math.min(maxQty, q + 1))} disabled={quantity >= maxQty} aria-label="Increase">
                  <Plus size={14} />
                </button>
              </div>
            </div>
          )}

          {/* Lazada-style Buyer Reviews & Ratings */}
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(28,25,23,0.08)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', fontWeight: 700, color: '#1c1917' }}>
                <Star size={14} fill="#eab308" color="#eab308" />
                <span>Ratings & Reviews ({ratingSummary.rating} · {ratingSummary.count})</span>
              </div>
              <button
                type="button"
                onClick={() => setReviewOpen((o) => !o)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '5px 10px',
                  borderRadius: 999,
                  background: '#f6f3ee',
                  color: '#1c1917',
                  border: '1px solid rgba(28,25,23,0.12)',
                  cursor: 'pointer',
                }}
              >
                <MessageSquarePlus size={12} />
                {reviewOpen ? 'Cancel' : 'Write Review'}
              </button>
            </div>

            {reviewOpen && (
              <form
                onSubmit={handleSubmitReview}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  padding: 10,
                  borderRadius: 12,
                  background: '#f6f3ee',
                  marginBottom: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      style={{ background: 'none', border: 'none', padding: 2, cursor: 'pointer' }}
                      aria-label={`${star} stars`}
                    >
                      <Star size={16} fill={star <= reviewRating ? '#eab308' : 'none'} color="#eab308" />
                    </button>
                  ))}
                  <span style={{ fontSize: '0.72rem', color: '#57534e', marginLeft: 4 }}>{reviewRating}/5</span>
                </div>
                <input
                  type="text"
                  placeholder="Your name (optional)"
                  value={reviewAuthor}
                  onChange={(e) => setReviewAuthor(e.target.value)}
                  style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid rgba(28,25,23,0.14)', fontSize: '0.78rem', background: '#fff', color: '#1c1917' }}
                />
                <textarea
                  rows={2}
                  placeholder="Share product quality, fit, or delivery speed..."
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  required
                  style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid rgba(28,25,23,0.14)', fontSize: '0.78rem', background: '#fff', color: '#1c1917', resize: 'vertical' }}
                />
                <button
                  type="submit"
                  style={{ alignSelf: 'flex-end', padding: '6px 14px', borderRadius: 999, background: '#171914', color: '#f6f3ee', fontSize: '0.74rem', fontWeight: 700, border: 'none', cursor: 'pointer' }}
                >
                  Post Review
                </button>
              </form>
            )}

            {reviews.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {reviews.slice(0, 4).map((rev) => (
                  <div key={rev.id} style={{ padding: '8px 10px', borderRadius: 10, background: '#f6f3ee', fontSize: '0.76rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                      <strong style={{ color: '#1c1917' }}>{rev.author}</strong>
                      <span style={{ color: '#ca8a04', fontWeight: 700 }}>{'★'.repeat(rev.rating)}</span>
                    </div>
                    <p style={{ margin: 0, color: '#44403c', lineHeight: 1.4 }}>{rev.comment}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.74rem', color: '#78716c' }}>
                No buyer reviews yet — be the first to rate this item.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="sheet-action-footer">
          <button
            className={`sheet-fav-btn ${isFavorite ? 'active' : ''}`}
            onClick={() => onToggleFavorite(item.id)}
            aria-label={t('header.saved')}
          >
            <Heart size={18} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>

          {isShowcase ? (
            <button
              type="button"
              className="sheet-buy-btn"
              disabled
              style={{ opacity: 0.72, cursor: 'not-allowed', background: '#44403c' }}
            >
              <span>👁️ {t('showcase.notForSale')}</span>
            </button>
          ) : (
            <button className="sheet-buy-btn" onClick={handleAdd}>
              <ShoppingBag size={16} />
              <span>{t('sheet.add')}</span>
              <span className="sheet-buy-total">{formatItemPrice(item, lang, quantity)}</span>
            </button>
          )}
        </div>
      </div>

      </div>

      {fullScreenPhoto && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setFullScreenPhoto(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            width: '100vw',
            height: '100dvh',
            zIndex: 13000,
            background: 'rgba(15, 17, 14, 0.94)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '12px 12px 76px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            <img
              src={mainPhoto}
              alt={item.name}
              style={{
                maxWidth: rotationDeg % 180 === 0 ? '96vw' : '84dvh',
                maxHeight: rotationDeg % 180 === 0 ? '86dvh' : '92vw',
                width: rotationDeg % 180 === 0 ? 'min(94vw, 880px)' : 'min(82dvh, 880px)',
                height: rotationDeg % 180 === 0 ? '84dvh' : '90vw',
                objectFit: 'contain',
                borderRadius: 12,
                transform: `rotate(${rotationDeg}deg)`,
                transition: 'transform 220ms ease',
                boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
              }}
            />
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              bottom: 24,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 14px',
              borderRadius: 999,
              background: 'rgba(28, 25, 23, 0.92)',
              border: '1px solid rgba(255,255,255,0.18)',
            }}
          >
            <button
              type="button"
              onClick={() => setRotationDeg((deg) => (deg + 90) % 360)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 999,
                border: 'none',
                background: '#a9dd35',
                color: '#1c1917',
                fontSize: '0.76rem',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              <RotateCw size={14} />
              <span>Rotate 90°</span>
            </button>
            {rotationDeg !== 0 && (
              <button
                type="button"
                onClick={() => setRotationDeg(0)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.24)',
                  background: 'transparent',
                  color: '#ffffff',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setFullScreenPhoto(false)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '6px 12px',
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,0.24)',
                background: 'rgba(255,255,255,0.12)',
                color: '#ffffff',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <X size={14} />
              <span>Close</span>
            </button>
          </div>
        </div>
      )}
    </>
  );

  return typeof document !== 'undefined'
    ? createPortal(sheetContent, document.body)
    : sheetContent;
}
