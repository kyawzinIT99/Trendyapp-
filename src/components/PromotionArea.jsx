import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Image, Tag, Zap } from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';
import { formatItemPrice } from '../services/currency';
import { resolveItemLocation } from '../services/locations';
import { CATEGORIES } from '../services/api';
import { lowStockQuantity, normalizePromotion, promotionListings, selectFlashIds } from '../campaign/promotion.js';
import { ProductFlashBadge } from './ProductFlashBadge';
import './PromotionArea.css';

const pageSize = 24;

function PromotionProduct({ item, onSelect, flashPick }) {
  const { lang, t } = useI18n();
  const [failedPhoto, setFailedPhoto] = useState('');
  const image = typeof item.image === 'string' && !/^(idb:|blob:)/i.test(item.image) ? item.image : '';
  const loc = resolveItemLocation(item);
  return (
    <button className="promotion-product" type="button" onClick={() => onSelect(item)}>
      <span className="promotion-photo">
        {image && image !== failedPhoto
          ? <img src={image} alt="" loading="lazy" onError={() => setFailedPhoto(image)} />
          : <Image size={30} aria-hidden="true" />}
      </span>
      <span className="promotion-product-info">
        <strong>{item.name}</strong>
        <small style={{ color: '#57534e', fontWeight: 600 }}>
          {loc.shortLabel}{item.ownerName ? ` · ${item.ownerName}` : ''}
        </small>
        <span>
          <span className="product-price-line">
            <b>{formatItemPrice(item, lang)}</b>
            <ProductFlashBadge featured={flashPick} quantity={lowStockQuantity(item)} />
          </span>
          <small>{t('promotions.viewItem')} <ArrowUpRight size={12} aria-hidden="true" /></small>
        </span>
      </span>
    </button>
  );
}

export function PromotionArea({ campaign, feed, onSelectItem, flashSeed }) {
  const { t, lang } = useI18n();
  const [category, setCategory] = useState('all');
  const [limit, setLimit] = useState(pageSize);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (campaign?.style !== 'flash') return;
    const end = Date.parse(campaign.endsAt);
    if (end <= now) return;
    const timeout = window.setTimeout(() => setNow(Date.now()), Math.min(2147483647, Math.max(0, end - Date.now())));
    return () => window.clearTimeout(timeout);
  }, [campaign, now]);

  const eligible = promotionListings(feed.items);
  const availableCategories = new Set(eligible.map((item) => item.category_slug));
  const categoryOptions = CATEGORIES.filter((entry) => entry.id !== 'all' && availableCategories.has(entry.id));
  const activeCategory = categoryOptions.some((entry) => entry.id === category) ? category : 'all';
  const listings = eligible.filter((item) => activeCategory === 'all' || item.category_slug === activeCategory);
  const visibleListings = listings.slice(0, limit);
  const flashIds = selectFlashIds(visibleListings.map(({ id }) => id), flashSeed);

  let flash = false;
  if (campaign?.style === 'flash') {
    try {
      flash = normalizePromotion(campaign, now).style === 'flash';
    } catch {
      // Expired campaign links resolve to the general promotion area.
    }
  }
  const endText = flash ? new Intl.DateTimeFormat(lang === 'my' ? 'my' : 'en-AU', {
    timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date(campaign.endsAt)) : '';

  return (
    <section className="promotion-area" aria-labelledby="promotions-title">
      <header className={flash ? 'promotion-intro promotion-intro--flash' : 'promotion-intro'}>
        {flash ? <Zap size={25} aria-hidden="true" /> : <Tag size={25} aria-hidden="true" />}
        <h1 id="promotions-title">{t(flash ? 'promotions.flashTitle' : 'nav.promotions')}</h1>
        <p>{flash ? t('promotions.ends', { end: endText }) : t('promotions.subtitle')}</p>
      </header>
      {listings.length > 0 ? (
        <>
          <label className="promotion-filter">
            {t('promotions.category')}
            <select value={activeCategory} onChange={(event) => { setCategory(event.target.value); setLimit(pageSize); }}>
              <option value="all">{t('cat.all')}</option>
              {categoryOptions.map((entry) => (
                <option key={entry.id} value={entry.id}>{t('cat.' + entry.id)}</option>
              ))}
            </select>
          </label>
          <div className="promotion-grid">
            {visibleListings.map((item) => (
              <PromotionProduct key={item.id} item={item} onSelect={onSelectItem} flashPick={flashIds.has(String(item.id))} />
            ))}
          </div>
          {listings.length > limit && (
            <button className="promotion-more" type="button" onClick={() => setLimit((count) => count + pageSize)}>
              {t('promotions.more')}
            </button>
          )}
        </>
      ) : (
        <p className="promotion-empty" role="status">
          {t(feed.state === 'loading' ? 'promotions.loading' : feed.state === 'error' ? 'promotions.error' : 'promotions.empty')}
        </p>
      )}
    </section>
  );
}
