import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { DeviceFrame } from './components/DeviceFrame';
import { MobileHeader } from './components/MobileHeader';
import { UnifiedControlBar } from './components/UnifiedControlBar';
import { ItemCard } from './components/ItemCard';
import { PromotionArea } from './components/PromotionArea';
import { lowStockQuantity, promotionListings, readPromotionLink, selectFlashIds } from './campaign/promotion.js';
import { ItemDetailSheet } from './components/ItemDetailSheet';
import { BagItemRow, CartDrawer } from './components/CartDrawer';
import { AdminPanelModal } from './components/AdminPanelModal';
import { CheckoutScreen } from './components/CheckoutScreen';
import { OrderConfirmation } from './components/OrderConfirmation';
import { OrdersTab } from './components/OrdersTab';
import { SignInScreen } from './components/SignInScreen';
import { FloatingCustomerBot } from './components/SupportBotWidget';
import InAppBrowserBanner from './components/InAppBrowserBanner.jsx';
import { useCatalogSearch } from './services/useCatalogSearch';
import { getStoredItems, saveStoredItems, CATEGORIES } from './services/api';
import { hydrateCatalog, catalogNeedsRewrite, isUploadedImageRef, catalogPhotoFor } from './services/catalogImages';
import { fetchCatalogFromSupabase } from './services/supabaseClient';
import { dispatchBackendN8NEvent, lookupOrdersTracking, lookupOrderTracking, lookupCourierTracking, bookCourierShipment, reportCourierPickup, reportCourierStep, dispatchOrderSubmitted, registerTelegramUser, requestTelegramInvoice, fetchSellerCatalogRemote, withTrackingToken, TRACKING_POLL_MS } from './services/n8nService';
import {
  getCurrentUser, saveUser, signOut, getActiveUserId,
  getUserCart, saveUserCart,
  getUserOrders, saveUserOrders,
  getUserFavorites, saveUserFavorites,
} from './services/authService';
import { Heart, PackageCheck, CheckCircle, TrendingUp, SearchX, Store, Share2 } from 'lucide-react';
import { useI18n } from './services/i18n.jsx';
import {
  formatItemPrice,
  getItemNativePricing,
  migrateCartToMmk,
  migrateOrdersToMmk,
  summarizeNativeTotals,
} from './services/currency';
import {
  LOCATION_FILTER_OPTIONS,
  itemMatchesCountryFilter,
  resolveItemLocation,
} from './services/locations';
import { isBusinessOwner, canReviseBackend, isSheetOwner } from './services/roles';
import {
  itemBelongsToSellerKey,
  getSellerProfile,
  hydrateSellerProfilesForItems,
  sellerContactLinks,
  buildShopShareUrl,
  readStorefrontDeepLink,
} from './services/sellerProfiles';
import { logActivity } from './services/activityLog';
import { clearSellerVerification } from './services/sellerVerification';
import {
  getTelegramProfile,
  hapticImpact,
  hapticSelection,
  hapticNotify,
  syncTelegramBackButton,
  syncTelegramMainButton,
  loadTelegramCloudState,
  saveTelegramCloudCart,
  saveTelegramCloudFavorites,
  openTelegramInvoice,
  openExternalUrl,
} from './services/telegramMiniApp';

const emptyPromotionFeed = { state: 'loading', items: [] };

function mergeCloudCatalogLists(primaryList = [], secondaryList = []) {
  const byId = new Map();
  (Array.isArray(secondaryList) ? secondaryList : []).forEach((item) => {
    if (item?.id != null) byId.set(String(item.id), item);
  });
  (Array.isArray(primaryList) ? primaryList : []).forEach((item) => {
    if (item?.id == null) return;
    const key = String(item.id);
    const prev = byId.get(key) || {};
    byId.set(key, { ...prev, ...item });
  });
  return Array.from(byId.values());
}

