import React, { useEffect, useRef, useState } from 'react';
import { Star, Plus, Heart, Zap, Check, Briefcase, MapPin, ArrowUpRight } from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';
import { formatItemOriginalPrice, formatItemPrice, getItemNativePricing } from '../services/currency';
import { resolveItemLocation } from '../services/locations';
import { ProductFlashBadge } from './ProductFlashBadge';

// Only built-in items have a compressed grid copy. Detail views use the originals.
const gridPhotos = import.meta.glob('../assets/catalog/images/*.webp', {
  eager: true, query: '?url', import: 'default',
});

export function ItemCard({
  item,
  onSelect,
  onQuickAdd,
  isFavorite,
  onToggleFavorite,
  rank,        // optional: shows a #N ribbon (Explore / Trending view)
  index = 0,   // used for staggered entrance animation
  flashPick = false,
  lowStock = null,
}) {
  const { t, lang } = useI18n();
  const [failedSrc, setFailedSrc] = useState('');
  const [failedGridPhoto, setFailedGridPhoto] = useState('');
  const [addedFlash, setAddedFlash] = useState(false);
  const [inViewFocus, setInViewFocus] = useState(false);
  const cardRef = useRef(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return undefined;
    const isTouch = window.matchMedia?.('(hover: none), (pointer: coarse)').matches;
    if (!isTouch) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInViewFocus(entry.isIntersecting);
      },
      { rootMargin: '-38% 0px -38% 0px', threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isPendingIdb = typeof item.image === 'string' && item.image.startsWith('idb:');
  const resolvedSrc = (!item.image || isPendingIdb || failedSrc === item.image)
    ? 'images/headset.jpg'
    : item.image;
  const gridPhoto = gridPhotos[`../assets/catalog/${resolvedSrc}.webp`];
  const useGridPhoto = gridPhoto && gridPhoto !== failedGridPhoto;

  const isService = item.type === 'service' || item.category_slug === 'services';
  const isDigital = !isService && item.type === 'digital';
  const isShowcase = Boolean(item.demoOnly);
  const loc = resolveItemLocation(item);
  const nativePricing = getItemNativePricing(item);
  const originalPriceText = formatItemOriginalPrice(item, lang);

  const discount = nativePricing.originalAmount && nativePricing.originalAmount > nativePricing.amount
    ? Math.round(((nativePricing.originalAmount - nativePricing.amount) / nativePricing.originalAmount) * 100)
    : null;
  const showDiscount = discount !== null && discount >= 5;

  // Shorten badge text so it never overflows the label chip
  const shortBadge = item.badge
    ? item.badge.replace('Instant Digital Delivery', 'Instant Delivery')
               .replace('Limited Edition', 'Ltd Edition')
    : null;

  const handleQuickAdd = (e) => {
    e.stopPropagation();
    if (isShowcase || addedFlash) return;
    onQuickAdd(item);
    setAddedFlash(true);
    setTimeout(() => setAddedFlash(false), 1100);
  };

  return (
    <div
      ref={cardRef}
      className={`item-card${inViewFocus ? ' in-view-focus' : ''}`}
      role="button"
      tabIndex={0}
      onClick={() => onSelect(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item);
        }
      }}
      style={{ '--enter-delay': `${Math.min(index, 8) * 45}ms` }}
    >
      {/* ── Image Area ─────────────────────────────── */}
      <div className="item-image-wrapper">
        {isPendingIdb && <div className="img-shimmer" />}
        <img
          key={resolvedSrc}
          src={useGridPhoto ? gridPhoto : resolvedSrc}
          alt={item.name}
          loading={index < 2 ? 'eager' : 'lazy'}
          onError={() => {
            if (useGridPhoto) {
              setFailedGridPhoto(gridPhoto);
              return;
            }
            if (item.image && failedSrc !== item.image) setFailedSrc(item.image);
          }}
        />
        <div className="card-image-scrim" />

        {rank && <span className="card-rank-ribbon">#{rank}</span>}

        {/* Top-left: discount takes priority over badge */}
        {!rank && !isShowcase && (showDiscount ? (
          <span className="card-top-label label-discount">−{discount}%</span>
        ) : shortBadge ? (
          <span className="card-top-label label-badge">{shortBadge}</span>
        ) : null)}

        {/* Service / Digital tag — top right */}
        {isService ? (
          <span className="card-digital-tag">
            <Briefcase size={9} /> {t('card.remoteService')}
          </span>
        ) : isDigital && (
          <span className="card-digital-tag">
            <Zap size={9} /> {t('card.digital')}
          </span>
        )}

        <button
          className={`fav-quick-btn ${isFavorite ? 'active' : ''}`}
          onClick={(e) => { e.stopPropagation(); onToggleFavorite(item.id); }}
          aria-label={isFavorite ? t('card.favRemove') : t('card.favAdd')}
          style={(isService || isDigital) ? { top: 34 } : {}}
        >
          <Heart size={12} fill={isFavorite ? 'currentColor' : 'none'} />
        </button>

        {/* Bottom-left: contextual signal over the image */}
        {isDigital && (
          <span className="card-signal signal-instant"><Zap size={9} /> {t('card.instant')}</span>
        )}

        <div className="card-location-hover" aria-hidden="true">
          <div className="card-loc-hover-title">
            <MapPin size={11} />
            <span>{loc.fullLabel}</span>
          </div>
          <div className="card-loc-hover-sub">
            {item.ownerName ? `${item.ownerName} · ${loc.fulfillmentNote}` : loc.fulfillmentNote}
          </div>
        </div>

        <div className="card-image-overlay" />
      </div>

      {/* ── Content Area ───────────────────────────── */}
      <div className="item-content">
        <div className="item-category-label">{t(`cat.${item.category_slug}`) || item.category_name}</div>
        <h3 className="item-name" title={item.name}>{item.name}</h3>

        {(() => {
          const isSecondhand = ['like_new', 'good', 'fair'].includes(item.condition) || item.category_slug === 'secondhand';
          const condKey = ['like_new', 'good', 'fair'].includes(item.condition)
            ? `cond.${item.condition}`
            : (item.category_slug === 'secondhand' ? 'cond.good' : '');
          const isDigitalCard = isDigital || (!isService && item.category_slug === 'digital');
          const hasCollect = Boolean(item.localCollect) && !isDigitalCard;
          const collectTag = item.pickupArea && item.pickupArea !== loc.city ? item.pickupArea : t('mkt.collect');
          if (!isShowcase && !isSecondhand && !hasCollect && !isDigitalCard && !isService) return null;
          return (
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', margin: '3px 0 4px' }}>
              {isShowcase && (
                <span style={{ fontSize: '0.6rem', fontWeight: 800, padding: '2px 6px', borderRadius: 999, background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' }}>
                  {t('showcase.badge')}
                </span>
              )}
              {isService && (
                <span style={{ fontSize: '0.6rem', fontWeight: 800, padding: '2px 6px', borderRadius: 999, background: '#ede9fe', color: '#5b21b6' }}>
                  💼 {t('mkt.services')}
                </span>
              )}
              {isSecondhand && (
                <span style={{ fontSize: '0.6rem', fontWeight: 800, padding: '2px 6px', borderRadius: 999, background: '#fef3c7', color: '#92400e' }}>
                  {t(condKey)}
                </span>
              )}
              {hasCollect && (
                <span style={{ fontSize: '0.6rem', fontWeight: 800, padding: '2px 6px', borderRadius: 999, background: '#d1fae5', color: '#065f46' }}>
                  📍 {collectTag}
                </span>
              )}
              {isDigitalCard && (
                <span style={{ fontSize: '0.6rem', fontWeight: 800, padding: '2px 6px', borderRadius: 999, background: '#e0e7ff', color: '#3730a3' }}>
                  ⚡ {t('mkt.digital')}
                </span>
              )}
            </div>
          );
        })()}

        {!isShowcase && (
          <div className="item-rating-row">
            <Star size={11} fill="#f59e0b" color="#f59e0b" />
            <span className="rating-value">{item.rating}</span>
            <span className="reviews-muted">({item.reviews_count})</span>
          </div>
        )}

        <div className="item-footer-row">
          <div className="price-box">
            <span className="product-price-line">
              <span className="price-main">{formatItemPrice(item, lang)}</span>
              {(flashPick || lowStock != null) && <ProductFlashBadge featured={flashPick} quantity={lowStock} />}
            </span>
            {originalPriceText && (
              <span className="price-strike">{originalPriceText}</span>
            )}
          </div>

          {isShowcase ? (
            <span className="item-preview-link" aria-hidden="true">
              <ArrowUpRight size={16} />
            </span>
          ) : (
            <button
              className={`quick-add-btn ${addedFlash ? 'flash' : ''}`}
              onClick={handleQuickAdd}
              aria-label={addedFlash ? t('card.added') : t('card.add')}
            >
              {addedFlash
                ? <><Check size={13} strokeWidth={3} /><span className="quick-add-text">{t('card.added')}</span></>
                : <Plus size={14} strokeWidth={2.8} />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
