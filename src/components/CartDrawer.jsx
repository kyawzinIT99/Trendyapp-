import React, { useState } from 'react';
import { X, Trash2, ShoppingBag, ArrowRight, Sparkles, LogIn, LogOut, User, Store, Truck } from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';
import { formatItemPrice, formatNativeMoney, summarizeNativeTotals } from '../services/currency';
import { catalogPhotoFor } from '../services/catalogImages';

function sellerGroupName(item) {
  if (item?.ownerName && String(item?.ownerEmail || '').toLowerCase() !== 'kyawzin.ccna@gmail.com') {
    return item.ownerName;
  }
  return 'Trendy Official Store';
}

export function BagItemRow({ item, catalog, onUpdateQuantity, onRemoveItem }) {
  const { t, lang } = useI18n();
  const [editing, setEditing] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const closeEdit = () => {
    setEditing(false);
    setConfirmRemove(false);
  };

  return (
    <div className="bag-line">
      <div className="cart-item-row">
        <img src={catalogPhotoFor(item, catalog)} alt={item.name} className="cart-item-thumb" />
        <div className="cart-item-info">
          <div className="cart-item-name">{item.name}</div>
          <div className="cart-item-price">{formatItemPrice(item, lang)}</div>
        </div>
        <div className="cart-item-controls">
          <span className="cart-qty-value">{t('bag.qty', { n: item.quantity })}</span>
          {!editing && (
            <button type="button" className="bag-change-btn" onClick={() => setEditing(true)}>
              {t('bag.change')}
            </button>
          )}
        </div>
      </div>
      {editing && (
        <div className="bag-change-panel">
          <div className="bag-qty-stepper">
            <button type="button" className="cart-qty-btn" aria-label="Decrease" onClick={() => onUpdateQuantity(item.id, Math.max(1, item.quantity - 1))}>−</button>
            <span className="cart-qty-value">{item.quantity}</span>
            <button type="button" className="cart-qty-btn" aria-label="Increase" onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}>+</button>
          </div>
          {!confirmRemove ? (
            <button type="button" className="bag-remove-ask" onClick={() => setConfirmRemove(true)}>
              <Trash2 size={14} /> {t('cart.remove')}
            </button>
          ) : (
            <div className="bag-remove-confirm">
              <span>{t('bag.removeAsk')}</span>
              <button type="button" className="bag-remove-yes" onClick={() => onRemoveItem(item.id)}>{t('cart.remove')}</button>
              <button type="button" className="bag-keep-btn" onClick={() => setConfirmRemove(false)}>{t('bag.keep')}</button>
            </div>
          )}
          <button type="button" className="bag-done-btn" onClick={closeEdit}>{t('bag.done')}</button>
        </div>
      )}
    </div>
  );
}

