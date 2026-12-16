import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles, Headphones, Key, Watch, Cpu, Laptop, SlidersHorizontal, Check,
  Shirt, Heart, Home, Coffee, Dumbbell, Baby, Pill, Car, Repeat, Briefcase
} from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';

const ICON_MAP = {
  Sparkles, Headphones, Key, Watch, Cpu, Laptop,
  Shirt, Heart, Home, Coffee, Dumbbell, Baby, Pill, Car, Repeat, Briefcase,
};

const SORT_IDS = ['featured', 'price_asc', 'price_desc', 'rating'];

export function UnifiedControlBar({
  categories,
  activeCategory,
  onSelectCategory,
  sortBy,
  setSortBy,
  counts = {},
  children,
}) {
  const { t } = useI18n();
  const [showSort, setShowSort] = useState(false);
  const dropdownRef = useRef(null);

  const currentSortId = SORT_IDS.includes(sortBy) ? sortBy : 'featured';
  const isSorted = currentSortId !== 'featured';

  useEffect(() => {
    if (!showSort) return;
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowSort(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showSort]);

  const handleSortSelect = (id) => {
    setSortBy(id);
    setShowSort(false);
  };

  return (
    <div className="ucb-root editorial-cats">
      <div className="ucb-row" role="group" aria-label={t('home.shopBy')}>
        <div className="ucb-chips-scroll">
          {categories.map((cat) => {
            const Icon = ICON_MAP[cat.icon] || Sparkles;
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                className={`ucb-chip editorial-cat ${isActive ? 'active' : ''}`}
                onClick={() => onSelectCategory(cat.id)}
                aria-pressed={isActive}
              >
                <span className="editorial-cat-icon">
                  <Icon size={21} strokeWidth={isActive ? 2.2 : 1.7} />
                </span>
                <span className="editorial-cat-label">{t(`cat.short.${cat.id}`)}</span>
                {counts[cat.id] !== undefined && (
                  <span className="ucb-chip-count">{counts[cat.id]}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="store-filter-bar">
        {children}
        <div className="ucb-sort-wrapper" ref={dropdownRef}>
          <button
            className={`ucb-sort-btn ${isSorted ? 'sorted' : ''}`}
            onClick={() => setShowSort((v) => !v)}
            aria-expanded={showSort}
            aria-label={t('sort.sort')}
          >
            <SlidersHorizontal size={16} />
            <span>{t('sort.sort')}</span>
          </button>
          {showSort && (
            <div className="ucb-sort-panel">
              <div className="ucb-sort-panel-header">{t('sort.by')}</div>
              {SORT_IDS.map((id) => (
                <button
                  key={id}
                  className={`ucb-sort-option ${sortBy === id ? 'active' : ''}`}
                  onClick={() => handleSortSelect(id)}
                >
                  <span>{t(`sort.${id}`)}</span>
                  {sortBy === id && <Check size={12} />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
