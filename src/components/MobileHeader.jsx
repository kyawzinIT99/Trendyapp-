import React, { useState } from 'react';
import {
  Search, ShoppingBag, X, Menu, Home, Package, Sparkles, Heart, Settings, LogOut, User, Tag, Gift, Cake, Palette, BookOpen, Pencil, FileText, Languages, Mic
} from 'lucide-react';
import trendyMark from '../assets/trendy-mark.png';
import { LANGS, useI18n } from '../services/i18n.jsx';
import { eventsNow, inLang } from '../card/events.js';
import { useEvents } from '../card/useEvents.js';

export function MobileHeader({
  bookShop = false,
  searchQuery,
  setSearchQuery,
  cartCount,
  onOpenCart,
  favoritesCount = 0,
  ordersCount = 0,
  activeTab = 'home',
  onSelectTab,
  canOpenAdmin = false,
  onOpenAdminPanel,
  user,
  onSignOut,
}) {
  const { lang, setLang, t } = useI18n();
  const [isFocused, setIsFocused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const displayName = (user?.name || 'Trendy').trim().split(/\s+/)[0];

  const my = lang === 'my';
  const searchLabel = bookShop ? (my ? 'စာအုပ်ရှာရန်' : 'Search books and activities') : t('header.search');
  // Books are bought one at a time with Buy, so the bookshop has no bag. Orders shows only to someone with an old order.
  const showOrders = !bookShop || ordersCount > 0;
  const showBag = !bookShop;
  const navItems = [
    { id: 'home',     label: t('nav.home'),    Icon: Home,        badge: null },
    { id: 'trending', label: bookShop ? 'World Sketchbooks' : t('nav.trendy'), Icon: bookShop ? Palette : Sparkles,    badge: null },
    { id: 'promotions', label: bookShop ? (my ? 'အခမဲ့ စာအုပ်များ' : 'Free library') : t('nav.promotions'), Icon: bookShop ? BookOpen : Tag,     badge: null },
    { id: 'orders',   label: t('nav.orders'),  Icon: Package,     badge: ordersCount > 0 ? ordersCount : null },
    { id: 'saved',    label: t('nav.saved'),   Icon: Heart,       badge: favoritesCount > 0 ? favoritesCount : null },
    { id: 'bag',      label: t('nav.bag'),     Icon: ShoppingBag, badge: cartCount > 0 ? cartCount : null },
  ].filter(({ id }) => (id !== 'orders' || showOrders) && (id !== 'bag' || showBag));

  // The card follows the season by itself, and is on the web only: the apps carry no links to the website.
  useEvents();
  const cardEvent = import.meta.env.VITE_MOBILE_APP === '1' ? null : eventsNow()[0];
  const cardLabel = cardEvent?.from ? (my ? inLang(cardEvent.name, 'my') + ' ကတ်' : cardEvent.name.en + ' card') : (my ? 'သူငယ်ချင်းအတွက် ကတ်' : 'Card for a friend');
  const studioLinks = [
    { href: './coloring/?draw=1&lang=' + (my ? 'my' : 'en'), label: my ? 'ပုံဆွဲနှင့် ရောင်စုံခြစ်ခန်း' : 'Drawing Studio', Icon: Pencil },
    { href: './english/', label: my ? 'အင်္ဂလိပ်စာ မစ်ရှင်များ (အသက် ၅ မှ ၁၈)' : 'English Missions, ages 5 to 18', Icon: Languages },
    { href: './worksheets/', label: my ? 'အခမဲ့ လေ့ကျင့်ခန်းစာရွက်များ' : 'Free Worksheet Maker', Icon: FileText },
    // Another app's download page: on the website only, never inside the phone apps.
    import.meta.env.VITE_MOBILE_APP !== '1' && { href: './voice/', label: my ? 'Trendy Voice (Android အတွက်)' : 'Trendy Voice for Android', Icon: Mic },
  ].filter(Boolean);

  const handleNavPick = (tabId) => {
    setMenuOpen(false);
    if (tabId === 'bag') {
      onOpenCart?.();
      return;
    }
    onSelectTab?.(tabId);
  };

  return (
    <>
      <header className="app-header editorial-header">
        <div className="header-user">
          <button
            type="button"
            className="store-menu"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
          >
            <Menu size={21} />
          </button>
          <button className="store-brand" type="button" onClick={() => onSelectTab?.('home')} aria-label="Trendy Home">
            <img className="trendy-mark" src={trendyMark} width="36" height="36" alt="" />
            <span className="user-name">{user && !bookShop ? t('header.hello', { name: displayName }) : 'Trendy'}</span>
          </button>
        </div>

        <div className="search-container">
          <div className={`search-input-box ${isFocused ? 'focused' : ''}`}>
            <Search size={18} color={isFocused ? '#1c1917' : '#a8a29e'} style={{ flexShrink: 0 }} />
            <input
              type="text"
              aria-label={searchLabel}
              placeholder={searchLabel}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="search-clear-btn"
                aria-label={t('home.clearSearch')}
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {bookShop ? (
          <button type="button" className="bs-head-saved" aria-pressed={activeTab==='saved'}
            onClick={() => onSelectTab(activeTab==='saved' ? 'home' : 'saved')}>
            <Heart size={19}/>{t('nav.saved')}{favoritesCount ? ' ('+favoritesCount+')' : ''}
          </button>
        ) : <a className="birthday-shortcut" href="./birthday/">
          <Cake size={18} aria-hidden="true" />
          <span>{t('nav.birthdayStudio')}</span>
        </a>}

        <div className="header-actions">
          {canOpenAdmin && onOpenAdminPanel && (
            <button type="button" className="icon-btn-round admin-launch" onClick={onOpenAdminPanel}
              aria-label="Open Admin Panel" title="Seller Center / Admin">
              <Settings size={19} />
              <span>Admin</span>
            </button>
          )}
          <div className="lang-switch" role="group" aria-label={t('lang.switch')}>
            {LANGS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`lang-switch-btn ${lang === option.id ? 'on' : ''}`}
                onClick={() => setLang(option.id)}
                aria-pressed={lang === option.id}
                title={option.label}
              >
                {option.short}
              </button>
            ))}
          </div>

          {showBag && (
            <button
              className="icon-btn-round cart-btn-hdr"
              onClick={onOpenCart}
              type="button"
              aria-label={t('header.bag')}
              title={t('header.bag')}
            >
              <ShoppingBag size={19} />
              {cartCount > 0 && (
                <span className="badge-counter cart-badge" aria-hidden="true">{cartCount}</span>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Top-left Hamburger Navigation Drawer */}
      {menuOpen && (
        <div
          onClick={() => setMenuOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1100,
            background: 'rgba(23, 25, 20, 0.45)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            justifyContent: 'flex-start',
          }}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            aria-label="Storefront navigation"
            style={{
              width: 'min(300px, 84vw)',
              height: '100%',
              background: '#ffffff',
              boxShadow: '12px 0 36px rgba(23,25,20,0.22)',
              display: 'flex',
              flexDirection: 'column',
              padding: '16px 14px',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12, borderBottom: '1px solid rgba(28,25,23,0.08)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <img className="trendy-mark" src={trendyMark} width="36" height="36" alt="" />
                <div style={{ fontSize: '0.98rem', fontWeight: 900, letterSpacing: '-0.03em', color: '#1c1917' }}>Trendy</div>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                style={{ background: '#f6f3ee', border: 'none', borderRadius: 10, width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#171914', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <nav style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 14 }}>
              {navItems.map(({ id, label, Icon, badge }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNavPick(id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '11px 12px',
                      borderRadius: 12,
                      border: 'none',
                      background: isActive ? '#e8f4cb' : 'transparent',
                      color: '#171914',
                      fontSize: '0.86rem',
                      fontWeight: isActive ? 800 : 600,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Icon size={17} strokeWidth={isActive ? 2.4 : 1.9} />
                      <span>{label}</span>
                    </span>
                    {badge !== null && (
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: '#171914', color: '#a9dd35' }}>
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
              {cardEvent && <a
                href={'./card/?event=' + cardEvent.id + '&lang=' + (my ? 'my' : 'en')}
                data-testid="menu-card"
                onClick={() => setMenuOpen(false)}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '11px 12px', borderRadius: 12, background: '#052631', color: '#fff6df', fontSize: '0.86rem', fontWeight: 700, textDecoration: 'none' }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Sparkles size={17} strokeWidth={2.2} color="#ffc94d" />
                  <span>{cardLabel}</span>
                </span>
                <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: '#ffc94d', color: '#142637' }}>
                  FREE
                </span>
              </a>}
              <a
                href="./birthday/"
                onClick={() => setMenuOpen(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '11px 12px',
                  borderRadius: 12,
                  border: 'none',
                  background: 'transparent',
                  color: '#171914',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textAlign: 'left',
                  textDecoration: 'none',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Gift size={17} strokeWidth={1.9} />
                  <span>{t('nav.birthdayStudio')}</span>
                </span>
                <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: '#eef2ff', color: '#4338ca' }}>
                  FREE
                </span>
              </a>
              <a
                href="./coloring/"
                onClick={() => setMenuOpen(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '11px 12px',
                  borderRadius: 12,
                  border: 'none',
                  background: 'transparent',
                  color: '#171914',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textAlign: 'left',
                  textDecoration: 'none',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Palette size={17} strokeWidth={1.9} />
                  <span>{t('nav.coloringBook')}</span>
                </span>
                <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: '#ecfdf5', color: '#047857' }}>
                  NEW
                </span>
              </a>
              {studioLinks.map(({ href, label, Icon }) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '11px 12px',
                    borderRadius: 12,
                    color: '#171914',
                    fontSize: '0.86rem',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  <Icon size={17} strokeWidth={1.9} />
                  <span>{label}</span>
                </a>
              ))}
            </nav>

            <div style={{ marginTop: 'auto', paddingTop: 14, borderTop: '1px solid rgba(28,25,23,0.08)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {canOpenAdmin && onOpenAdminPanel && (
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); onOpenAdminPanel(); }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: 'none',
                    background: '#171914',
                    color: '#a9dd35',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  <Settings size={15} />
                  <span>Seller Center / Admin</span>
                </button>
              )}

              {user && (
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); onSignOut?.(); }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: '1px solid rgba(220,38,38,0.25)',
                    background: '#fff',
                    color: '#dc2626',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <LogOut size={15} />
                  <span>Sign Out</span>
                </button>
              )}

              {user && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.68rem', color: '#78716c', padding: '2px 4px' }}>
                  <User size={11} />
                  <span>{user.email || user.phone}</span>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