export function CartDrawer({
  isOpen,
  onClose,
  cartItems,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onShowToast,
  onGoToCheckout,
  user,
  onSignIn,
  onSignOut,
  catalog,
}) {
  const { t, lang } = useI18n();
  if (!isOpen) return null;

  const totalAmount = cartItems.reduce((acc, item) => acc + ((Number(item.price) || 0) * item.quantity), 0);
  const totalCount  = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  const bagSummary  = summarizeNativeTotals(cartItems, [], lang);
  const isNoShipOnly = cartItems.length > 0 && cartItems.every((it) => (
    it.type === 'digital' || it.category_slug === 'digital' || it.type === 'service' || it.category_slug === 'services'
  ));

  return (
    <div className="cart-drawer-sheet" onClick={onClose}>
      <div className="cart-content-card" onClick={(e) => e.stopPropagation()}>

        {/* ── Header ── */}
        <div className="cart-header">
          <div className="cart-title">
            <ShoppingBag size={18} color="#6366f1" />
            <span>{t('cart.title', { count: totalCount })}</span>
          </div>
          <button onClick={onClose} style={{ color: '#94a3b8' }}>
            <X size={18} />
          </button>
        </div>

        {/* ── User account strip ── */}
        <div className="cart-user-strip">
          {user ? (
            <div className="cart-user-info">
              {user.picture
                ? <img src={user.picture} alt={user.name} className="cart-user-avatar" />
                : <div className="cart-user-avatar-placeholder"><User size={12} /></div>
              }
              <div className="cart-user-details">
                <div className="cart-user-name">{user.name}</div>
                <div className="cart-user-email">{[user.role, user.email].filter(Boolean).join(' · ')}</div>
              </div>
              <button className="cart-signout-btn" onClick={onSignOut} title={t('cart.signOut')}>
                <LogOut size={12} />
              </button>
            </div>
          ) : (
            <button className="cart-signin-prompt" onClick={() => { onClose(); onSignIn(); }}>
              <LogIn size={13} />
              <span>{t('cart.signIn')}</span>
              <ArrowRight size={11} />
            </button>
          )}
        </div>

        {/* ── Items ── */}
        {cartItems.length === 0 ? (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: '#64748b' }}>
            <ShoppingBag size={40} style={{ margin: '0 auto 12px auto', opacity: 0.4 }} />
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#e2e8f0' }}>{t('cart.empty')}</div>
            <div style={{ fontSize: '0.78rem', marginTop: 4 }}>{t('cart.emptyHint')}</div>
          </div>
        ) : (
          <>
            {/* Lazada-style Free Shipping Voucher Progress Bar */}
            {!isNoShipOnly && (() => {
              const freeShipMin = 100000;
              const remaining = Math.max(0, freeShipMin - totalAmount);
              const pct = Math.min(100, Math.round((totalAmount / freeShipMin) * 100));
              return (
                <div style={{ padding: '8px 14px', background: '#f6f3ee', borderBottom: '1px solid rgba(28,25,23,0.08)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', fontWeight: 700, color: remaining === 0 ? '#365314' : '#44403c', marginBottom: 5 }}>
                    <Truck size={13} />
                    <span>
                      {remaining === 0
                        ? 'Free Courier Delivery unlocked! Use code FREESHIP at checkout.'
                        : `Add ${formatNativeMoney(remaining, 'MMK', lang)} more to unlock FREESHIP voucher`}
                    </span>
                  </div>
                  <div style={{ height: 5, borderRadius: 999, background: 'rgba(28,25,23,0.1)', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: remaining === 0 ? '#65a30d' : '#a9dd35', transition: 'width 0.25s ease' }} />
                  </div>
                </div>
              );
            })()}

            <div className="cart-items-list">
              {Object.entries(
                cartItems.reduce((groups, item) => {
                  const key = sellerGroupName(item);
                  if (!groups[key]) groups[key] = [];
                  groups[key].push(item);
                  return groups;
                }, {})
              ).map(([storeName, groupItems]) => (
                <div key={storeName} style={{ marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', fontWeight: 800, color: '#44403c', padding: '4px 2px 6px', borderBottom: '1px dashed rgba(28,25,23,0.1)', marginBottom: 6 }}>
                    <Store size={12} />
                    <span>{storeName}</span>
                    {storeName === 'Trendy Official Store' && (
                      <span style={{ fontSize: '0.62rem', padding: '1px 6px', borderRadius: 999, background: '#a9dd35', color: '#171914' }}>Flagship</span>
                    )}
                  </div>
                  {groupItems.map((item) => (
                    <BagItemRow
                      key={item.id}
                      item={item}
                      catalog={catalog}
                      onUpdateQuantity={onUpdateQuantity}
                      onRemoveItem={onRemoveItem}
                    />
                  ))}
                </div>
              ))}
            </div>

            <div className="cart-footer">
              <div className="cart-total-row">
                <span>{t('cart.subtotal')}</span>
                <span className="cart-total-amount">{bagSummary.formatted}</span>
              </div>
              <button className="checkout-n8n-btn" onClick={onGoToCheckout}>
                <Sparkles size={15} />
                <span>{t('cart.checkout')}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