export default function App() {
  const { t, lang, currency } = useI18n();
  // ── Auth ────────────────────────────────────────────────────────────────────
  const [user, setUser]               = useState(() => getCurrentUser() || getTelegramProfile());
  const [showSignIn, setShowSignIn]   = useState(false);
  const [signInInitialTab, setSignInInitialTab] = useState('login');
  const activeUserId                  = getActiveUserId(user);

  // Device & Layout State
  const [promotion] = useState(() => (
    typeof window === 'undefined' ? null : readPromotionLink(window.location.search)
  ));
  const [activeTab, setActiveTab] = useState(() => promotion ? 'promotions' : 'home');
  const [publishedFeed, setPublishedFeed] = useState(null);
  const [promotionFeed, setPromotionFeed] = useState(emptyPromotionFeed);
  const [flashSeed] = useState(() => Math.floor(Math.random() * 0x100000000));
  const [activeShopKey, setActiveShopKey] = useState(() => readStorefrontDeepLink().shopKey);
  const [activeShopLabel, setActiveShopLabel] = useState(() => readStorefrontDeepLink().shopName);
  const [, setShopProfileTick] = useState(0);

  // Catalog State (Dynamic, editable from Admin Panel)
  const [items, setItems] = useState(() => getStoredItems().map((item) => (
    isUploadedImageRef(item.image)
      ? { ...item, imageKey: item.image, image: 'images/headset.jpg' }
      : item
  )));
  const [activeCategory, setActiveCategory] = useState('all');
  const [marketFilter, setMarketFilter] = useState('all');
  const [countryFilter, setCountryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');

  // Checkout & Orders flow
  const [checkoutView, setCheckoutView] = useState(null);
  const [currentOrder, setCurrentOrder]   = useState(null);

  // Modals & Drawers
  const [selectedItem, setSelectedItem] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  // ── Per-user persistent state ─────────────────────────────────────────────
  const [cartItems, setCartItems]   = useState(() => migrateCartToMmk(getUserCart(getActiveUserId(getCurrentUser()))));
  const [orders, setOrders]         = useState(() => migrateOrdersToMmk(getUserOrders(getActiveUserId(getCurrentUser()))));
  const [favorites, setFavorites]   = useState(() => new Set(getUserFavorites(getActiveUserId(getCurrentUser()))));

  // Re-load per-user data whenever user switches
  useEffect(() => {
    setCartItems(migrateCartToMmk(getUserCart(activeUserId)));
    setOrders(migrateOrdersToMmk(getUserOrders(activeUserId)));
    setFavorites(new Set(getUserFavorites(activeUserId)));
  }, [activeUserId]);

  // Auto-save cart when it changes (+ sync to Telegram CloudStorage)
  useEffect(() => {
    saveUserCart(activeUserId, cartItems);
    saveTelegramCloudCart(cartItems);
  }, [cartItems, activeUserId]);
  // Auto-save orders
  useEffect(() => { saveUserOrders(activeUserId, orders); }, [orders, activeUserId]);
  // Auto-save favorites (+ sync to Telegram CloudStorage)
  useEffect(() => {
    const favList = [...favorites];
    saveUserFavorites(activeUserId, favList);
    saveTelegramCloudFavorites(favList);
  }, [favorites, activeUserId]);

  // Inside Telegram Mini App: auto-register shopper to Users Google Sheet + hydrate CloudStorage
  useEffect(() => {
    const tgProfile = getTelegramProfile();
    if (!tgProfile) return;
    let cancelled = false;

    const regKey = `trendy_tg_synced_${tgProfile.telegramId}`;
    try {
      if (!sessionStorage.getItem(regKey)) {
        sessionStorage.setItem(regKey, '1');
        registerTelegramUser(tgProfile).catch(() => {});
      }
    } catch {
      registerTelegramUser(tgProfile).catch(() => {});
    }

    loadTelegramCloudState().then(({ cart, favorites: cloudFavs }) => {
      if (cancelled) return;
      if (Array.isArray(cart) && cart.length > 0) {
        setCartItems((prev) => (prev.length > 0 ? prev : migrateCartToMmk(cart)));
      }
      if (Array.isArray(cloudFavs) && cloudFavs.length > 0) {
        setFavorites((prev) => (prev.size > 0 ? prev : new Set(cloudFavs)));
      }
    });

    return () => { cancelled = true; };
  }, []);

  // Toast System
  const [toast, setToast] = useState(null);

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 3600);
  };

  // Hydrate IndexedDB photos, then keep the storefront in sync with Admin
  useEffect(() => {
    let cancelled = false;
    const stored = getStoredItems();
    hydrateCatalog(stored).then((hydrated) => {
      if (cancelled) return;
      setItems(hydrated);
      if (catalogNeedsRewrite(stored)) {
        try { saveStoredItems(hydrated, { notify: false }); } catch { /* keep in-memory catalog */ }
      }
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const handleCatalogUpdate = (e) => {
      if (!e.detail) return;
      hydrateCatalog(e.detail).then(setItems);
    };
    window.addEventListener('trendy-catalog-updated', handleCatalogUpdate);
    return () => window.removeEventListener('trendy-catalog-updated', handleCatalogUpdate);
  }, []);

  const visibleCatalogItems = useMemo(
    () => items.filter((item) => item.visible !== false),
    [items]
  );

  const storefrontItems = useMemo(() => {
    if (!activeShopKey) return visibleCatalogItems;
    return visibleCatalogItems.filter((item) => itemBelongsToSellerKey(item, activeShopKey));
  }, [visibleCatalogItems, activeShopKey]);

  const viewingPromotions = activeTab === 'promotions';

  // Keep stock badges tied to the published seller feed (n8n + Supabase Postgres).
  useEffect(() => {
    let active = true;
    let requestNumber = 0;
    const refresh = async () => {
      const request = ++requestNumber;
      const [n8nResult, sbItems] = await Promise.all([
        fetchSellerCatalogRemote(activeShopKey || '').catch(() => ({ ok: false, items: [] })),
        activeShopKey ? Promise.resolve(null) : fetchCatalogFromSupabase().catch(() => null),
      ]);
      if (!active || request !== requestNumber) return;
      const sbList = Array.isArray(sbItems) ? sbItems : [];
      const n8nList = n8nResult.ok && Array.isArray(n8nResult.items) ? n8nResult.items : [];
      const mergedCloud = activeShopKey ? n8nList : mergeCloudCatalogLists(n8nList, sbList);
      const anyOk = Boolean(n8nResult.ok || (!activeShopKey && sbList.length > 0));
      setPublishedFeed({
        shopKey: activeShopKey,
        state: anyOk ? 'ready' : 'error',
        items: anyOk ? mergedCloud : [],
      });
      if (!anyOk || !mergedCloud.length) return;
      setItems((prev) => {
        const byId = new Map(prev.map((it) => [String(it.id), it]));
        let changed = false;
        mergedCloud.forEach((cloudItem) => {
          const idKey = String(cloudItem.id);
          if (!byId.has(idKey)) {
            byId.set(idKey, cloudItem);
            changed = true;
          }
        });
        return changed ? Array.from(byId.values()) : prev;
      });
    };
    refresh();
    window.addEventListener('trendy-seller-catalog-synced', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.removeEventListener('trendy-seller-catalog-synced', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [activeShopKey, viewingPromotions]);

  useEffect(() => {
    if (!viewingPromotions || !activeShopKey) return;
    let active = true;
    let requestNumber = 0;
    const refresh = async () => {
      const request = ++requestNumber;
      const [n8nResult, sbItems] = await Promise.all([
        fetchSellerCatalogRemote('').catch(() => ({ ok: false, items: [] })),
        fetchCatalogFromSupabase().catch(() => null),
      ]);
      if (!active || request !== requestNumber) return;
      const sbList = Array.isArray(sbItems) ? sbItems : [];
      const n8nList = n8nResult.ok && Array.isArray(n8nResult.items) ? n8nResult.items : [];
      const merged = mergeCloudCatalogLists(n8nList, sbList);
      const anyOk = Boolean(n8nResult.ok || sbList.length > 0);
      setPromotionFeed(anyOk ? { state: 'ready', items: merged } : { state: 'error', items: [] });
    };
    refresh();
    window.addEventListener('trendy-seller-catalog-synced', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.removeEventListener('trendy-seller-catalog-synced', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [activeShopKey, viewingPromotions]);

  // Open ?item=<id> deep-link if shared directly, and hydrate seller profile for ?shop=<key>
  useEffect(() => {
    const { itemId, shopKey } = readStorefrontDeepLink();
    if (itemId && visibleCatalogItems.length) {
      const found = visibleCatalogItems.find((it) => String(it.id) === itemId);
      if (found) setSelectedItem(found);
    }
    if (shopKey) {
      hydrateSellerProfilesForItems([{ ownerEmail: shopKey }]).then((res) => {
        if (res && Object.keys(res).length) setShopProfileTick((n) => n + 1);
      }).catch(() => {});
    }
  }, [visibleCatalogItems]);

  useEffect(() => {
    if (!items.length) return;
    setCartItems((prev) => prev.flatMap((cartItem) => {
      const catalog = items.find((item) => item.id === cartItem.id);
      if (catalog?.demoOnly) return [];
      return catalog
        ? [{
            ...cartItem,
            image: catalog.image,
            name: catalog.name,
            price: catalog.price,
            sourceCurrency: catalog.sourceCurrency,
            sourcePrice: catalog.sourcePrice,
            sourceOriginalPrice: catalog.sourceOriginalPrice,
            ownerEmail: catalog.ownerEmail || '',
            ownerPhone: catalog.ownerPhone || '',
            ownerName: catalog.ownerName || '',
          }]
        : [cartItem];
    }));
    setSelectedItem((prev) => {
      if (!prev) return prev;
      const next = items.find((item) => item.id === prev.id);
      if (!next || next.visible === false) return null;
      return next;
    });
  }, [items]);

  const query = searchQuery.trim();
  const categoryItems = useMemo(
    () => storefrontItems.filter((item) => {
      if (activeCategory !== 'all' && item.category_slug !== activeCategory) return false;
      if (!itemMatchesCountryFilter(item, countryFilter)) return false;
      if (marketFilter === 'secondhand') {
        return item.category_slug === 'secondhand' || ['like_new', 'good', 'fair'].includes(item.condition);
      }
      if (marketFilter === 'collect') return Boolean(item.localCollect);
      if (marketFilter === 'digital') return item.type === 'digital' || item.category_slug === 'digital';
      if (marketFilter === 'services') return item.type === 'service' || item.category_slug === 'services';
      return true;
    }),
    [storefrontItems, activeCategory, countryFilter, marketFilter]
  );
  const keywordItems = useMemo(() => {
    if (!query) return categoryItems;
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    return categoryItems.filter((item) => {
      const haystack = [
        item.name,
        item.category_name,
        item.description,
        item.badge,
        item.ownerName,
        resolveItemLocation(item).searchText,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [categoryItems, query]);
  const semantic = useCatalogSearch(
    query, categoryItems, keywordItems.length === 0 && activeTab === 'home' && !checkoutView
  );
  const filteredItems = useMemo(() => {
    const byId = new Map(categoryItems.map((item) => [item.id, item]));
    const semanticItems = semantic.matches?.map((id) => byId.get(id)).filter(Boolean);
    const result = [...(semanticItems?.length ? semanticItems : keywordItems)];
    if (sortBy === 'price_asc') result.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price_desc') result.sort((a, b) => b.price - a.price);
    else if (sortBy === 'rating') result.sort((a, b) => b.rating - a.rating);
    else if (!semanticItems?.length) result.sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
    return result;
  }, [categoryItems, keywordItems, semantic.matches, sortBy]);

  // Favorite Items list
  const favoriteItems = useMemo(() => {
    return storefrontItems.filter(item => favorites.has(item.id));
  }, [storefrontItems, favorites]);

  // Per-category counts for the filter chips
  const categoryCounts = useMemo(() => {
    const counts = { all: storefrontItems.length };
    storefrontItems.forEach(i => { counts[i.category_slug] = (counts[i.category_slug] || 0) + 1; });
    return counts;
  }, [storefrontItems]);

  // Trending = rating weighted by review volume (Explore tab)
  const trendingItems = useMemo(() => {
    return [...storefrontItems].sort((a, b) =>
      (b.rating * Math.log10((b.reviews_count || 1) + 9)) - (a.rating * Math.log10((a.reviews_count || 1) + 9))
    );
  }, [storefrontItems]);

  const isSearching = searchQuery.trim() !== '';
  const currentPublishedFeed = publishedFeed?.shopKey === activeShopKey ? publishedFeed : emptyPromotionFeed;
  const publishedById = useMemo(
    () => new Map(promotionListings(currentPublishedFeed.items).map((item) => [String(item.id), item])),
    [currentPublishedFeed.items]
  );
  const gridItems = activeTab === 'trending' ? trendingItems : activeTab === 'saved' ? favoriteItems : filteredItems;
  const flashIds = useMemo(
    () => selectFlashIds(gridItems.map(({ id }) => String(id)).filter((id) => publishedById.has(id)), flashSeed),
    [gridItems, publishedById, flashSeed]
  );
  const productPromotion = (item) => ({
    flashPick: flashIds.has(String(item.id)),
    lowStock: lowStockQuantity(publishedById.get(String(item.id))),
  });

  const totalCartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  // Handlers
  const handleSelectItem = (item) => {
    setSelectedItem(item);
    dispatchBackendN8NEvent('item.view', {
      itemId: item.id,
      itemName: item.name,
      price: item.price
    });
  };

  const handleToggleFavorite = (itemId) => {
    hapticImpact('light');
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
        showToast(t('toast.unsaved'));
      } else {
        next.add(itemId);
        showToast(t('toast.saved'));
        dispatchBackendN8NEvent('item.favorited', { itemId });
      }
      return next;
    });
  };

  const handleAddToCart = (item, quantity = 1) => {
    if (item?.demoOnly) {
      showToast(t('showcase.notice'));
      return;
    }
    hapticImpact('medium');
    setCartItems((prev) => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + quantity } : i);
      }
      return [...prev, {
        id: item.id,
        name: item.name,
        price: item.price,
        image: item.image,
        ownerEmail: item.ownerEmail || '',
        ownerPhone: item.ownerPhone || '',
        ownerName: item.ownerName || '',
        quantity
      }];
    });
    showToast(t('toast.added', { qty: quantity, name: item.name }));
    if (!user || isSheetOwner(user)) {
      dispatchBackendN8NEvent('item.cart_added', { itemId: item.id, itemName: item.name, quantity });
    }
  };

  const handleUpdateCartQuantity = (id, quantity) => {
    setCartItems(prev => prev.map(i => i.id === id ? { ...i, quantity } : i));
  };

  const handleRemoveFromCart = (id) => {
    setCartItems(prev => prev.filter(i => i.id !== id));
    showToast(t('toast.removed'));
  };

  // ── Checkout handlers ─────────────────────────────────────────────────────
  const handleGoToCheckout = () => {
    setIsCartOpen(false);
    setCheckoutView('checkout');
  };

  const handleOrderConfirmed = async (rawOrder) => {
    hapticNotify('success');
    const hired = rawOrder.trackingMode === 'api';
    const order = (hired || !user || isSheetOwner(user) || !user.ordersSheetId)
      ? rawOrder
      : { ...rawOrder, ordersSheetId: user.ordersSheetId };
    bindStarted.current.add(order.orderId);
    setCurrentOrder(order);
    setCheckoutView('confirm');
    setOrders(prev => [order, ...prev]);
    setCartItems([]);

    if (order.payment?.id === 'telegram') {
      requestTelegramInvoice(order, currency).then(async (inv) => {
        if (!inv.ok || !inv.invoiceUrl) return;
        const status = await openTelegramInvoice(inv.invoiceUrl);
        if (status === 'paid') {
          setOrders((previous) => previous.map((item) => (
            item.orderId === order.orderId ? { ...item, paymentStatus: 'Paid' } : item
          )));
          setCurrentOrder((prev) => (prev?.orderId === order.orderId ? { ...prev, paymentStatus: 'Paid' } : prev));
          showToast(`Payment confirmed for ${order.orderId}`);
        }
      }).catch(() => {});
    }

    if (hired) {
      // Log Australia / Thailand order to the dedicated CourierOrders Google Sheet tab + Telegram alert
      dispatchOrderSubmitted(order).catch(() => {});
      const booked = await bookCourierShipment(order);
      if (booked.success) {
        setOrders((previous) => previous.map((item) => (
          item.orderId === order.orderId ? { ...item, ...booked.update } : item
        )));
        showToast(t('toast.orderOk', { id: order.orderId }));
      } else {
        bindStarted.current.delete(order.orderId);
        showToast(t('toast.orderLocal', { id: order.orderId }));
      }
      return;
    }
    const submitted = await dispatchOrderSubmitted(order);
    if (submitted.success) {
      setOrders((previous) => previous.map((item) => (
        item.orderId === order.orderId ? { ...item, sheetBound: true } : item
      )));
      showToast(t('toast.orderOk', { id: order.orderId }));
    } else {
      bindStarted.current.delete(order.orderId);
      showToast(t('toast.orderLocal', { id: order.orderId }));
    }
  };

  const [trackingSync, setTrackingSync] = useState({
    status: 'idle',
    lastChecked: null,
    error: '',
  });
  const ordersRef = useRef(orders);
  useEffect(() => { ordersRef.current = orders; }, [orders]);
  const userRef = useRef(user);
  useEffect(() => { userRef.current = user; }, [user]);

  const attachOwnSheet = useCallback((order) => {
    const current = userRef.current;
    if (!order || order.ordersSheetId) return order;
    if (!current || isSheetOwner(current) || !current.ordersSheetId) return order;
    return { ...order, ordersSheetId: current.ordersSheetId };
  }, []);

  const bindStarted = useRef(new Set());

  useEffect(() => {
    setOrders((previous) => {
      const next = previous.map(withTrackingToken);
      return next.some((order, index) => order.trackingToken !== previous[index].trackingToken) ? next : previous;
    });
  }, []);

  useEffect(() => {
    orders.forEach((order) => {
      if (!order.trackingToken || order.sheetBound) return;
      if (order.trackingMode === 'api') {
        if (order.courierBound || bindStarted.current.has(order.orderId)) return;
        bindStarted.current.add(order.orderId);
        bookCourierShipment(order).then((booked) => {
          if (!booked.success) {
            bindStarted.current.delete(order.orderId);
            return;
          }
          setOrders((previous) => previous.map((item) => (
            item.orderId === order.orderId ? { ...item, ...booked.update } : item
          )));
        });
        return;
      }
      if (bindStarted.current.has(order.orderId)) return;
      bindStarted.current.add(order.orderId);
      (async () => {
        const tracked = attachOwnSheet(order);
        for (let attempt = 0; attempt < 4; attempt += 1) {
          const lookup = await lookupOrderTracking(tracked);
          if (lookup.success) {
            setOrders((previous) => previous.map((item) => (
              item.orderId === order.orderId
                ? { ...item, ...lookup.update, ordersSheetId: tracked.ordersSheetId || item.ordersSheetId, sheetBound: true }
                : item
            )));
            return;
          }
          if (lookup.notFound) {
            const submitted = await dispatchOrderSubmitted(tracked, { attempts: 2 });
            if (submitted.success) {
              setOrders((previous) => previous.map((item) => (
                item.orderId === order.orderId
                  ? { ...item, ordersSheetId: tracked.ordersSheetId || item.ordersSheetId, sheetBound: true }
                  : item
              )));
              return;
            }
          }
          await new Promise((resolve) => setTimeout(resolve, 4000 * (attempt + 1)));
        }
        bindStarted.current.delete(order.orderId);
      })();
    });
  }, [orders, attachOwnSheet]);

  const refreshTracking = useCallback(async () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const openOrders = ordersRef.current.filter((order) => order.orderId && order.trackingToken);
    const trackable = openOrders.filter((order) => order.trackingMode !== 'api').map(attachOwnSheet);
    const hired = openOrders.filter((order) => order.trackingMode === 'api');
    if (openOrders.length === 0) {
      setTrackingSync({ status: 'idle', lastChecked: null, error: '' });
      return;
    }

    setTrackingSync((previous) => ({ ...previous, status: 'refreshing', error: '' }));
    const [sheetResult, courierResult] = await Promise.all([
      trackable.length ? lookupOrdersTracking(trackable) : Promise.resolve({ success: true, updates: [] }),
      hired.length ? lookupCourierTracking(hired) : Promise.resolve({ success: true, updates: [] }),
    ]);
    const updates = [...(sheetResult.updates || []), ...(courierResult.updates || [])];
    const success = (trackable.length === 0 || sheetResult.success) && (hired.length === 0 || courierResult.success || (courierResult.updates || []).length > 0);
    const error = [sheetResult.error, courierResult.error].filter(Boolean).join(' ');

    if (updates.length > 0) {
      setOrders((previous) => {
        let changed = false;
        const next = previous.map((order) => {
          const hit = updates.find((entry) => entry.orderId === order.orderId);
          if (!hit) return order;
          const update = hit.result.update;
          const sheetId = order.ordersSheetId || hit.ordersSheetId || '';
          const same =
            (update.deliveryStatus == null || order.deliveryStatus === update.deliveryStatus) &&
            (update.paymentStatus == null || order.paymentStatus === update.paymentStatus) &&
            (order.statusNote || '') === (update.statusNote || '') &&
            (order.statusUpdatedAt || '') === (update.statusUpdatedAt || '') &&
            (order.ordersSheetId || '') === sheetId &&
            (order.courierStep || '') === (update.courierStep || '') &&
            (order.trackingNumber || '') === (update.trackingNumber || '');
          if (same) return order;
          changed = true;
          const hired = order.trackingMode === 'api';
          return {
            ...order,
            ...update,
            ordersSheetId: sheetId || order.ordersSheetId,
            sheetBound: hired ? order.sheetBound : true,
          };
        });
        return changed ? next : previous;
      });
      updates.forEach(({ orderId, result }) => {
        setCurrentOrder((previous) =>
          previous?.orderId === orderId ? { ...previous, ...result.update } : previous
        );
      });
    }

    setTrackingSync({
      status: success ? 'online' : 'error',
      lastChecked: new Date(),
      error: success ? '' : (error || 'Live tracking is temporarily unavailable'),
    });
  }, [attachOwnSheet]);

  useEffect(() => {
    refreshTracking();
    const interval = setInterval(refreshTracking, TRACKING_POLL_MS);
    const onVisibility = () => {
      if (!document.hidden) refreshTracking();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshTracking]);

  useEffect(() => {
    if (activeTab === 'orders') refreshTracking();
  }, [activeTab, refreshTracking]);

  // ── Auth handlers ─────────────────────────────────────────────────────────
  const handleSignIn = (signedInUser) => {
    saveUser(signedInUser);
    setUser(signedInUser);
    setShowSignIn(false);
    showToast(t('toast.welcome', { name: signedInUser.name }));
    logActivity({
      actorEmail: signedInUser.email,
      actorName: signedInUser.name,
      actorPhone: signedInUser.phone,
      actorRole: signedInUser.role,
      eventType: 'user.sign_in',
      severity: 'info',
      summary: `${signedInUser.name || signedInUser.email || 'User'} signed in (${signedInUser.role || 'Shopper'})`,
    });
    if (isSheetOwner(signedInUser)) {
      dispatchBackendN8NEvent('user.account_saved', {
        name: signedInUser.name,
        phone: signedInUser.phone,
        email: signedInUser.email || '',
        role: signedInUser.role,
        active: signedInUser.active || 'Yes',
      });
    }
  };

  const openAdminPanel = () => {
    if (!isBusinessOwner(user)) {
      showToast(t('signin.adminDenied'));
      return;
    }
    setIsAdminOpen(true);
  };

  const handleSignOut = () => {
    clearSellerVerification().catch(() => {});
    signOut();
    setUser(null);
    setIsAdminOpen(false);
    setCheckoutView(null);
    setShowSignIn(false);
    setActiveTab('home');
    showToast(t('toast.signedOut'));
  };

  const handleContinueAsGuest = () => {
    setShowSignIn(false);
  };

  const handleTrackOrder = () => {
    setCheckoutView(null);
    setActiveTab('orders');
  };

  const handleFinishOrder = () => {
    setCheckoutView(null);
    setCurrentOrder(null);
    setActiveTab('home');
  };

  const totalCartNativeDisplay = useMemo(
    () => summarizeNativeTotals(cartItems, [], lang).formatted,
    [cartItems, lang]
  );

  // Keyboard navigation & scrolling on Mac/desktop (ArrowUp/ArrowDown/PageUp/PageDown/Home/End/Escape)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      const tag = target?.tagName;
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable);

      if (e.key === 'Escape') {
        if (selectedItem) { setSelectedItem(null); return; }
        if (isCartOpen) { setIsCartOpen(false); return; }
        if (isAdminOpen) { setIsAdminOpen(false); return; }
        if (showSignIn) { setShowSignIn(false); return; }
        return;
      }

      if (isTyping) return;

      const stepMap = {
        ArrowDown: 120,
        ArrowUp: -120,
        PageDown: Math.round(window.innerHeight * 0.8),
        PageUp: -Math.round(window.innerHeight * 0.8),
      };
      const isHome = e.key === 'Home';
      const isEnd = e.key === 'End';
      const isSpace = e.key === ' ' && tag !== 'BUTTON' && tag !== 'A' && target?.getAttribute?.('role') !== 'button';
      if (!(e.key in stepMap) && !isHome && !isEnd && !isSpace) return;

      const delta = isSpace
        ? (e.shiftKey ? -Math.round(window.innerHeight * 0.8) : Math.round(window.innerHeight * 0.8))
        : (stepMap[e.key] || 0);

      // Prefer active open overlay's scroll container, or Telegram Mini App scroll container
      const candidates = [
        '.admin-panel .n8n-console-body',
        '.signin-screen',
        '.bottom-sheet .sheet-scroll-body',
        '.cart-drawer .cart-items-body',
        '.checkout-screen .checkout-body',
        '.order-confirm-screen',
        'html[data-telegram-mini-app="true"] .screen-scroll-view',
      ];
      let scrollEl = null;
      for (const selector of candidates) {
        const el = document.querySelector(selector);
        if (el && el.scrollHeight > el.clientHeight + 4) {
          scrollEl = el;
          break;
        }
      }

      e.preventDefault();
      if (scrollEl) {
        if (isHome) scrollEl.scrollTo({ top: 0, behavior: 'smooth' });
        else if (isEnd) scrollEl.scrollTo({ top: scrollEl.scrollHeight, behavior: 'smooth' });
        else scrollEl.scrollBy({ top: delta, behavior: 'smooth' });
      } else {
        if (isHome) window.scrollTo({ top: 0, behavior: 'smooth' });
        else if (isEnd) window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
        else window.scrollBy({ top: delta, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedItem, isCartOpen, isAdminOpen, showSignIn]);

  // Native Telegram BackButton — closes overlays or returns to Home smoothly
  useEffect(() => {
    const hasOverlay = Boolean(isAdminOpen || showSignIn || checkoutView || isCartOpen || selectedItem || activeTab !== 'home');
    return syncTelegramBackButton(hasOverlay, () => {
      if (isAdminOpen) { setIsAdminOpen(false); return; }
      if (showSignIn) { setShowSignIn(false); return; }
      if (checkoutView) { setCheckoutView(null); return; }
      if (isCartOpen) { setIsCartOpen(false); return; }
      if (selectedItem) { setSelectedItem(null); return; }
      if (activeTab !== 'home') { setActiveTab('home'); }
    });
  }, [isAdminOpen, showSignIn, checkoutView, isCartOpen, selectedItem, activeTab]);

  // Native Telegram MainButton — Add to Bag on product detail, View Bag while browsing
  useEffect(() => {
    if (isAdminOpen || showSignIn || checkoutView || isCartOpen) {
      return syncTelegramMainButton({ visible: false });
    }
    if (selectedItem) {
      if (selectedItem.demoOnly) return syncTelegramMainButton({ visible: false });
      return syncTelegramMainButton({
        visible: true,
        text: `${t('item.addBag')} · ${formatItemPrice(selectedItem, lang)}`,
        onClick: () => {
          handleAddToCart(selectedItem, 1);
          setSelectedItem(null);
        },
      });
    }
    if (totalCartCount > 0 && (activeTab === 'home' || activeTab === 'saved')) {
      return syncTelegramMainButton({
        visible: true,
        text: `${t('nav.bag')} (${totalCartCount}) · ${totalCartNativeDisplay}`,
        onClick: () => setIsCartOpen(true),
      });
    }
    return syncTelegramMainButton({ visible: false });
  }, [isAdminOpen, showSignIn, checkoutView, isCartOpen, selectedItem, totalCartCount, totalCartNativeDisplay, activeTab, t, lang]);

  return (
    <DeviceFrame>
      <InAppBrowserBanner lang={lang} />
      <div className="screen-scroll-view">
        {/* Customer Header + Top Hamburger Navigation Drawer */}
        <MobileHeader
          searchQuery={searchQuery}
          setSearchQuery={(value) => { setSearchQuery(value); if (value.trim()) setActiveTab('home'); }}
          cartCount={totalCartCount}
          onOpenCart={() => setIsCartOpen(true)}
          favoritesCount={favorites.size}
          ordersCount={orders.length}
          activeTab={activeTab}
          onSelectTab={(tab) => { hapticSelection(); setShowSignIn(false); setCheckoutView(null); setActiveTab(tab); }}
          canOpenAdmin={isBusinessOwner(user)}
          onOpenAdminPanel={openAdminPanel}
          onStartSelling={() => { setSignInInitialTab('register'); setShowSignIn(true); }}
          user={user}
          onSignIn={() => { setSignInInitialTab('login'); setShowSignIn(true); }}
          onSignOut={handleSignOut}
        />

        {/* ── Sign-In overlay (inside phone screen) ── */}
        {showSignIn && (
          <SignInScreen
            initialTab={signInInitialTab}
            onSignIn={handleSignIn}
            onContinueAsGuest={handleContinueAsGuest}
          />
        )}

        {/* ── Checkout Flow (full-screen overlays inside device) ── */}
        {checkoutView === 'checkout' && (
          <CheckoutScreen
            cartItems={cartItems}
            user={user}
            onBack={() => setCheckoutView(null)}
            onConfirmOrder={handleOrderConfirmed}
          />
        )}

        {checkoutView === 'confirm' && currentOrder && (
          <OrderConfirmation
            order={currentOrder}
            onTrackOrder={handleTrackOrder}
            onContinueShopping={handleFinishOrder}
            onMarkPaymentSent={(orderId) => {
              const markedAt = new Date().toISOString();
              setOrders((previous) => previous.map((o) => (
                o.orderId === orderId ? { ...o, paymentStatus: 'Verifying', paymentMarkedAt: markedAt } : o
              )));
              setCurrentOrder((previous) => (
                previous?.orderId === orderId ? { ...previous, paymentStatus: 'Verifying', paymentMarkedAt: markedAt } : previous
              ));
              const matched = orders.find((o) => o.orderId === orderId) || currentOrder;
              dispatchBackendN8NEvent('order.payment_marked_sent', {
                orderId,
                buyerName: matched?.address?.name || user?.name || '',
                buyerPhone: matched?.address?.phone || user?.phone || '',
                buyerEmail: matched?.address?.email || user?.email || '',
                totalMmk: matched?.total || 0,
                paymentLabel: matched?.payment?.label || '',
              }).catch(() => {});
              showToast('Marked as Payment Sent (Verifying) — send your receipt to the seller to speed up delivery!');
              logActivity({
                actorEmail: matched?.address?.email || user?.email || '',
                actorName: matched?.address?.name || user?.name || '',
                actorPhone: matched?.address?.phone || user?.phone || '',
                actorRole: user?.role || 'Buyer',
                eventType: 'order.payment_marked_sent',
                severity: 'info',
                orderId,
                summary: `Buyer marked Order ${orderId} as Paid (Verifying)`,
              });
            }}
          />
        )}

        {/* Normal tab content — hidden during checkout flow */}
        {!checkoutView && (
          <>

        {activeTab === 'home' && (
          <div className="editorial-home">
            {!activeShopKey && !query && (
              <section className="trendy-studio-spotlight" aria-label={lang === 'my' ? 'Trendy ဖန်တီးမှုစတူဒီယို' : 'Trendy Creative Studio'}>
                <div className="trendy-studio-spotlight-head">
                  <img src="./story-thumbs/stars.webp" alt="" width="56" height="56" />
                  <div>
                    <span className="trendy-studio-badge">
                      {lang === 'my' ? '🛡️ ကလေးများအတွက် လုံခြုံ · ကြော်ငြာမပါ' : '🛡️ Kid-Safe · No Ads · Bilingual'}
                    </span>
                    <b>{lang === 'my' ? 'Trendy ဖန်တီးမှုစတူဒီယို' : 'Trendy Creative Studio'}</b>
                    <span>
                      {lang === 'my'
                        ? 'ပုံ ၇၉ · ပုံပြင် ၃၅ · မွေးနေ့ 30s ဗီဒီယို · AI အသံ'
                        : '79 Pictures · 35 Stories · 30s Birthday MP4 · Live AI Voice'}
                    </span>
                  </div>
                </div>
                <div className="trendy-studio-spotlight-links">
                  <a href={lang === 'my' ? './coloring/?paint=1&lang=my&theme=all-pictures&via=store' : './coloring/?paint=1&lang=en&theme=all-pictures&via=store'}>
                    {lang === 'my' ? '🎨 ဆေးခြယ်မယ်' : '🎨 Paint Live'}
                  </a>
                  <a href={lang === 'my' ? './coloring/?lang=my&via=store#books' : './coloring/?lang=en&via=store#books'}>
                    {lang === 'my' ? '📚 ပုံပြင်များ' : '📚 Storybooks'}
                  </a>
                  <a href="./birthday/">
                    {lang === 'my' ? '🎂 မွေးနေ့ဗီဒီယို' : '🎂 Birthday Video'}
                  </a>
                </div>
              </section>
            )}
            {activeShopKey && (() => {
              const prof = getSellerProfile(activeShopKey);
              const shopItems = storefrontItems;
              const shopTitle = prof.shopName || activeShopLabel || shopItems[0]?.ownerName || activeShopKey;
              const shopCurrencies = new Set(shopItems.map((it) => getItemNativePricing(it).currency));
              const cheapestShopItem = shopCurrencies.size === 1 && shopItems.length
                ? shopItems.reduce((min, it) => (
                    getItemNativePricing(it).amount < getItemNativePricing(min).amount ? it : min
                  ), shopItems[0])
                : null;
              const contacts = sellerContactLinks(prof);
              const shareUrl = buildShopShareUrl(activeShopKey, shopTitle);
              const initial = String(shopTitle || 'S').trim().charAt(0).toUpperCase();
              return (
                <div
                  style={{
                    margin: '12px 14px 14px',
                    padding: '16px',
                    borderRadius: 18,
                    background: '#ffffff',
                    border: '1.5px solid rgba(28,25,23,0.1)',
                    boxShadow: '0 8px 24px rgba(28,25,23,0.06)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 14,
                          background: '#1c1917',
                          color: '#d9f99d',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.2rem',
                          fontWeight: 800,
                          flexShrink: 0,
                        }}
                      >
                        {initial}
                      </div>
                      <div>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.67rem', fontWeight: 800, color: '#047857', background: '#ecfdf5', padding: '2px 8px', borderRadius: 999, marginBottom: 4 }}>
                          <Store size={11} />
                          <span>Seller Profile</span>
                        </div>
                        <div style={{ fontSize: '1.12rem', fontWeight: 800, color: '#1c1917', lineHeight: 1.2 }}>{shopTitle}</div>
                        <div style={{ fontSize: '0.74rem', color: '#57534e', marginTop: 3 }}>
                          {shopItems.length} product{shopItems.length === 1 ? '' : 's'}
                          {cheapestShopItem && getItemNativePricing(cheapestShopItem).amount > 0
                            ? ` · Starting from ${formatItemPrice(cheapestShopItem, lang)}`
                            : ''}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(shareUrl).catch(() => {});
                          showToast(`Copied ${shopTitle} profile link!`);
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '6px 11px',
                          borderRadius: 999,
                          border: 'none',
                          background: '#1c1917',
                          color: '#f6f3ee',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <Share2 size={12} />
                        <span>Share Profile</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveShopKey('');
                          setActiveShopLabel('');
                          try {
                            const clean = new URL(window.location.href);
                            clean.searchParams.delete('shop');
                            clean.searchParams.delete('name');
                            window.history.replaceState({}, '', clean.toString());
                          } catch { /* ignore */ }
                        }}
                        style={{
                          padding: '6px 11px',
                          borderRadius: 999,
                          border: '1px solid rgba(28,25,23,0.16)',
                          background: '#f6f3ee',
                          color: '#44403c',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        ← Trendy Marketplace
                      </button>
                    </div>
                  </div>
                  {prof.note && (
                    <div style={{ marginTop: 10, fontSize: '0.76rem', color: '#44403c', lineHeight: 1.45 }}>
                      {prof.note}
                    </div>
                  )}
                  {contacts.length > 0 && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                      {contacts.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            if (c.display) navigator.clipboard?.writeText(c.display).catch(() => {});
                            openExternalUrl(c.url);
                          }}
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            padding: '5px 11px',
                            borderRadius: 999,
                            border: 'none',
                            background: c.color,
                            color: '#ffffff',
                            cursor: 'pointer',
                          }}
                        >
                          {c.label}{c.display ? ` · ${c.display}` : ''} ↗
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
            {!activeShopKey && (
              <UnifiedControlBar
                categories={CATEGORIES}
                activeCategory={activeCategory}
                onSelectCategory={setActiveCategory}
                sortBy={sortBy}
                setSortBy={setSortBy}
                counts={categoryCounts}
              >
                <div className="store-filters" role="group" aria-label="Storefront filters">
                  <select
                    aria-label="Filter by country"
                    value={countryFilter}
                    onChange={(e) => setCountryFilter(e.target.value)}
                    className={countryFilter !== 'all' ? 'is-filtered' : ''}
                  >
                    {LOCATION_FILTER_OPTIONS.map((opt) => {
                      const count = opt.id === 'all'
                        ? storefrontItems.length
                        : storefrontItems.filter((it) => itemMatchesCountryFilter(it, opt.id)).length;
                      return (
                        <option key={opt.id} value={opt.id}>
                          {opt.flag} {t(opt.labelKey)} ({count})
                        </option>
                      );
                    })}
                  </select>

                  <select
                    aria-label="Filter by listing type"
                    value={marketFilter}
                    onChange={(e) => setMarketFilter(e.target.value)}
                    className={marketFilter !== 'all' ? 'is-filtered' : ''}
                  >
                    <option value="all">{t('mkt.all')}</option>
                    <option value="secondhand">♻️ {t('mkt.secondhand')}</option>
                    <option value="collect">📍 {t('mkt.collect')}</option>
                    <option value="digital">⚡ {t('mkt.digital')}</option>
                    <option value="services">💼 {t('mkt.services')}</option>
                  </select>

                  {(countryFilter !== 'all' || marketFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => { setCountryFilter('all'); setMarketFilter('all'); }}
                      aria-label={t('home.clearSearch')}
                      title={t('home.clearSearch')}
                      style={{
                        flexShrink: 0,
                        padding: '6px 10px',
                        borderRadius: 999,
                        border: '1px solid rgba(28,25,23,0.14)',
                        background: '#1c1917',
                        color: '#f6f3ee',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </UnifiedControlBar>
            )}

            <div className="section-headline">
              <span className="section-title">
                {activeShopKey
                  ? `${getSellerProfile(activeShopKey).shopName || activeShopLabel || 'Seller'} Items (${filteredItems.length})`
                  : isSearching
                    ? <>{t(semantic.matches?.length ? 'home.similarResultsFor' : 'home.resultsFor')} <em className="section-query">“{searchQuery.trim()}”</em></>
                    : activeCategory === 'all' ? t('home.featured') : t(`cat.${activeCategory}`)}
              </span>
              {!activeShopKey && (
                <span className="count-tag">
                  {filteredItems.length} {t('home.items')}
                </span>
              )}
            </div>

            {semantic.pending ? (
              <div className="search-empty" role="status">{t('home.searchingSimilar')}</div>
            ) : filteredItems.length === 0 && activeShopKey ? (
              <div className="search-empty">
                <div className="search-empty-icon"><Store size={26} /></div>
                <div className="search-empty-title">No public items listed in this seller profile yet</div>
                <div className="search-empty-sub">Contact the seller directly above for their latest stock and prices.</div>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="search-empty">
                <div className="search-empty-icon"><SearchX size={26} /></div>
                <div className="search-empty-title">{t('home.emptyTitle', { query: searchQuery.trim() || t('home.thisFilter') })}</div>
                <div className="search-empty-sub">{t('home.emptySub')}</div>
                <div className="search-empty-chips">
                  {CATEGORIES.filter(c => c.id !== 'all').map(c => (
                    <button key={c.id} className="search-empty-chip" onClick={() => { setSearchQuery(''); setActiveCategory(c.id); }}>
                      {t(`cat.${c.id}`)}
                    </button>
                  ))}
                </div>
                <button className="search-empty-reset" onClick={() => { setSearchQuery(''); setActiveCategory('all'); setMarketFilter('all'); setCountryFilter('all'); }}>
                  {t('home.clearSearch')}
                </button>
              </div>
            ) : (
              <div className="items-grid-container">
                {filteredItems.map((item, idx) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    index={idx}
                    {...productPromotion(item)}
                    onSelect={handleSelectItem}
                    onQuickAdd={(i) => handleAddToCart(i, 1)}
                    isFavorite={favorites.has(item.id)}
                    onToggleFavorite={handleToggleFavorite}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {viewingPromotions && (
          <PromotionArea
            campaign={promotion}
            feed={activeShopKey ? promotionFeed : currentPublishedFeed}
            onSelectItem={handleSelectItem}
            flashSeed={flashSeed}
          />
        )}

        {/* Tab 2: Explore View */}
        {activeTab === 'trending' && (
          <div style={{ paddingTop: 2 }}>
            <div className="section-headline" style={{ paddingBottom: 4 }}>
              <span className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <TrendingUp size={16} color="#818cf8" />
                <span>{t('explore.title')}</span>
              </span>
              <span className="count-tag live-tag"><span className="live-dot" />{t('explore.ranked')}</span>
            </div>

            {/* Podium — top 3 as a horizontal rail */}
            <div className="trend-rail">
              {trendingItems.slice(0, 3).map((item, idx) => (
                <button key={item.id} className={`trend-rail-card rank-${idx + 1}`} onClick={() => handleSelectItem(item)}>
                  <img src={item.image} alt="" className="trend-rail-img" />
                  <div className="trend-rail-scrim" />
                  <span className="trend-rail-rank">{idx + 1}</span>
                  <div className="trend-rail-info">
                    <div className="trend-rail-name">{item.name}</div>
                    <div className="trend-rail-meta">★ {item.rating} · {item.reviews_count} {t('explore.reviews')}</div>
                  </div>
                </button>
              ))}
            </div>

            <div className="section-headline" style={{ paddingTop: 10 }}>
              <span className="section-title">{t('explore.board')}</span>
              <span className="count-tag">{trendingItems.length} {t('home.items')}</span>
            </div>

            <div className="items-grid-container">
              {trendingItems.map((item, idx) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  index={idx}
                  rank={idx + 1}
                  {...productPromotion(item)}
                  onSelect={handleSelectItem}
                  onQuickAdd={(i) => handleAddToCart(i, 1)}
                  isFavorite={favorites.has(item.id)}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Saved Items (Wishlist) */}
        {activeTab === 'saved' && (
          <div style={{ padding: '16px' }}>
            <div className="section-headline" style={{ padding: '0 0 14px 0' }}>
              <span className="section-title">{t('saved.title', { count: favoriteItems.length })}</span>
            </div>

            {favoriteItems.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b' }}>
                <Heart size={44} style={{ margin: '0 auto 12px auto', opacity: 0.35 }} />
                <h4 style={{ color: '#fff', fontSize: '1.05rem', marginBottom: 4 }}>{t('saved.empty')}</h4>
                <p style={{ fontSize: '0.82rem' }}>{t('saved.hint')}</p>
              </div>
            ) : (
              <div className="items-grid-container" style={{ padding: 0 }}>
                {favoriteItems.map((item, idx) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    index={idx}
                    {...productPromotion(item)}
                    onSelect={handleSelectItem}
                    onQuickAdd={(i) => handleAddToCart(i, 1)}
                    isFavorite={true}
                    onToggleFavorite={handleToggleFavorite}
                  />
                ))}
              </div>
            )}
          </div>
        )}

            {/* Tab 4: Orders Tracking */}
            {activeTab === 'orders' && (
              <OrdersTab
                orders={orders}
                catalog={items}
                trackingSync={trackingSync}
                onRefreshTracking={refreshTracking}
                canManageShipping={isBusinessOwner(user)}
                onMarkPaymentSent={(orderId) => {
                  const markedAt = new Date().toISOString();
                  setOrders((previous) => previous.map((o) => (
                    o.orderId === orderId ? { ...o, paymentStatus: 'Verifying', paymentMarkedAt: markedAt } : o
                  )));
                  const matched = orders.find((o) => o.orderId === orderId);
                  dispatchBackendN8NEvent('order.payment_marked_sent', {
                    orderId,
                    buyerName: matched?.address?.name || user?.name || '',
                    buyerPhone: matched?.address?.phone || user?.phone || '',
                    buyerEmail: matched?.address?.email || user?.email || '',
                    totalMmk: matched?.total || 0,
                    paymentLabel: matched?.payment?.label || '',
                  }).catch(() => {});
                  showToast('Marked as Payment Sent (Verifying) — send your receipt to the seller to speed up delivery!');
                }}
                onCancelOrder={async (order) => {
                  const cancelledAt = new Date().toISOString();
                  const cancelPatch = {
                    courierStep: 'cancelled',
                    deliveryStatus: 'Cancelled',
                    paymentStatus: 'Cancelled',
                    statusNote: 'Cancelled by buyer before payment',
                    statusUpdatedAt: cancelledAt,
                  };
                  setOrders((previous) => previous.map((o) => (
                    o.orderId === order.orderId ? { ...o, ...cancelPatch } : o
                  )));
                  setCurrentOrder((previous) => (
                    previous?.orderId === order.orderId ? { ...previous, ...cancelPatch } : previous
                  ));
                  reportCourierStep(order, { current: 'cancelled' }).catch(() => {});
                  dispatchBackendN8NEvent('order.cancelled', {
                    orderId: order.orderId,
                    cancelledBy: 'buyer',
                    buyerName: order?.address?.name || user?.name || '',
                    buyerPhone: order?.address?.phone || user?.phone || '',
                    reason: 'Cancelled by buyer before payment',
                  }).catch(() => {});
                  showToast(`Order ${order.orderId} cancelled.`);
                  logActivity({
                    actorEmail: order?.address?.email || user?.email || '',
                    actorName: order?.address?.name || user?.name || '',
                    actorPhone: order?.address?.phone || user?.phone || '',
                    actorRole: user?.role || 'Buyer',
                    eventType: 'order.cancelled',
                    severity: 'warning',
                    orderId: order.orderId,
                    summary: `Buyer cancelled unpaid Order ${order.orderId}`,
                    detail: 'Cancelled before payment/delivery',
                  });
                }}
                onChooseHandoff={(order, handoff) => {
                  const statusNote = handoff === 'dropoff'
                    ? t('handoff.dropoffHint', { courier: order.courierName || order.delivery?.label || '' })
                    : t('handoff.pickupHint', { courier: order.courierName || order.delivery?.label || '' });
                  setOrders((previous) => previous.map((item) => (
                    item.orderId === order.orderId ? { ...item, handoff, statusNote } : item
                  )));
                }}
                onMarkHandoff={async (order) => {
                  const reported = await reportCourierStep(order, { current: 'pickup', viewer: user });
                  if (!reported.success) return;
                  const statusNote = t('handoff.withCourier', { courier: order.courierName || order.delivery?.label || '' });
                  setOrders((previous) => previous.map((item) => (
                    item.orderId === order.orderId ? { ...item, ...reported.update, statusNote } : item
                  )));
                }}
                onSaveTrackingNumber={async (order, trackingNumber) => {
                  const reported = await reportCourierPickup(order, trackingNumber, user);
                  if (!reported.success) return;
                  setOrders((previous) => previous.map((item) => (
                    item.orderId === order.orderId ? { ...item, ...reported.update } : item
                  )));
                  setCurrentOrder((previous) => (
                    previous?.orderId === order.orderId ? { ...previous, ...reported.update } : previous
                  ));
                }}
                sheetOwner={canReviseBackend(user)}
              />
            )}

            {/* Tab 5: Bag (Cart tab) */}
            {activeTab === 'bag' && (
              <div style={{ padding: '16px' }}>
                <div className="section-headline" style={{ padding: '0 0 14px 0' }}>
                  <span className="section-title">{t('bag.title')}</span>
                  <span style={{ fontSize: '0.75rem', color: '#06b6d4' }}>{totalCartCount} {t('home.items')}</span>
                </div>

                {cartItems.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b' }}>
                    <PackageCheck size={44} style={{ margin: '0 auto 12px auto', opacity: 0.35 }} />
                    <h4 style={{ color: '#fff', fontSize: '1.05rem', marginBottom: 4 }}>{t('bag.empty')}</h4>
                    <button className="hero-cta-btn" style={{ marginTop: 12 }} onClick={() => setActiveTab('home')}>
                      {t('bag.start')}
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {cartItems.map((item) => (
                      <BagItemRow
                        key={item.id}
                        item={item}
                        catalog={items}
                        onUpdateQuantity={handleUpdateCartQuantity}
                        onRemoveItem={handleRemoveFromCart}
                      />
                    ))}
                    <button className="checkout-n8n-btn" style={{ marginTop: 14 }} onClick={handleGoToCheckout}>
                      <span>{t('bag.checkout', { total: totalCartNativeDisplay })}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        <footer
          style={{
            marginTop: 24,
            padding: '16px 14px 86px',
            borderTop: '1px solid rgba(28,25,23,0.08)',
            fontSize: '0.7rem',
            color: '#78716c',
            lineHeight: 1.5,
          }}
        >
          <strong style={{ color: '#44403c' }}>{t('disclaimer.title')}:</strong> {t('disclaimer.body')}
        </footer>
      </div>

      {/* Item Detail Sheet with Multi-Photo Gallery & Variants */}
      {selectedItem && (
        <ItemDetailSheet
          key={selectedItem.id}
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onAddToCart={handleAddToCart}
          isFavorite={favorites.has(selectedItem.id)}
          onToggleFavorite={handleToggleFavorite}
          onVisitSellerShop={(clickedItem) => {
            const emailKey = String(clickedItem?.ownerEmail || '').trim().toLowerCase();
            const phoneDigits = String(clickedItem?.ownerPhone || '').replace(/\D/g, '');
            const ownerKey = emailKey || (phoneDigits ? `phone:${phoneDigits}` : '');
            if (!ownerKey) return;
            setSelectedItem(null);
            setShowSignIn(false);
            setCheckoutView(null);
            setActiveTab('home');
            setActiveShopKey(ownerKey);
            setActiveShopLabel(clickedItem?.ownerName || '');
            try {
              const nextUrl = new URL(window.location.href);
              nextUrl.searchParams.delete('item');
              nextUrl.searchParams.set('shop', ownerKey);
              if (clickedItem?.ownerName) nextUrl.searchParams.set('name', String(clickedItem.ownerName).slice(0, 60));
              window.history.replaceState({}, '', nextUrl.toString());
            } catch { /* ignore */ }
          }}
          onShowToast={showToast}
        />
      )}

      {/* Cart Drawer — now with onGoToCheckout */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cartItems}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveFromCart}
        onClearCart={() => setCartItems([])}
        onShowToast={showToast}
        onGoToCheckout={handleGoToCheckout}
        user={user}
        catalog={items}
        onSignIn={() => { setSignInInitialTab('login'); setShowSignIn(true); }}
        onSignOut={handleSignOut}
      />

      {/* Dedicated Admin Panel & Front Editor */}
      <AdminPanelModal
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        items={items}
        onUpdateItems={setItems}
        onShowToast={showToast}
        user={user}
        onSignOut={handleSignOut}
      />

      {/* Customer Support Bot (Storefront — strictly website-only, no links/PNGs/large text) */}
      {!isAdminOpen && !checkoutView && (
        <FloatingCustomerBot
          userName={user?.name || ''}
          catalogItems={storefrontItems}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="toast-floating-container">
          <div className="toast-pill">
            <CheckCircle size={16} color="#10b981" />
            <span>{toast}</span>
          </div>
        </div>
      )}
    </DeviceFrame>
  );
}
