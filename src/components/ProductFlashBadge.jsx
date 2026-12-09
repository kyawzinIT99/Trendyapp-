import React from 'react';
import { Zap } from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';

export function ProductFlashBadge({ featured, quantity }) {
  const { t } = useI18n();
  if (!featured && quantity == null) return null;
  return (
    <span className={quantity == null ? 'product-flash-badge' : 'product-flash-badge product-flash-badge--low-stock'}>
      {quantity == null
        ? <><Zap size={10} aria-hidden="true" /> {t('card.flashPick')}</>
        : t('card.onlyLeft', { n: quantity })}
    </span>
  );
}
