import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  X,
  Settings,
  Image as ImageIcon,
  Save,
  Plus,
  Trash2,
  Radio,
  Send,
  Upload,
  CheckCircle2,
  RefreshCw,
  Sliders,
  Layers,
  Code2,
  Banknote,
  Eye,
  EyeOff,
  Star,
  ChevronUp,
  ChevronDown,
  Users,
  LogOut,
  Video,
  Truck,
  FileSpreadsheet,
  Download,
  Bot,
  Share2,
  Activity,
  Copy,
  Printer
} from 'lucide-react';
import { saveStoredItems, resetCatalogToDefault, generateUniqueId, CATEGORIES } from '../services/api';
import {
  compressImageFile,
  blobToShareableDataUrl,
  saveCatalogImage,
  rekeyCatalogImage,
  isUploadedImageRef,
  saveCatalogVideo,
  rekeyCatalogVideo,
  isUploadedVideoRef,
  toShareableImageSrc,
} from '../services/catalogImages';
import {
  getBackendN8NConfig,
  saveBackendN8NConfig,
  getBackendLogs,
  clearBackendLogs,
  dispatchBackendN8NEvent,
  listSheetUsers,
  saveSheetUser,
  deleteSheetUser,
  listCourierShipments,
  updateCourierShipmentAdmin,
  syncSellerCatalogRemote
} from '../services/n8nService';
import { courierTrailUrl, courierPortalUrl } from '../services/courierOptions';
import { openExternalUrl } from '../services/telegramMiniApp';
import {
  buildCsvTemplate,
  exportItemsToCsv,
  downloadCsvFile,
  parseBulkCatalogCsv,
  REQUIRED_CSV_COLUMNS,
  SUPPORTED_CSV_CURRENCIES,
  ALLOWED_CATEGORY_SLUGS,
  MAX_BULK_ITEMS,
} from '../services/bulkImport';
import { SellerSupportBotPanel } from './SupportBotWidget';
import { OrderSlipModal } from './OrderSlipModal';
import {
  getSellerProfile,
  syncSaveSellerProfile,
  sellerKeyFromUser,
  itemBelongsToSellerKey,
  buyerContactLinks,
  buildShopShareUrl,
  buildSocialShareLinks,
  compressQrImageFile,
} from '../services/sellerProfiles';
import { getActivityLogs, clearActivityLogs, logActivity, isIssueEntry } from '../services/activityLog';
import { uploadProductMediaToSupabase } from '../services/supabaseClient';
import { requiresSellerVerification } from '../services/sellerVerification';
import { SellerVerificationPanel } from './SellerVerificationPanel';
import { getPaymentSettings, savePaymentSettings } from '../services/paymentSettings';
import {
  accountVisibleTo,
  canReviseBackend,
  digitsOnly,
  isOwnAccount,
  isSheetOwner,
  listStaffAccounts,
  registerStaffAccount,
  removeStaffAccount,
  ROLE_KEEPER,
  ROLE_OWNER,
} from '../services/roles';
import {
  formatItemPrice,
  formatNativeMoney,
  getItemNativePricing,
  normalizeCurrencyCode,
  normalizeLocalizedDigits,
  AUD_TO_MMK,
  THB_TO_MMK,
  USD_TO_MMK,
} from '../services/currency';
import { SELLER_LOCATION_COUNTRIES, resolveItemLocation } from '../services/locations';

const ADMIN_CURRENCY_RATES = {
  AUD: { rate: AUD_TO_MMK, label: 'AUD (A$)', step: 'any' },
  THB: { rate: THB_TO_MMK, label: 'THB (฿)', step: 'any' },
  USD: { rate: USD_TO_MMK, label: 'USD ($)', step: 'any' },
  MMK: { rate: 1, label: 'MMK (Ks)', step: '500' },
};

function inputCurrencyToMmk(val, ccy) {
  const n = parseFloat(normalizeLocalizedDigits(val));
  if (!Number.isFinite(n) || n <= 0) return 0;
  const rate = ADMIN_CURRENCY_RATES[ccy]?.rate || 1;
  return Math.round(n * rate);
}

function sanitizeDecimalInput(raw) {
  const normalized = normalizeLocalizedDigits(raw).replace(/[^0-9.]/g, '');
  const dot = normalized.indexOf('.');
  if (dot === -1) return normalized;
  return `${normalized.slice(0, dot + 1)}${normalized.slice(dot + 1).replace(/\./g, '')}`;
}

function sanitizeIntInput(raw) {
  return normalizeLocalizedDigits(raw).replace(/\D/g, '');
}

const STORE_CATEGORIES = CATEGORIES.filter((c) => c.id !== 'all');
const categoryNameFor = (slug) => STORE_CATEGORIES.find((c) => c.id === slug)?.name || 'Audio Tech';

const REMOTE_SERVICE_PRESETS = [
  { id: 'it', label: '💻 IT & Software Job / Tech Support', title: 'Remote IT & Software Support', badge: 'Remote IT' },
  { id: 'lawyer', label: '⚖️ Lawyer / Legal & Visa Advice', title: 'Online Legal & Visa Consultation', badge: 'Legal Advice' },
  { id: 'accounting', label: '📊 Accounting & Tax Help', title: 'Remote Bookkeeping & Tax Help', badge: 'Accounting' },
  { id: 'design', label: '🎨 Graphic Design & Video', title: 'Remote Design & Video Editing', badge: 'Design' },
  { id: 'tutor', label: '📚 Online Tutoring & Languages', title: '1-on-1 Online Tutoring Session', badge: 'Tutoring' },
  { id: 'translate', label: '🌐 Translation & Documents', title: 'Document & Certified Translation', badge: 'Translation' },
  { id: 'wellness', label: '🩺 Wellness & Coaching', title: 'Online Personal Coaching Session', badge: 'Coaching' },
  { id: 'custom', label: '✨ Custom Remote Service', title: '', badge: 'Remote Service' },
];

function RemoteServicePresetBar({ item, onPickPreset }) {
  if (item?.type !== 'service') return null;
  return (
    <div style={{ padding: '10px 12px', borderRadius: 12, background: '#f5f3ff', border: '1px solid #ddd6fe', marginBottom: 12 }}>
      <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#4c1d95', marginBottom: 6 }}>
        💼 Specialty Quick Suggestions (Tap to fill — or customize any title below)
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {REMOTE_SERVICE_PRESETS.map((preset) => {
          const active = item.badge === preset.badge;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onPickPreset(preset)}
              style={{
                padding: '5px 10px',
                borderRadius: 999,
                border: active ? '1px solid #5b21b6' : '1px solid rgba(91,33,182,0.2)',
                background: active ? '#5b21b6' : '#ffffff',
                color: active ? '#ffffff' : '#4c1d95',
                fontSize: '0.7rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const emptyNewItem = () => ({
  name: '',
  category_slug: 'hardware',
  category_name: 'Audio Tech',
  type: 'physical',
  condition: 'new',
  localCollect: false,
  pickupArea: '',
  locationCountry: 'Australia',
  locationCity: '',
  price: 0,
  sourceCurrency: 'AUD',
  sourcePrice: '',
  sourceOriginalPrice: '',
  original_price: '',
  stock: 20,
  badge: 'Trending Now',
  badge_type: 'accent',
  image: 'images/headset.jpg',
  imageKey: null,
  video: '',
  videoKey: null,
  videoDurationSec: 10,
  draftId: null,
  visible: true,
  featured: false,
  demoOnly: false,
  description: '',
  specs: { Warranty: '2 Years International', Delivery: 'Nationwide Myanmar' }
});

const PRESET_PHOTOS = [
  { label: 'Cyber ANC Headset', url: 'images/headset.jpg' },
  { label: 'Nebula Genesis Key', url: 'images/keypass.jpg' },
  { label: 'Chronos Smart Watch', url: 'images/smartwatch.jpg' },
  { label: 'Aetherial AI Orb', url: 'images/orb.jpg' },
  { label: 'Futuristic Cyber Drone', url: 'https://images.unsplash.com/photo-1508614589041-895b88991e3e?w=600&auto=format&fit=crop&q=80' },
  { label: 'Cyberpunk Neon Sneakers', url: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?w=600&auto=format&fit=crop&q=80' },
  { label: 'Minimalist Tech Backpack', url: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&auto=format&fit=crop&q=80' }
];

export function AdminPanelModal({
  isOpen,
  onClose,
  items,
  onUpdateItems,
  onShowToast,
  user,
  onSignOut,
}) {
  const [activeAdminTab, setActiveAdminTab] = useState('editor'); // 'editor' | 'add' | 'payment' | 'users' | 'n8n'
  const [editingItem, setEditingItem] = useState(null);
  const [catalogScope, setCatalogScope] = useState('mine'); // 'mine' | 'others' (primary owner only)
  const [n8nConfig, setN8nConfig] = useState(getBackendN8NConfig());
  const [logs, setLogs] = useState(getBackendLogs());
  const [selectedLog, setSelectedLog] = useState(null);
  const [isTestingN8N, setIsTestingN8N] = useState(false);
  const [paymentSettings, setPaymentSettings] = useState(getPaymentSettings());
  const [paymentSaved, setPaymentSaved] = useState(false);
  const [sellerProfile, setSellerProfile] = useState(() => getSellerProfile(sellerKeyFromUser(user)));
  const [sellerProfileSaved, setSellerProfileSaved] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);

  const [newItem, setNewItem] = useState(emptyNewItem);
  const [sheetUsers, setSheetUsers] = useState([]);
  const [usersFromSheet, setUsersFromSheet] = useState(false);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersNote, setUsersNote] = useState('');
  const [shipments, setShipments] = useState([]);
  const [shipmentsLoading, setShipmentsLoading] = useState(false);
  const [shipmentsNote, setShipmentsNote] = useState('');
  const [dispatchDrafts, setDispatchDrafts] = useState({});
  const [dispatchQuery, setDispatchQuery] = useState('');
  const [dispatchFilter, setDispatchFilter] = useState('all');
  const [slipSource, setSlipSource] = useState(null);
  const [cancelConfirmOrderId, setCancelConfirmOrderId] = useState('');
  const [activityLogs, setActivityLogs] = useState(() => getActivityLogs());
  const [activityQuery, setActivityQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState('all');
  const [activityVisibleCount, setActivityVisibleCount] = useState(15);
  const [bulkCsvText, setBulkCsvText] = useState('');
  const [bulkPreview, setBulkPreview] = useState({ items: [], errors: [] });
  const [bulkQueuedPhotos, setBulkQueuedPhotos] = useState([]);
  const [bulkUploadingPhotos, setBulkUploadingPhotos] = useState(false);
  const [manualDispatch, setManualDispatch] = useState({ orderId: '', current: 'transit', trackingNumber: '' });
  const [newAccount, setNewAccount] = useState({
    name: '',
    phone: '',
    email: '',
    role: ROLE_KEEPER,
    active: 'Yes',
  });

  const isPrimaryOwner = isSheetOwner(user);
  const myOwnerKey = sellerKeyFromUser(user);

  const belongsToCurrentAccount = useCallback((item) => {
    if (!item) return false;
    if (itemBelongsToSellerKey(item, myOwnerKey)) return true;
    if (isPrimaryOwner) {
      const ownerNameClean = String(item.ownerName || '').trim().toLowerCase();
      const userNameClean = String(user?.name || '').trim().toLowerCase();
      const noExplicitOwner = !item.ownerEmail && !item.ownerPhone;
      const officialName = !ownerNameClean || ownerNameClean === 'trendy official store' || (userNameClean && ownerNameClean === userNameClean);
      if (noExplicitOwner && officialName) return true;
    }
    return false;
  }, [isPrimaryOwner, myOwnerKey, user?.name]);

  const myOwnItems = useMemo(
    () => (items || []).filter(belongsToCurrentAccount),
    [items, belongsToCurrentAccount]
  );

  const otherSellerItems = useMemo(
    () => (isPrimaryOwner ? (items || []).filter((it) => !belongsToCurrentAccount(it)) : []),
    [items, isPrimaryOwner, belongsToCurrentAccount]
  );

  const displayedCatalogItems = useMemo(
    () => (isPrimaryOwner && catalogScope === 'others' ? otherSellerItems : myOwnItems),
    [isPrimaryOwner, catalogScope, myOwnItems, otherSellerItems]
  );

  const loadSheetUsers = async () => {
    setUsersLoading(true);
    setUsersNote('');
    const listed = await listSheetUsers(user);
    const hideOwner = (rows) => (rows || []).filter((account) => accountVisibleTo(user, account));
    if (!listed.connected) {
      setUsersFromSheet(false);
      setSheetUsers(hideOwner(listStaffAccounts()));
      setUsersNote('The Users sheet is not connected. These accounts cannot be deleted until the sheet accepts the change.');
      setUsersLoading(false);
      return;
    }
    setUsersFromSheet(true);
    setSheetUsers(hideOwner(listed.users));
    setUsersLoading(false);
  };

  useEffect(() => {
    if (!isOpen || activeAdminTab !== 'users') return;
    loadSheetUsers();
  }, [isOpen, activeAdminTab]);

  const loadShipments = async () => {
    setShipmentsLoading(true);
    setShipmentsNote('');
    const res = await listCourierShipments(user);
    setShipmentsLoading(false);
    if (!res.ok) {
      setShipmentsNote(res.error || 'Could not load courier shipments.');
      return;
    }
    setShipments(res.shipments);
    setDispatchDrafts({});
  };

  useEffect(() => {
    if (!isOpen || activeAdminTab !== 'editor') return;
    syncMyCatalogToCloud(items, { silent: true }).catch(() => {});
  }, [isOpen, activeAdminTab]);

  useEffect(() => {
    if (!isOpen || activeAdminTab !== 'dispatch') return;
    loadShipments();
  }, [isOpen, activeAdminTab]);

  const handleDispatchUpdate = async ({ orderId, current, trackingNumber }) => {
    const cleanId = String(orderId || '').trim();
    if (!cleanId) {
      onShowToast('Enter an Order ID (e.g. TRN-123456).');
      return;
    }
    setShipmentsLoading(true);
    setShipmentsNote('');
    const res = await updateCourierShipmentAdmin({
      orderId: cleanId,
      current,
      trackingNumber,
      viewer: user,
    });
    setShipmentsLoading(false);
    if (!res.ok) {
      setShipmentsNote(res.error || 'Could not update shipment.');
      onShowToast(res.error || 'Could not update shipment.');
      logActivity({
        actorEmail: user?.email,
        actorName: user?.name,
        actorPhone: user?.phone,
        actorRole: user?.role,
        eventType: 'dispatch.update_failed',
        severity: 'error',
        orderId: cleanId,
        summary: `Dispatch update failed for ${cleanId}`,
        detail: res.error || 'Could not update shipment',
      });
      return;
    }
    logActivity({
      actorEmail: user?.email,
      actorName: user?.name,
      actorPhone: user?.phone,
      actorRole: user?.role,
      eventType: current === 'cancelled' ? 'order.cancelled' : 'dispatch.updated',
      severity: current === 'cancelled' ? 'warning' : 'success',
      orderId: cleanId,
      summary: `Seller updated ${cleanId} → ${current}${trackingNumber ? ` (#${trackingNumber})` : ''}`,
    });
    if (res.shipment) {
      setShipments((prev) => prev.map((row) => (row.orderId === cleanId ? { ...row, ...res.shipment } : row)));
    }
    setDispatchDrafts((prev) => {
      const next = { ...prev };
      delete next[cleanId];
      return next;
    });
    onShowToast(`✓ Updated ${cleanId} to ${res.shipment?.current || current} — buyer tracking is live!`);
    await loadShipments();
  };

  useEffect(() => {
    if (!displayedCatalogItems.length) {
      setEditingItem(null);
      return;
    }
    setEditingItem((prev) => {
      if (!prev || !displayedCatalogItems.some((item) => item.id === prev.id)) return displayedCatalogItems[0];
      return prev;
    });
  }, [displayedCatalogItems]);

  useEffect(() => {
    const handleLogAdded = () => setLogs(getBackendLogs());
    const handleActivityAdded = () => setActivityLogs(getActivityLogs());
    window.addEventListener('trendy-n8n-log-added', handleLogAdded);
    window.addEventListener('trendy-activity-log-updated', handleActivityAdded);
    return () => {
      window.removeEventListener('trendy-n8n-log-added', handleLogAdded);
      window.removeEventListener('trendy-activity-log-updated', handleActivityAdded);
    };
  }, []);

  if (!isOpen) return null;

  const syncMyCatalogToCloud = async (catalogItems, { silent = true } = {}) => {
    const myKey = sellerKeyFromUser(user);
    if (!myKey) return false;
    const mine = (catalogItems || []).filter((it) => itemBelongsToSellerKey(it, myKey));
    try {
      const prepared = await Promise.all(
        mine.map(async (it) => {
          const shareImg = await toShareableImageSrc(it.image, it.imageKey);
          const pricing = getItemNativePricing(it);
          const loc = resolveItemLocation(it);
          const rawSpecs = (it.specs && typeof it.specs === 'object' && !Array.isArray(it.specs)) ? it.specs : {};
          return {
            ...it,
            image: shareImg,
            photos: [shareImg],
            sourceCurrency: pricing.currency,
            sourcePrice: pricing.amount,
            sourceOriginalPrice: pricing.originalAmount,
            locationCountry: loc.country,
            locationCity: loc.city,
            demoOnly: Boolean(it.demoOnly),
            specs: {
              ...rawSpecs,
              _pricing: {
                currency: pricing.currency,
                price: pricing.amount,
                ...(pricing.originalAmount != null ? { originalPrice: pricing.originalAmount } : {}),
              },
              _location: {
                country: loc.country,
                ...(loc.city ? { city: loc.city } : {}),
              },
              ...(it.demoOnly ? { _demoOnly: true } : {}),
            },
          };
        })
      );
      const res = await syncSellerCatalogRemote({ ownerKey: myKey, items: prepared, viewer: user });
      if (res.ok) window.dispatchEvent(new Event('trendy-seller-catalog-synced'));
      if (!silent) {
        onShowToast(
          res.ok
            ? `Synced ${res.count} shop item${res.count === 1 ? '' : 's'} to your live HTTPS link!`
            : (res.error || 'Could not sync shop items')
        );
      }
      return res.ok;
    } catch {
      return false;
    }
  };

  const publishCatalog = (nextItems, message) => {
    try {
      saveStoredItems(nextItems);
      onUpdateItems(nextItems);
      if (message) onShowToast(message);
      syncMyCatalogToCloud(nextItems, { silent: true }).catch(() => {});
      return true;
    } catch (error) {
      onShowToast(error.message || 'Could not save the catalog.');
      return false;
    }
  };

  const canManageItem = (item) => {
    if (!item) return false;
    if (isPrimaryOwner) return true;
    const myPhone = digitsOnly(user?.phone).replace(/^0+/, '');
    const myEmail = String(user?.email || '').trim().toLowerCase();
    const itemPhone = digitsOnly(item.ownerPhone).replace(/^0+/, '');
    const itemEmail = String(item.ownerEmail || '').trim().toLowerCase();
    if (myPhone && itemPhone && myPhone === itemPhone) return true;
    if (myEmail && itemEmail && myEmail === itemEmail) return true;
    return false;
  };

  const canEditSelected = canManageItem(editingItem);

  const handleSaveItemEdit = () => {
    if (!editingItem) return;
    if (!canManageItem(editingItem)) {
      onShowToast('You can only edit prices and details of your own items.');
      return;
    }
    const normalizedEdit = {
      ...editingItem,
      ...(editingItem.sourceCurrency && editingItem.sourcePrice !== '' && editingItem.sourcePrice != null
        ? { sourcePrice: Number(editingItem.sourcePrice) || 0 }
        : {}),
      ...(editingItem.sourceOriginalPrice === '' || editingItem.sourceOriginalPrice == null
        ? { sourceOriginalPrice: null }
        : { sourceOriginalPrice: Number(editingItem.sourceOriginalPrice) || null }),
    };
    const updated = items.map((item) => item.id === normalizedEdit.id ? normalizedEdit : item);
    if (publishCatalog(updated, `Live on storefront: "${normalizedEdit.name}"`)) {
      dispatchBackendN8NEvent('catalog.item_updated', {
        itemId: editingItem.id,
        name: editingItem.name,
        price: editingItem.price,
        stock: editingItem.stock,
        featured: !!editingItem.featured,
        visible: editingItem.visible !== false
      });
    }
  };

  const applyItemPatch = (patch, message) => {
    if (!editingItem) return;
    if (!canManageItem(editingItem)) {
      onShowToast('You can only edit your own items.');
      return;
    }
    const nextItem = { ...editingItem, ...patch };
    setEditingItem(nextItem);
    const updated = items.map((item) => item.id === nextItem.id ? nextItem : item);
    publishCatalog(updated, message);
  };

  const handleFileUpload = async (event, target = 'edit') => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (target === 'edit' && !canManageItem(editingItem)) {
      onShowToast('You can only change photos of your own items.');
      return;
    }
    setUploadingPhoto(true);
    try {
      const blob = await compressImageFile(file);
      if (target === 'edit') {
        if (!editingItem) return;
        const targetId = editingItem.id;
        const cloudUrl = await uploadProductMediaToSupabase(blob, { folder: 'photos', itemId: targetId });
        if (cloudUrl) {
          const nextItem = { ...editingItem, image: cloudUrl, photos: [cloudUrl], imageKey: undefined };
          setEditingItem((prev) => (prev && prev.id === targetId ? { ...prev, image: cloudUrl, photos: [cloudUrl], imageKey: undefined } : prev));
          const updated = items.map((item) => item.id === targetId ? { ...item, image: cloudUrl, photos: [cloudUrl], imageKey: undefined } : item);
          publishCatalog(updated, `Photo uploaded to Cloud Storage for "${nextItem.name}"`);
        } else {
          const shareableUrl = await blobToShareableDataUrl(blob);
          const media = shareableUrl
            ? { image: shareableUrl, photos: [shareableUrl], imageKey: undefined }
            : await saveCatalogImage(targetId, blob).then((saved) => ({ image: saved.url, photos: [saved.url], imageKey: saved.key }));
          setEditingItem((prev) => (prev && prev.id === targetId ? { ...prev, ...media } : prev));
          const updated = items.map((item) => item.id === targetId ? { ...item, ...media } : item);
          publishCatalog(updated, `Photo is live on the storefront for "${editingItem.name}"`);
        }
      } else {
        const draftId = newItem.draftId || `draft-${Date.now()}`;
        const cloudUrl = await uploadProductMediaToSupabase(blob, { folder: 'photos', itemId: draftId });
        if (cloudUrl) {
          setNewItem((prev) => ({ ...prev, draftId, image: cloudUrl, photos: [cloudUrl], imageKey: null }));
          onShowToast('Photo uploaded to Cloud Storage. Publish to put it live!');
        } else {
          const shareableUrl = await blobToShareableDataUrl(blob);
          const media = shareableUrl
            ? { image: shareableUrl, photos: [shareableUrl], imageKey: null }
            : await saveCatalogImage(draftId, blob).then((saved) => ({ image: saved.url, photos: [saved.url], imageKey: saved.key }));
          setNewItem((prev) => ({ ...prev, draftId, ...media }));
          onShowToast('Photo attached. Publish to put it on the storefront.');
        }
      }
    } catch (error) {
      onShowToast(error.message || 'Photo upload failed');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const storeBulkPhotoForItem = async (itemId, file) => {
    const blob = await compressImageFile(file);
    const cloudUrl = await uploadProductMediaToSupabase(blob, { folder: 'photos', itemId });
    if (cloudUrl) {
      return { image: cloudUrl, photos: [cloudUrl], imageKey: undefined };
    }
    const shareableUrl = await blobToShareableDataUrl(blob);
    if (shareableUrl) {
      return { image: shareableUrl, photos: [shareableUrl], imageKey: undefined };
    }
    const saved = await saveCatalogImage(itemId, blob);
    return { image: saved.url, photos: [saved.url], imageKey: saved.key };
  };

  const handleBulkSinglePhoto = async (itemId, file) => {
    if (!file) return;
    setBulkUploadingPhotos(true);
    try {
      const media = await storeBulkPhotoForItem(itemId, file);
      setBulkPreview((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.id === itemId
            ? { ...it, ...media, needsPhoto: false, brokenPhoto: false, photoNote: `Uploaded: ${file.name}` }
            : it
        ),
      }));
      onShowToast(`Photo attached (${file.name})`);
    } catch (error) {
      onShowToast(error.message || 'Photo upload failed');
    } finally {
      setBulkUploadingPhotos(false);
    }
  };

  const handleBulkBatchPhotos = async (fileList, targetPreview = null) => {
    const files = Array.from(fileList || []).filter((f) => f && f.type.startsWith('image/'));
    if (!files.length) return;
    const previewSource = targetPreview || bulkPreview;
    if (!previewSource?.items?.length) {
      setBulkQueuedPhotos(files);
      onShowToast(`${files.length} photo${files.length === 1 ? '' : 's'} selected — now choose or paste your .csv file to auto-match.`);
      return;
    }
    setBulkUploadingPhotos(true);
    try {
      const stripExt = (name) => String(name || '').toLowerCase().replace(/\.[^.]+$/, '').trim();
      const lowerName = (name) => String(name || '').toLowerCase().trim();
      const pendingItems = previewSource.items.filter((it) => it.needsPhoto || it.brokenPhoto || !it.image);
      const assignedIds = new Set();
      const assignments = [];
      const unmatchedFiles = [];

      // Pass 1: exact or stem filename match against expectedPhotoFile
      for (const file of files) {
        const match = pendingItems.find(
          (it) =>
            !assignedIds.has(it.id) &&
            it.expectedPhotoFile &&
            (lowerName(it.expectedPhotoFile) === lowerName(file.name) ||
              stripExt(it.expectedPhotoFile) === stripExt(file.name))
        );
        if (match) {
          assignedIds.add(match.id);
          assignments.push({ itemId: match.id, file, matchedByName: true });
        } else {
          unmatchedFiles.push(file);
        }
      }

      // Pass 2: assign remaining files to remaining rows needing photos in order
      const remainingItems = pendingItems.filter((it) => !assignedIds.has(it.id));
      for (let i = 0; i < Math.min(unmatchedFiles.length, remainingItems.length); i += 1) {
        assignments.push({ itemId: remainingItems[i].id, file: unmatchedFiles[i], matchedByName: false });
      }

      if (!assignments.length) {
        onShowToast('All items already have photos attached.');
        return;
      }

      const updates = new Map();
      let matchedCount = 0;
      for (const entry of assignments) {
        const media = await storeBulkPhotoForItem(entry.itemId, entry.file);
        if (entry.matchedByName) matchedCount += 1;
        updates.set(entry.itemId, {
          ...media,
          needsPhoto: false,
          brokenPhoto: false,
          photoNote: entry.matchedByName ? `Matched: ${entry.file.name}` : `Uploaded: ${entry.file.name}`,
        });
      }

      setBulkPreview((prev) => {
        const base = targetPreview || prev;
        return {
          ...base,
          items: base.items.map((it) => (updates.has(it.id) ? { ...it, ...updates.get(it.id) } : it)),
        };
      });
      setBulkQueuedPhotos([]);

      const total = updates.size;
      onShowToast(
        matchedCount > 0
          ? `Attached ${total} photo${total === 1 ? '' : 's'} (${matchedCount} auto-matched by filename)`
          : `Attached ${total} photo${total === 1 ? '' : 's'} to items needing photos`
      );
    } catch (error) {
      onShowToast(error.message || 'Batch photo upload failed');
    } finally {
      setBulkUploadingPhotos(false);
    }
  };

  const handleVideoUpload = async (event, target = 'edit') => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (target === 'edit' && !canManageItem(editingItem)) {
      onShowToast('You can only change videos of your own items.');
      return;
    }
    setUploadingVideo(true);
    try {
      if (target === 'edit') {
        if (!editingItem) return;
        const saved = await saveCatalogVideo(editingItem.id, file);
        const nextItem = {
          ...editingItem,
          video: saved.url,
          videoKey: saved.key,
          videoDurationSec: Number(editingItem.videoDurationSec) || 10,
        };
        setEditingItem(nextItem);
        const updated = items.map((item) => item.id === nextItem.id ? nextItem : item);
        publishCatalog(updated, `Short video attached to "${nextItem.name}"`);
      } else {
        const draftId = newItem.draftId || `draft-${Date.now()}`;
        const saved = await saveCatalogVideo(draftId, file);
        setNewItem({ ...newItem, draftId, video: saved.url, videoKey: saved.key });
        onShowToast('Short video attached. Publish to put it on the storefront.');
      }
    } catch (error) {
      onShowToast(error.message || 'Video upload failed');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleCreateNewItem = async (event) => {
    event.preventDefault();
    if (!newItem.name.trim()) return;

    const createdId = generateUniqueId();
    let image = newItem.image;
    let imageKey = newItem.imageKey;
    let video = newItem.video || '';
    let videoKey = newItem.videoKey || null;
    if (newItem.draftId) {
      const moved = await rekeyCatalogImage(newItem.draftId, createdId);
      if (moved) {
        image = moved.url;
        imageKey = moved.key;
      }
      const movedVid = await rekeyCatalogVideo(newItem.draftId, createdId);
      if (movedVid) {
        video = movedVid.url;
        videoKey = movedVid.key;
      }
    }

    const cur = normalizeCurrencyCode(newItem.sourceCurrency || 'AUD', 'AUD');
    const srcPriceNum = Number(newItem.sourcePrice);
    if (!(srcPriceNum > 0) && !(Number(newItem.price) > 0)) {
      onShowToast('Enter a price greater than 0.');
      return;
    }
    const resolvedSourcePrice = srcPriceNum > 0 ? srcPriceNum : Number(newItem.price);
    const rawOrigNum = Number(newItem.sourceOriginalPrice);
    const resolvedSourceOrig = rawOrigNum > 0 ? rawOrigNum : null;

    const created = {
      ...newItem,
      id: createdId,
      image,
      photos: [image],
      imageKey,
      video,
      videoKey,
      videoDurationSec: Number(newItem.videoDurationSec) || 10,
      sourceCurrency: cur,
      sourcePrice: resolvedSourcePrice,
      sourceOriginalPrice: resolvedSourceOrig,
      locationCountry: resolveItemLocation({ ...newItem, sourceCurrency: cur }).country,
      locationCity: String(newItem.locationCity || newItem.pickupArea || '').trim().slice(0, 60),
      price: inputCurrencyToMmk(resolvedSourcePrice, cur),
      original_price: resolvedSourceOrig ? inputCurrencyToMmk(resolvedSourceOrig, cur) : null,
      rating: 5.0,
      reviews_count: 1,
      visible: newItem.visible !== false,
      featured: !!newItem.featured,
      demoOnly: Boolean(isPrimaryOwner && newItem.demoOnly),
      ownerPhone: digitsOnly(user?.phone),
      ownerEmail: String(user?.email || '').trim().toLowerCase(),
      ownerName: String(user?.name || '').trim(),
      draftId: undefined
    };

    const updated = [created, ...items];
    if (!publishCatalog(updated, `Published "${created.name}" to the storefront`)) return;
    setEditingItem(created);
    setNewItem(emptyNewItem());
    setActiveAdminTab('editor');
    dispatchBackendN8NEvent('catalog.item_created', {
      itemId: created.id,
      name: created.name,
      price: created.price
    });
  };

  const handleDeleteItem = (id) => {
    const target = items.find((item) => item.id === id);
    if (!canManageItem(target)) {
      onShowToast('You can only delete your own items.');
      return;
    }
    if (items.length <= 1) {
      onShowToast('Keep at least one item in the catalog.');
      return;
    }
    const updated = items.filter((item) => item.id !== id);
    if (publishCatalog(updated, 'Item removed from the storefront')) {
      const nextOwn = updated.filter(belongsToCurrentAccount);
      setEditingItem(nextOwn[0] || updated[0] || null);
    }
  };

  const moveItem = (id, direction) => {
    if (!isPrimaryOwner) {
      onShowToast('Only the primary shop owner can reorder the storefront.');
      return;
    }
    const index = items.findIndex((item) => item.id === id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= items.length) return;
    const copy = [...items];
    const [row] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, row);
    publishCatalog(copy, 'Storefront order updated');
  };

  const canCreateUsers = isSheetOwner(user);
  const canDeleteUsers = isSheetOwner(user) && usersFromSheet;

  const handleAddAccount = async () => {
    if (!canCreateUsers) {
      onShowToast('Only the shop account can add a business owner or shop keeper.');
      return;
    }
    const name = newAccount.name.trim();
    const phone = digitsOnly(newAccount.phone);
    const email = newAccount.email.trim();
    if (name.length < 2 || phone.length < 6) {
      onShowToast('Enter a name and a valid phone number.');
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      onShowToast('Enter a valid email, or leave it blank.');
      return;
    }
    const emailKey = email.toLowerCase();
    const phoneKey = phone.replace(/^0+/, '');
    if (emailKey && sheetUsers.some((account) => {
      const accountEmail = String(account.email || '').trim().toLowerCase();
      const accountPhone = digitsOnly(account.phone).replace(/^0+/, '');
      return accountEmail === emailKey && accountPhone !== phoneKey;
    })) {
      onShowToast('That email is already on the Users sheet. Each account needs its own email.');
      return;
    }
    setUsersLoading(true);
    const saved = await saveSheetUser({ ...newAccount, name, phone, email, viewer: user });
    if (!saved.connected || saved.saved === false) {
      setUsersLoading(false);
      onShowToast(saved.message || 'The Users sheet did not add this account.');
      return;
    }
    registerStaffAccount({ name, phone, email, role: newAccount.role });
    setNewAccount({ name: '', phone: '', email: '', role: ROLE_KEEPER, active: 'Yes' });
    await loadSheetUsers();
    onShowToast('Account added to the Users sheet.');
  };

  const handleDeleteAccount = async (account) => {
    if (!isSheetOwner(user) || !usersFromSheet) {
      onShowToast('Only the shop account can delete a user, and the Users sheet has to accept it.');
      return;
    }
    if (isOwnAccount(user, account)) {
      onShowToast('You cannot remove the account you are signed in with.');
      return;
    }
    if (!window.confirm(`Delete ${account.name || account.phone} from the Users sheet?`)) return;
    setUsersLoading(true);
    const removed = await deleteSheetUser({
      phone: account.phone,
      actorPhone: user?.phone,
      actorEmail: user?.email,
    });
    if (!removed.connected || !removed.deleted) {
      setUsersLoading(false);
      onShowToast(removed.message || 'The Users sheet did not remove that account.');
      return;
    }
    removeStaffAccount(account.phone);
    await loadSheetUsers();
    onShowToast('Account deleted from the Users sheet.');
  };

  const handleReset = () => {
    if (!isPrimaryOwner) {
      onShowToast('Only the primary shop owner can reset the catalog.');
      return;
    }
    if (confirm('Reset catalog back to original default showcase items?')) {
      const def = resetCatalogToDefault();
      onUpdateItems(def);
      setEditingItem(def[0]);
      onShowToast('Catalog reset to default');
    }
  };

  const isCustomUpload = (item) =>
    isUploadedImageRef(item?.imageKey) || item?.image?.startsWith('blob:');

  const isCustomVideoUpload = (item) =>
    isUploadedVideoRef(item?.videoKey) || item?.video?.startsWith('blob:');

  // Save n8n backend config
  const backendEditor = canReviseBackend(user);

  const handleSaveN8NConfig = (e) => {
    e.preventDefault();
    if (!canReviseBackend(user)) {
      onShowToast('Only the shop account that set up automation can revise it.');
      return;
    }
    saveBackendN8NConfig(n8nConfig);
    onShowToast('Backend automation settings saved');
  };

  // Test n8n ping
  const handleTestN8N = async () => {
    if (!canReviseBackend(user)) {
      onShowToast('Only the shop account that set up automation can revise it.');
      return;
    }
    setIsTestingN8N(true);
    await dispatchBackendN8NEvent('automation.test_ping', {
      adminAction: 'test_connection',
      message: 'Hello n8n! Backend ping from Trendy Admin Panel',
      activeItemsCount: items.length
    });
    setIsTestingN8N(false);
    onShowToast('Dispatched test ping to n8n backend webhook!');
  };

  return (
    <div className="modal-backdrop-n8n" onClick={onClose}>
      <div className="n8n-console-card admin-panel" style={{ maxWidth: 840, width: '95%' }} onClick={(e) => e.stopPropagation()}>
        <div className="n8n-console-header admin-panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="admin-panel-mark">
              <Settings size={18} />
            </div>
            <div>
              <h3 className="admin-panel-title">
                {isPrimaryOwner ? 'Trendy Admin Panel' : `Seller Center · ${user?.name || 'My Shop'}`}
              </h3>
              <div className="admin-panel-sub">
                {isPrimaryOwner
                  ? 'Storefront Editor, Seller Dispatch & Backend Automation'
                  : 'Manage Your Products, Bulk CSV Upload & Order Dispatch'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isPrimaryOwner && (
              <button
                onClick={handleReset}
                className="admin-reset-btn"
                title="Reset default catalog"
              >
                <RefreshCw size={12} /> Reset
              </button>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onSignOut();
                }}
                className="admin-reset-btn"
                style={{ color: '#dc2626', borderColor: 'rgba(220,38,38,0.25)' }}
                title="Sign out of Admin Panel"
              >
                <LogOut size={12} /> Sign Out
              </button>
            )}
            <button onClick={onClose} className="admin-close-btn" aria-label="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        {requiresSellerVerification() && (
          <SellerVerificationPanel
            key={user?.email}
            email={String(user?.email || '').trim().toLowerCase()}
            onVerified={() => {
              if (activeAdminTab === 'dispatch') loadShipments();
              if (activeAdminTab === 'editor') syncMyCatalogToCloud(items, { silent: true }).catch(() => {});
            }}
          />
        )}

        <div className="admin-tabs">
          <button
            className={`admin-tab ${activeAdminTab === 'editor' ? 'on' : ''}`}
            onClick={() => setActiveAdminTab('editor')}
          >
            <ImageIcon size={15} />
            <span>{isPrimaryOwner ? 'Edit Photos & Front Frame' : 'My Products'}</span>
          </button>
          <button
            className={`admin-tab ${activeAdminTab === 'add' ? 'on' : ''}`}
            onClick={() => setActiveAdminTab('add')}
          >
            <Plus size={15} />
            <span>Add New Item</span>
          </button>
          <button
            className={`admin-tab ${activeAdminTab === 'bulk' ? 'on' : ''}`}
            onClick={() => setActiveAdminTab('bulk')}
          >
            <FileSpreadsheet size={15} />
            <span>Bulk CSV</span>
          </button>
          <button
            className={`admin-tab ${activeAdminTab === 'dispatch' ? 'on' : ''}`}
            onClick={() => setActiveAdminTab('dispatch')}
          >
            <Truck size={15} />
            <span>{isPrimaryOwner ? 'Dispatch' : 'My Dispatch'}</span>
          </button>
          <button
            className={`admin-tab ${activeAdminTab === 'payment' ? 'on' : ''}`}
            onClick={() => {
              setSellerProfile(getSellerProfile(sellerKeyFromUser(user)));
              setActiveAdminTab('payment');
            }}
          >
            <Banknote size={15} />
            <span>{isPrimaryOwner ? 'Payout & Contact' : 'My Payout & Contact'}</span>
          </button>
          <button
            className={`admin-tab ${activeAdminTab === 'helpbot' ? 'on' : ''}`}
            onClick={() => setActiveAdminTab('helpbot')}
          >
            <Bot size={15} />
            <span>Help Bot</span>
          </button>
          {isPrimaryOwner && (
            <>
              <button
                className={`admin-tab ${activeAdminTab === 'monitor' ? 'on' : ''}`}
                onClick={() => {
                  setActivityLogs(getActivityLogs());
                  setActiveAdminTab('monitor');
                }}
              >
                <Activity size={15} />
                <span>Monitor Log</span>
              </button>
              <button
                className={`admin-tab ${activeAdminTab === 'users' ? 'on' : ''}`}
                onClick={() => setActiveAdminTab('users')}
              >
                <Users size={15} />
                <span>Users</span>
              </button>
              <button
                className={`admin-tab ${activeAdminTab === 'n8n' ? 'on' : ''}`}
                onClick={() => setActiveAdminTab('n8n')}
              >
                <Radio size={15} />
                <span>Backend Automation (n8n)</span>
              </button>
            </>
          )}
        </div>

        {/* Tab 1: Edit Photos & Front Frame */}
        {activeAdminTab === 'editor' && (
          <div className="n8n-console-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
            {/* Proud Shareable HTTPS Individual Seller Shop Card */}
            {(() => {
              const myKey = sellerKeyFromUser(user);
              const myProf = getSellerProfile(myKey);
              const myShopName = myProf.shopName || user?.name || 'Trendy Shop';
              const myShopItems = (items || []).filter(
                (it) => it.visible !== false && itemBelongsToSellerKey(it, myKey)
              );
              const shopCurrencies = new Set(myShopItems.map((it) => getItemNativePricing(it).currency));
              const singleShopCurrency = shopCurrencies.size === 1;
              const cheapestItem = singleShopCurrency && myShopItems.length
                ? myShopItems.reduce((min, it) => (
                    getItemNativePricing(it).amount < getItemNativePricing(min).amount ? it : min
                  ), myShopItems[0])
                : null;
              const shopUrl = buildShopShareUrl(myKey, myShopName);
              const summary = myShopItems.length
                ? `${myShopItems.length} product${myShopItems.length === 1 ? '' : 's'} available${cheapestItem && getItemNativePricing(cheapestItem).amount > 0 ? ` from ${formatItemPrice(cheapestItem)}` : ''}`
                : 'Explore my verified Trendy Marketplace shop';
              const socials = buildSocialShareLinks({
                url: shopUrl,
                title: `🛍️ ${myShopName} on Trendy Marketplace`,
                summary,
              });
              return (
                <div
                  style={{
                    marginBottom: 12,
                    padding: '11px 13px',
                    borderRadius: 14,
                    background: '#f6f3ee',
                    border: '1px solid rgba(28,25,23,0.1)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 800, color: '#1c1917' }}>
                        <Share2 size={14} color="#047857" />
                        <span>Share My Shop Profile ({myShopName})</span>
                      </div>
                      <div style={{ fontSize: '0.71rem', color: '#57534e', marginTop: 2 }}>
                        Share your own HTTPS storefront link with your products &amp; prices across social media:
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => syncMyCatalogToCloud(items, { silent: false })}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '5px 10px',
                          borderRadius: 999,
                          border: '1px solid rgba(4,120,87,0.3)',
                          background: '#ecfdf5',
                          color: '#047857',
                          fontSize: '0.71rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <RefreshCw size={11} />
                        <span>Sync {myShopItems.length} Items Live</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          syncMyCatalogToCloud(items, { silent: true }).catch(() => {});
                          navigator.clipboard?.writeText(shopUrl).catch(() => {});
                          onShowToast('Synced & copied your HTTPS shop link!');
                          logActivity({
                            actorEmail: user?.email,
                            actorName: user?.name,
                            actorPhone: user?.phone,
                            actorRole: user?.role,
                            eventType: 'shop.shared',
                            severity: 'info',
                            summary: `${myShopName} copied HTTPS shop share link (${myShopItems.length} items)`,
                          });
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '5px 11px',
                          borderRadius: 999,
                          border: 'none',
                          background: '#1c1917',
                          color: '#f6f3ee',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <Copy size={12} />
                        <span>Copy HTTPS Link</span>
                      </button>
                    </div>
                  </div>
                  <div
                    style={{
                      marginTop: 7,
                      padding: '5px 8px',
                      borderRadius: 8,
                      background: '#ffffff',
                      border: '1px solid rgba(28,25,23,0.08)',
                      fontSize: '0.68rem',
                      color: '#0c4a6e',
                      wordBreak: 'break-all',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {shopUrl}
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                    {socials.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(shopUrl).catch(() => {});
                          openExternalUrl(s.url);
                          logActivity({
                            actorEmail: user?.email,
                            actorName: user?.name,
                            actorPhone: user?.phone,
                            actorRole: user?.role,
                            eventType: 'shop.shared',
                            severity: 'info',
                            summary: `${myShopName} shared shop on ${s.label}`,
                          });
                        }}
                        style={{
                          padding: '4px 10px',
                          borderRadius: 999,
                          border: 'none',
                          background: s.color,
                          color: '#ffffff',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Share to {s.label} ↗
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}
            <div className="admin-live-banner">
              Photo, hide, featured, and order apply to the phone frame immediately. Name, price, and copy apply on Save.
            </div>
            <div className="admin-editor-layout" style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: 20 }}>
              {/* Item Selector List */}
              <div style={{ borderRight: '1px solid rgba(28,25,23,0.08)', paddingRight: 14 }}>
                <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', marginBottom: 8 }}>
                  {catalogScope === 'others' && isPrimaryOwner
                    ? `Other Sellers' Items (${otherSellerItems.length})`
                    : `My Posted Items (${myOwnItems.length})`}
                </div>
                {isPrimaryOwner && otherSellerItems.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                    <button
                      type="button"
                      onClick={() => setCatalogScope('mine')}
                      style={{
                        flex: 1,
                        padding: '5px 8px',
                        borderRadius: 999,
                        border: catalogScope === 'mine' ? '1px solid #171914' : '1px solid rgba(28,25,23,0.14)',
                        background: catalogScope === 'mine' ? '#171914' : '#f6f3ee',
                        color: catalogScope === 'mine' ? '#f6f3ee' : '#1c1917',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      My Items ({myOwnItems.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCatalogScope('others')}
                      style={{
                        flex: 1,
                        padding: '5px 8px',
                        borderRadius: 999,
                        border: catalogScope === 'others' ? '1px solid #171914' : '1px solid rgba(28,25,23,0.14)',
                        background: catalogScope === 'others' ? '#171914' : '#f6f3ee',
                        color: catalogScope === 'others' ? '#f6f3ee' : '#1c1917',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Other Sellers ({otherSellerItems.length})
                    </button>
                  </div>
                )}
                {displayedCatalogItems.length === 0 ? (
                  <div style={{ padding: '14px 10px', borderRadius: 12, background: '#f6f3ee', fontSize: '0.74rem', color: '#57534e', textAlign: 'center' }}>
                    <div>No posted items in this account yet.</div>
                    <button
                      type="button"
                      onClick={() => setActiveAdminTab('add')}
                      style={{
                        marginTop: 8,
                        padding: '6px 12px',
                        borderRadius: 999,
                        border: 'none',
                        background: '#171914',
                        color: '#f6f3ee',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      + Add New Item
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {displayedCatalogItems.map((it, index) => (
                      <div
                        key={it.id}
                        className={`admin-catalog-row ${editingItem?.id === it.id ? 'active' : ''} ${it.visible === false ? 'hidden' : ''}`}
                        onClick={() => setEditingItem(it)}
                      >
                        <img src={it.image} alt={it.name} />
                        <div className="admin-catalog-row-copy">
                          <div className="admin-catalog-row-name">{it.name}</div>
                          <div className="admin-catalog-row-meta">
                            {formatItemPrice(it)}
                            {catalogScope === 'others' && (it.ownerName || it.ownerEmail) ? ` · Seller: ${it.ownerName || it.ownerEmail}` : ''}
                            {it.demoOnly ? ' · Showcase Only' : ''}
                            {it.featured ? ' · Spotlight' : ''}
                            {it.visible === false ? ' · Hidden' : ''}
                          </div>
                        </div>
                        <div className="admin-catalog-row-move">
                          <button type="button" disabled={index === 0} onClick={(e) => { e.stopPropagation(); moveItem(it.id, -1); }} aria-label="Move up">
                            <ChevronUp size={13} />
                          </button>
                          <button type="button" disabled={index === displayedCatalogItems.length - 1} onClick={(e) => { e.stopPropagation(); moveItem(it.id, 1); }} aria-label="Move down">
                            <ChevronDown size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Edit Detail View */}
              {editingItem && displayedCatalogItems.some((it) => it.id === editingItem.id) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="admin-front-toggles">
                    <button
                      type="button"
                      className={`admin-toggle-chip ${editingItem.visible !== false ? 'on' : ''}`}
                      onClick={() => applyItemPatch(
                        { visible: editingItem.visible === false },
                        editingItem.visible === false ? 'Item is visible on the storefront' : 'Item hidden from the storefront'
                      )}
                    >
                      {editingItem.visible === false ? <EyeOff size={13} /> : <Eye size={13} />}
                      {editingItem.visible === false ? 'Hidden' : 'Visible'}
                    </button>
                    <button
                      type="button"
                      className={`admin-toggle-chip ${editingItem.featured ? 'on featured' : ''}`}
                      onClick={() => applyItemPatch(
                        { featured: !editingItem.featured },
                        editingItem.featured ? 'Removed from spotlight' : 'Pinned to storefront spotlight'
                      )}
                    >
                      <Star size={13} fill={editingItem.featured ? 'currentColor' : 'none'} />
                      {editingItem.featured ? 'Spotlight' : 'Not featured'}
                    </button>
                  </div>

                  {/* Photo Management Section */}
                  <div className="admin-photo-box">
                    <div className="admin-photo-box-title">
                      <ImageIcon size={15} />
                      <span>Photo & Media Controls</span>
                    </div>

                    <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                      <img
                        src={editingItem.image}
                        alt={editingItem.name}
                        className="admin-photo-preview"
                      />
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div className="form-group-n8n">
                          <label className="form-label-n8n">Photo URL / File Path</label>
                          <input
                            type="text"
                            className="input-n8n"
                            value={isCustomUpload(editingItem) ? '' : editingItem.image}
                            placeholder={isCustomUpload(editingItem) ? 'Uploaded photo is live on the storefront' : 'https:// or /images/...'}
                            onChange={(e) => setEditingItem({ ...editingItem, image: e.target.value, imageKey: undefined })}
                          />
                        </div>

                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <label className="admin-upload-btn">
                            <Upload size={13} />
                            <span>{uploadingPhoto ? 'Uploading…' : 'Upload Photo'}</span>
                            <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'edit')} style={{ display: 'none' }} />
                          </label>
                          <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Compressed and applied live</span>
                        </div>
                      </div>
                    </div>

                    {/* Optional Short Preview Video */}
                    <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(28,25,23,0.08)' }}>
                      <div className="admin-photo-box-title" style={{ marginBottom: 8 }}>
                        <Video size={14} />
                        <span>Optional Product Preview Video (seconds)</span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'end' }}>
                        <div className="form-group-n8n" style={{ marginBottom: 0 }}>
                          <label className="form-label-n8n">Video URL (.mp4 / .webm) or Upload</label>
                          <input
                            type="text"
                            className="input-n8n"
                            disabled={!canEditSelected}
                            value={isCustomVideoUpload(editingItem) ? '' : (editingItem.video || '')}
                            placeholder={isCustomVideoUpload(editingItem) ? 'Short video attached' : 'Optional https://…/clip.mp4'}
                            onChange={(e) => setEditingItem({ ...editingItem, video: e.target.value, videoKey: undefined })}
                          />
                        </div>
                        <div className="form-group-n8n" style={{ marginBottom: 0 }}>
                          <label className="form-label-n8n">Preview</label>
                          <select
                            className="input-n8n"
                            disabled={!canEditSelected}
                            value={Number(editingItem.videoDurationSec) || 10}
                            onChange={(e) => setEditingItem({ ...editingItem, videoDurationSec: Number(e.target.value) })}
                          >
                            <option value={5}>5 sec</option>
                            <option value={10}>10 sec</option>
                            <option value={15}>15 sec</option>
                            <option value={20}>20 sec</option>
                          </select>
                        </div>
                      </div>
                      {canEditSelected && (
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
                          <label className="admin-upload-btn">
                            <Video size={13} />
                            <span>{uploadingVideo ? 'Uploading…' : 'Upload Short Video'}</span>
                            <input type="file" accept="video/mp4,video/webm,video/quicktime,video/*" onChange={(e) => handleVideoUpload(e, 'edit')} style={{ display: 'none' }} />
                          </label>
                          {editingItem.video && (
                            <button
                              type="button"
                              className="admin-reset-btn"
                              onClick={() => applyItemPatch({ video: '', videoKey: undefined }, 'Preview video removed')}
                            >
                              Remove Video
                            </button>
                          )}
                          <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Optional · max 15 MB · plays for shoppers before buying</span>
                        </div>
                      )}
                    </div>

                    {/* Preset Photos Quick Select */}
                    <div style={{ marginTop: 12 }}>
                      <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginBottom: 6 }}>Preset Studio Photos:</div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {PRESET_PHOTOS.map((p) => (
                          <button
                            key={p.url}
                            type="button"
                            onClick={() => applyItemPatch({ image: p.url, imageKey: undefined }, 'Preset photo live on storefront')}
                            style={{
                              fontSize: '0.7rem',
                              padding: '4px 8px',
                              borderRadius: 4,
                              background: !isCustomUpload(editingItem) && editingItem.image === p.url ? '#1c1917' : '#efece6',
                              color: !isCustomUpload(editingItem) && editingItem.image === p.url ? '#f6f3ee' : '#44403c'
                            }}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* General Details Section */}
                  <div className="admin-product-fields" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
                    <div className="form-group-n8n">
                      <label className="form-label-n8n">Product Name</label>
                      <input
                        type="text"
                        className="input-n8n"
                        value={editingItem.name}
                        onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                      />
                    </div>

                    {(() => {
                      const editCurrency = editingItem.sourceCurrency
                        ? normalizeCurrencyCode(editingItem.sourceCurrency, 'MMK')
                        : getItemNativePricing(editingItem).currency;
                      const editMeta = ADMIN_CURRENCY_RATES[editCurrency] || ADMIN_CURRENCY_RATES.MMK;
                      const editPriceValue = editingItem.sourceCurrency
                        ? (editingItem.sourcePrice ?? '')
                        : (Number(editingItem.price) > 0 ? Math.round(Number(editingItem.price)) : '');
                      const editOrigValue = editingItem.sourceCurrency
                        ? (editingItem.sourceOriginalPrice ?? '')
                        : (Number(editingItem.original_price) > 0 ? Math.round(Number(editingItem.original_price)) : '');
                      return (
                        <>
                          <div className="form-group-n8n">
                            <label className="form-label-n8n">Price Currency</label>
                            <select
                              className="input-n8n"
                              value={editCurrency}
                              onChange={(e) => {
                                const nextCur = normalizeCurrencyCode(e.target.value, 'AUD');
                                const keptPrice = editPriceValue === '' ? '' : Number(editPriceValue);
                                const keptOrig = editOrigValue === '' ? null : Number(editOrigValue);
                                setEditingItem({
                                  ...editingItem,
                                  sourceCurrency: nextCur,
                                  sourcePrice: keptPrice,
                                  sourceOriginalPrice: keptOrig,
                                  price: keptPrice === '' ? 0 : inputCurrencyToMmk(keptPrice, nextCur),
                                  original_price: keptOrig == null ? null : inputCurrencyToMmk(keptOrig, nextCur),
                                });
                              }}
                            >
                              {Object.entries(ADMIN_CURRENCY_RATES).map(([code, meta]) => (
                                <option key={code} value={code}>{meta.label}</option>
                              ))}
                            </select>
                          </div>

                          <div className="form-group-n8n">
                            <label className="form-label-n8n">Price ({editMeta.label})</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              className="input-n8n"
                              value={editPriceValue}
                              onChange={(e) => {
                                const cleaned = sanitizeDecimalInput(e.target.value);
                                setEditingItem({
                                  ...editingItem,
                                  sourceCurrency: editCurrency,
                                  sourcePrice: cleaned,
                                  price: cleaned === '' ? 0 : inputCurrencyToMmk(cleaned, editCurrency),
                                });
                              }}
                            />
                            <div style={{ fontSize: '0.67rem', color: '#57534e', marginTop: 4 }}>
                              Buyers see &amp; pay this exact currency and amount — supports 0–9 or ၀–၉/๐–๙.
                            </div>
                          </div>

                          <div className="form-group-n8n">
                            <label className="form-label-n8n">Compare-at Price ({editMeta.label})</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              className="input-n8n"
                              value={editOrigValue}
                              onChange={(e) => {
                                const cleaned = sanitizeDecimalInput(e.target.value);
                                setEditingItem({
                                  ...editingItem,
                                  sourceCurrency: editCurrency,
                                  sourceOriginalPrice: cleaned === '' ? null : cleaned,
                                  original_price: cleaned === '' ? null : inputCurrencyToMmk(cleaned, editCurrency),
                                });
                              }}
                              placeholder="Optional strike-through"
                            />
                          </div>
                        </>
                      );
                    })()}

                    <div className="form-group-n8n">
                      <label className="form-label-n8n">Stock Count</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        className="input-n8n"
                        value={editingItem.stock ?? 0}
                        onChange={(e) => {
                          const digits = sanitizeIntInput(e.target.value);
                          setEditingItem({ ...editingItem, stock: digits === '' ? 0 : parseInt(digits, 10) });
                        }}
                      />
                    </div>

                    <div className="form-group-n8n">
                      <label className="form-label-n8n">Badge Label</label>
                      <input
                        type="text"
                        className="input-n8n"
                        value={editingItem.badge || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, badge: e.target.value })}
                        placeholder="e.g., Trending • 4 Left"
                      />
                    </div>

                    <div className="form-group-n8n">
                      <label className="form-label-n8n">Badge Color Theme</label>
                      <select
                        className="input-n8n"
                        value={editingItem.badge_type || 'success'}
                        onChange={(e) => setEditingItem({ ...editingItem, badge_type: e.target.value })}
                      >
                        <option value="success">Green (In Stock / Ships)</option>
                        <option value="cyber">Purple (Digital Pass)</option>
                        <option value="warning">Amber (Limited Stock)</option>
                        <option value="accent">Cyan (Staff Pick / Featured)</option>
                      </select>
                    </div>

                    <div className="form-group-n8n">
                      <label className="form-label-n8n">Category</label>
                      <select
                        className="input-n8n"
                        value={editingItem.category_slug}
                        onChange={(e) => {
                          const slug = e.target.value;
                          applyItemPatch(
                            { category_slug: slug, category_name: categoryNameFor(slug) },
                            `Category live: ${categoryNameFor(slug)}`
                          );
                        }}
                      >
                        {STORE_CATEGORIES.map((category) => (
                          <option key={category.id} value={category.id}>{category.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group-n8n">
                      <label className="form-label-n8n">Listing Type</label>
                      <select
                        className="input-n8n"
                        value={editingItem.type || 'physical'}
                        onChange={(e) => {
                          const nextType = e.target.value;
                          if (nextType === 'digital') {
                            applyItemPatch(
                              { type: 'digital', condition: 'new', localCollect: false, locationCountry: editingItem.locationCountry || 'Remote' },
                              'Set as Digital / Voucher'
                            );
                          } else if (nextType === 'service') {
                            applyItemPatch(
                              {
                                type: 'service',
                                category_slug: 'services',
                                category_name: categoryNameFor('services'),
                                badge: editingItem.badge && editingItem.badge !== 'Trending Now' ? editingItem.badge : 'Remote Service',
                                condition: 'new',
                                locationCountry: 'Remote',
                              },
                              'Set as Remote Service / Job'
                            );
                          } else {
                            applyItemPatch({ type: 'physical' }, 'Set as Physical Item');
                          }
                        }}
                      >
                        <option value="physical">Physical Item</option>
                        <option value="digital">Digital / Voucher (Instant)</option>
                        <option value="service">💼 Remote Service / Job (IT, Lawyer, Consulting…)</option>
                      </select>
                    </div>

                    {editingItem.type !== 'digital' && editingItem.type !== 'service' && (
                      <div className="form-group-n8n">
                        <label className="form-label-n8n">Condition</label>
                        <select
                          className="input-n8n"
                          value={editingItem.condition || 'new'}
                          onChange={(e) => setEditingItem({ ...editingItem, condition: e.target.value })}
                        >
                          <option value="new">Brand New</option>
                          <option value="like_new">Secondhand · Like New</option>
                          <option value="good">Secondhand · Good</option>
                          <option value="fair">Secondhand · Fair</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {(() => {
                    const editLoc = resolveItemLocation(editingItem);
                    return (
                      <div className="admin-form-grid" style={{ marginBottom: 10 }}>
                        <div className="form-group-n8n">
                          <label className="form-label-n8n">Country / Destination</label>
                          <select
                            className="input-n8n"
                            value={editLoc.country}
                            onChange={(e) => setEditingItem({ ...editingItem, locationCountry: e.target.value })}
                          >
                            {SELLER_LOCATION_COUNTRIES.map((opt) => (
                              <option key={opt.id} value={opt.id}>{opt.label}</option>
                            ))}
                          </select>
                        </div>
                        <div className="form-group-n8n">
                          <label className="form-label-n8n">City / Suburb (Optional)</label>
                          <input
                            type="text"
                            className="input-n8n"
                            value={editingItem.locationCity ?? editLoc.city ?? ''}
                            onChange={(e) => setEditingItem({ ...editingItem, locationCity: e.target.value })}
                            placeholder={editLoc.country === 'Remote' ? 'e.g. Worldwide · Zoom / AU / MM' : 'e.g. Sydney, Yangon, Bangkok'}
                          />
                        </div>
                      </div>
                    );
                  })()}

                  {isPrimaryOwner && (
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 10, background: '#fffbeb', border: '1px solid #fde68a', fontSize: '0.75rem', fontWeight: 700, color: '#92400e', marginBottom: 10, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(editingItem.demoOnly)}
                        onChange={(e) => setEditingItem({ ...editingItem, demoOnly: e.target.checked })}
                      />
                      <span>👁️ Showcase / Display Only (Not Purchasable by visitors)</span>
                    </label>
                  )}

                  <RemoteServicePresetBar
                    item={editingItem}
                    onPickPreset={(preset) => {
                      const patch = {
                        badge: preset.badge,
                        category_slug: 'services',
                        category_name: categoryNameFor('services'),
                        ...((!editingItem.name || editingItem.name === 'New Item') && preset.title ? { name: preset.title } : {}),
                      };
                      applyItemPatch(patch, `Preset applied: ${preset.badge}`);
                    }}
                  />

                  {editingItem.type !== 'digital' && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'auto minmax(0, 1fr)',
                        gap: 10,
                        alignItems: 'center',
                        padding: '10px 12px',
                        borderRadius: 12,
                        background: '#f6f3ee',
                        border: '1px solid rgba(28,25,23,0.08)',
                        marginBottom: 12,
                      }}
                    >
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.78rem', fontWeight: 700, color: '#1c1917', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(editingItem.localCollect)}
                          onChange={(e) => setEditingItem({ ...editingItem, localCollect: e.target.checked })}
                        />
                        <span>
                          {editingItem.type === 'service'
                            ? 'Also offer in-person consultation (optional)'
                            : 'Allow Local Collect / Meet-Up (Free)'}
                        </span>
                      </label>
                      <input
                        type="text"
                        className="input-n8n"
                        value={editingItem.pickupArea || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, pickupArea: e.target.value })}
                        placeholder={
                          editingItem.type === 'service'
                            ? 'Online channel / timezone (e.g. Zoom · Viber · Sydney/BKK/YGN)'
                            : 'Pickup area / suburb (e.g. Sydney CBD, Asok, Hledan)'
                        }
                      />
                    </div>
                  )}

                  <div className="form-group-n8n">
                    <label className="form-label-n8n">Item Description</label>
                    <textarea
                      rows={3}
                      className="input-n8n"
                      value={editingItem.description || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                    />
                  </div>

                  {/* Save and Delete Actions */}
                  {canEditSelected ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(28,25,23,0.08)' }}>
                    <button
                      onClick={() => handleDeleteItem(editingItem.id)}
                      style={{ color: '#ef4444', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                      <Trash2 size={14} />
                      <span>Delete Item</span>
                    </button>

                    <button
                      onClick={handleSaveItemEdit}
                      style={{
                        background: '#1c1917',
                        color: '#f6f3ee',
                        padding: '10px 22px',
                        borderRadius: 10,
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8
                      }}
                    >
                      <Save size={15} />
                      <span>Save & Apply to Storefront</span>
                    </button>
                  </div>
                  ) : (
                    <div className="admin-live-banner" style={{ marginTop: 8 }}>
                      🔒 View only — owned by <strong>{editingItem.ownerName || 'Main Store'}</strong>. You can only edit prices or delete items you created.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Add New Item */}
        {activeAdminTab === 'add' && (
          <form onSubmit={handleCreateNewItem} className="n8n-console-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#1c1917', marginBottom: 8 }}>
              Add a New Item to the Storefront
            </div>
            <p style={{ fontSize: '0.75rem', color: '#78716c', marginBottom: 16 }}>
              Upload a photo, set price and category, then publish. It appears on the phone frame immediately.
            </p>

            <div className="admin-new-photo">
              <img src={newItem.image} alt="" />
              <div>
                <label className="admin-upload-btn">
                  <Upload size={13} />
                  <span>{uploadingPhoto ? 'Uploading…' : 'Upload Photo'}</span>
                  <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'new')} style={{ display: 'none' }} />
                </label>
                <div className="form-group-n8n" style={{ marginTop: 8 }}>
                  <label className="form-label-n8n">Or photo URL</label>
                  <input
                    type="text"
                    className="input-n8n"
                    value={isCustomUpload(newItem) ? '' : newItem.image}
                    placeholder={isCustomUpload(newItem) ? 'Uploaded photo attached' : 'images/headset.jpg'}
                    onChange={(e) => setNewItem({ ...newItem, image: e.target.value, imageKey: null, draftId: null })}
                  />
                </div>
              </div>
            </div>

            <div className="admin-photo-box" style={{ marginBottom: 14 }}>
              <div className="admin-photo-box-title" style={{ marginBottom: 8 }}>
                <Video size={14} />
                <span>Optional Short Preview Video (seconds)</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'end' }}>
                <div className="form-group-n8n" style={{ marginBottom: 0 }}>
                  <label className="form-label-n8n">Video URL (.mp4 / .webm) or Upload</label>
                  <input
                    type="text"
                    className="input-n8n"
                    value={isCustomVideoUpload(newItem) ? '' : (newItem.video || '')}
                    placeholder={isCustomVideoUpload(newItem) ? 'Short video attached' : 'Optional https://…/clip.mp4'}
                    onChange={(e) => setNewItem({ ...newItem, video: e.target.value, videoKey: null })}
                  />
                </div>
                <div className="form-group-n8n" style={{ marginBottom: 0 }}>
                  <label className="form-label-n8n">Preview</label>
                  <select
                    className="input-n8n"
                    value={Number(newItem.videoDurationSec) || 10}
                    onChange={(e) => setNewItem({ ...newItem, videoDurationSec: Number(e.target.value) })}
                  >
                    <option value={5}>5 sec</option>
                    <option value={10}>10 sec</option>
                    <option value={15}>15 sec</option>
                    <option value={20}>20 sec</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
                <label className="admin-upload-btn">
                  <Video size={13} />
                  <span>{uploadingVideo ? 'Uploading…' : 'Upload Short Video'}</span>
                  <input type="file" accept="video/mp4,video/webm,video/quicktime,video/*" onChange={(e) => handleVideoUpload(e, 'new')} style={{ display: 'none' }} />
                </label>
                {newItem.video && (
                  <button
                    type="button"
                    className="admin-reset-btn"
                    onClick={() => setNewItem({ ...newItem, video: '', videoKey: null })}
                  >
                    Remove Video
                  </button>
                )}
                <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Optional · max 15 MB</span>
              </div>
            </div>

            <div className="admin-product-fields" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
              <div className="form-group-n8n">
                <label className="form-label-n8n">Item Name *</label>
                <input
                  type="text"
                  className="input-n8n"
                  value={newItem.name}
                  onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                  placeholder="e.g. Trendy Quantum Earbuds"
                  required
                />
              </div>

              {(() => {
                const newCurrency = normalizeCurrencyCode(newItem.sourceCurrency || 'AUD', 'AUD');
                const newMeta = ADMIN_CURRENCY_RATES[newCurrency] || ADMIN_CURRENCY_RATES.AUD;
                return (
                  <>
                    <div className="form-group-n8n">
                      <label className="form-label-n8n">Price Currency</label>
                      <select
                        className="input-n8n"
                        value={newCurrency}
                        onChange={(e) => {
                          const nextCur = normalizeCurrencyCode(e.target.value, 'AUD');
                          const keptPrice = newItem.sourcePrice;
                          const keptOrig = newItem.sourceOriginalPrice;
                          setNewItem({
                            ...newItem,
                            sourceCurrency: nextCur,
                            price: keptPrice === '' ? 0 : inputCurrencyToMmk(keptPrice, nextCur),
                            original_price: keptOrig ? inputCurrencyToMmk(keptOrig, nextCur) : '',
                          });
                        }}
                      >
                        {Object.entries(ADMIN_CURRENCY_RATES).map(([code, meta]) => (
                          <option key={code} value={code}>{meta.label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group-n8n">
                      <label className="form-label-n8n">Price ({newMeta.label}) *</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        className="input-n8n"
                        value={newItem.sourcePrice ?? ''}
                        onChange={(e) => {
                          const cleaned = sanitizeDecimalInput(e.target.value);
                          setNewItem({
                            ...newItem,
                            sourceCurrency: newCurrency,
                            sourcePrice: cleaned,
                            price: cleaned === '' ? 0 : inputCurrencyToMmk(cleaned, newCurrency),
                          });
                        }}
                        placeholder={newCurrency === 'MMK' ? 'e.g. 50000' : 'e.g. 50'}
                        required
                      />
                      <div style={{ fontSize: '0.67rem', color: '#57534e', marginTop: 4 }}>
                        Exact currency (no auto FX) — supports 0–9 or ၀–၉ / ๐–๙ digits.
                      </div>
                    </div>

                    <div className="form-group-n8n">
                      <label className="form-label-n8n">Compare-at Price ({newMeta.label})</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        className="input-n8n"
                        value={newItem.sourceOriginalPrice ?? ''}
                        onChange={(e) => {
                          const cleaned = sanitizeDecimalInput(e.target.value);
                          setNewItem({
                            ...newItem,
                            sourceCurrency: newCurrency,
                            sourceOriginalPrice: cleaned,
                            original_price: cleaned === '' ? '' : inputCurrencyToMmk(cleaned, newCurrency),
                          });
                        }}
                        placeholder="Optional"
                      />
                    </div>
                  </>
                );
              })()}

              <div className="form-group-n8n">
                <label className="form-label-n8n">Stock</label>
                <input
                  type="text"
                  inputMode="numeric"
                  className="input-n8n"
                  value={newItem.stock}
                  onChange={(e) => {
                    const digits = sanitizeIntInput(e.target.value);
                    setNewItem({ ...newItem, stock: digits === '' ? 0 : parseInt(digits, 10) });
                  }}
                />
              </div>

              <div className="form-group-n8n">
                <label className="form-label-n8n">Category</label>
                <select
                  className="input-n8n"
                  value={newItem.category_slug}
                  onChange={(e) => {
                    const slug = e.target.value;
                    setNewItem({ ...newItem, category_slug: slug, category_name: categoryNameFor(slug) });
                  }}
                >
                  {STORE_CATEGORIES.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group-n8n">
                <label className="form-label-n8n">Badge</label>
                <input
                  type="text"
                  className="input-n8n"
                  value={newItem.badge}
                  onChange={(e) => setNewItem({ ...newItem, badge: e.target.value })}
                />
              </div>

              <div className="form-group-n8n">
                <label className="form-label-n8n">Listing Type</label>
                <select
                  className="input-n8n"
                  value={newItem.type || 'physical'}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    if (nextType === 'digital') {
                      setNewItem({ ...newItem, type: 'digital', condition: 'new', localCollect: false, locationCountry: 'Remote' });
                    } else if (nextType === 'service') {
                      setNewItem({
                        ...newItem,
                        type: 'service',
                        category_slug: 'services',
                        category_name: categoryNameFor('services'),
                        badge: newItem.badge === 'Trending Now' ? 'Remote Service' : newItem.badge,
                        condition: 'new',
                        locationCountry: 'Remote',
                      });
                    } else {
                      setNewItem({ ...newItem, type: 'physical' });
                    }
                  }}
                >
                  <option value="physical">Physical Item</option>
                  <option value="digital">Digital / Voucher (Instant)</option>
                  <option value="service">💼 Remote Service / Job (IT, Lawyer, Consulting…)</option>
                </select>
              </div>

              {newItem.type !== 'digital' && newItem.type !== 'service' && (
                <div className="form-group-n8n">
                  <label className="form-label-n8n">Condition</label>
                  <select
                    className="input-n8n"
                    value={newItem.condition || 'new'}
                    onChange={(e) => setNewItem({ ...newItem, condition: e.target.value })}
                  >
                    <option value="new">Brand New</option>
                    <option value="like_new">Secondhand · Like New</option>
                    <option value="good">Secondhand · Good</option>
                    <option value="fair">Secondhand · Fair</option>
                  </select>
                </div>
              )}
            </div>

            <div className="admin-form-grid" style={{ marginBottom: 10 }}>
              <div className="form-group-n8n">
                <label className="form-label-n8n">Country / Destination</label>
                <select
                  className="input-n8n"
                  value={newItem.locationCountry || 'Australia'}
                  onChange={(e) => setNewItem({ ...newItem, locationCountry: e.target.value })}
                >
                  {SELLER_LOCATION_COUNTRIES.map((opt) => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-group-n8n">
                <label className="form-label-n8n">City / Suburb (Optional)</label>
                <input
                  type="text"
                  className="input-n8n"
                  value={newItem.locationCity || ''}
                  onChange={(e) => setNewItem({ ...newItem, locationCity: e.target.value })}
                  placeholder={newItem.locationCountry === 'Remote' ? 'e.g. Worldwide · Zoom' : 'e.g. Sydney, Yangon, Bangkok'}
                />
              </div>
            </div>

            {isPrimaryOwner && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 10, background: '#fffbeb', border: '1px solid #fde68a', fontSize: '0.75rem', fontWeight: 700, color: '#92400e', marginBottom: 10, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={Boolean(newItem.demoOnly)}
                  onChange={(e) => setNewItem({ ...newItem, demoOnly: e.target.checked })}
                />
                <span>👁️ Showcase / Display Only (Not Purchasable by visitors)</span>
              </label>
            )}

            <RemoteServicePresetBar
              item={newItem}
              onPickPreset={(preset) => {
                setNewItem((prev) => ({
                  ...prev,
                  badge: preset.badge,
                  category_slug: 'services',
                  category_name: categoryNameFor('services'),
                  name: (!prev.name.trim() || REMOTE_SERVICE_PRESETS.some((p) => p.title === prev.name.trim())) && preset.title
                    ? preset.title
                    : prev.name,
                }));
              }}
            />

            {newItem.type !== 'digital' && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'auto minmax(0, 1fr)',
                  gap: 10,
                  alignItems: 'center',
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: '#f6f3ee',
                  border: '1px solid rgba(28,25,23,0.08)',
                  marginBottom: 12,
                }}
              >
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.78rem', fontWeight: 700, color: '#1c1917', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(newItem.localCollect)}
                    onChange={(e) => setNewItem({ ...newItem, localCollect: e.target.checked })}
                  />
                  <span>
                    {newItem.type === 'service'
                      ? 'Also offer in-person consultation (optional)'
                      : 'Allow Local Collect / Meet-Up (Free)'}
                  </span>
                </label>
                <input
                  type="text"
                  className="input-n8n"
                  value={newItem.pickupArea || ''}
                  onChange={(e) => setNewItem({ ...newItem, pickupArea: e.target.value })}
                  placeholder={
                    newItem.type === 'service'
                      ? 'Online channel / timezone (e.g. Zoom · Viber · Sydney/BKK/YGN)'
                      : 'Pickup area / suburb (e.g. Sydney CBD, Asok, Hledan)'
                  }
                />
              </div>
            )}

            <div className="admin-front-toggles" style={{ margin: '4px 0 12px' }}>
              <button
                type="button"
                className={`admin-toggle-chip ${newItem.visible !== false ? 'on' : ''}`}
                onClick={() => setNewItem({ ...newItem, visible: newItem.visible === false })}
              >
                {newItem.visible === false ? <EyeOff size={13} /> : <Eye size={13} />}
                {newItem.visible === false ? 'Hidden after publish' : 'Visible on storefront'}
              </button>
              <button
                type="button"
                className={`admin-toggle-chip ${newItem.featured ? 'on featured' : ''}`}
                onClick={() => setNewItem({ ...newItem, featured: !newItem.featured })}
              >
                <Star size={13} fill={newItem.featured ? 'currentColor' : 'none'} />
                {newItem.featured ? 'Spotlight on publish' : 'Not featured'}
              </button>
            </div>

            <div className="form-group-n8n">
              <label className="form-label-n8n">Description</label>
              <textarea
                rows={2}
                className="input-n8n"
                value={newItem.description}
                onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                placeholder="Product description for mobile details..."
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
              <button
                type="submit"
                style={{
                  background: '#1c1917',
                  color: '#f6f3ee',
                  padding: '10px 24px',
                  borderRadius: 8,
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8
                }}
              >
                <Plus size={16} />
                <span>Create & Publish to Storefront</span>
              </button>
            </div>
          </form>
        )}

        {/* Tab 2B: Comfortable Bulk CSV Upload for Sellers */}
        {activeAdminTab === 'bulk' && (
          <div className="n8n-console-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
            <div className="admin-live-banner">
              Prepare your products offline in Excel, Numbers, or Google Sheets at your own pace — then upload your <strong>.csv</strong> file or paste rows below. All required columns and marketplace rules are checked automatically before publishing.
            </div>

            <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 12, background: '#f6f3ee', border: '1px solid rgba(28,25,23,0.08)', fontSize: '0.74rem', color: '#44403c', lineHeight: 1.5 }}>
              <div>
                <strong>Required columns:</strong>{' '}
                <code>{REQUIRED_CSV_COLUMNS.join(', ')}</code>{' '}
                <span style={{ color: '#78716c' }}>(optional in CSV: <code>currency, original_price, badge, image_url</code> — photos can be linked in CSV or uploaded below · max {MAX_BULK_ITEMS} items)</span>
              </div>
              <div style={{ marginTop: 4 }}>
                <strong>Supported currencies:</strong>{' '}
                <span style={{ color: '#57534e' }}>{SUPPORTED_CSV_CURRENCIES.join(', ')} (via <code>currency</code> column or <code>A$</code>, <code>฿</code>, <code>$</code> prefix — defaults to AUD)</span>
              </div>
              <div style={{ marginTop: 4 }}>
                <strong>Approved categories:</strong>{' '}
                <span style={{ color: '#57534e' }}>{ALLOWED_CATEGORY_SLUGS.join(', ')}</span>
              </div>
              <div style={{ marginTop: 4, color: '#78716c' }}>
                <strong>Restricted:</strong> Weapons, illegal drugs, counterfeit/replica goods, and adult/gambling items are blocked automatically.
              </div>
            </div>

            <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 12, background: 'rgba(14,165,233,0.07)', border: '1px solid rgba(14,165,233,0.22)', fontSize: '0.74rem', color: '#0c4a6e', lineHeight: 1.5 }}>
              <div style={{ fontWeight: 800, marginBottom: 4 }}>
                📸 Required Product Photos — 3 Easy Ways (every item needs a real photo before publishing):
              </div>
              <div>1. <strong>Upload from Phone / PC (Easiest):</strong> Leave <code>image_url</code> blank or type the photo filename (e.g. <code>cotton-tee.jpg</code>), import your CSV, then tap <strong>Select Photos</strong> below to attach or auto-match all photos at once.</div>
              <div>2. <strong>Google Drive / Dropbox Link:</strong> Share the photo as <em>"Anyone with the link"</em> and paste it in <code>image_url</code> — Trendy auto-converts it into a working storefront image.</div>
              <div>3. <strong>Direct Photo URL:</strong> Paste any public <code>https://…jpg / .png / .webp</code> link. <em>(Avoid Facebook/Instagram page links or local <code>C:\…</code> paths.)</em></div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              <button
                type="button"
                className="admin-reset-btn"
                onClick={() => {
                  downloadCsvFile('trendy-seller-template.csv', buildCsvTemplate());
                  onShowToast('Downloaded CSV template');
                }}
              >
                <Download size={13} /> Download .csv Template
              </button>
              <button
                type="button"
                className="admin-reset-btn"
                onClick={() => {
                  const mine = myOwnItems;
                  downloadCsvFile('trendy-catalog-export.csv', exportItemsToCsv(mine));
                  onShowToast(`Exported ${mine.length} items to CSV`);
                }}
              >
                <Download size={13} /> Export My Items (.csv)
              </button>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 999,
                  background: '#1c1917',
                  color: '#f6f3ee',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Upload size={13} />
                <span>1. Choose .csv File</span>
                <input
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const text = await file.text();
                    setBulkCsvText(text);
                    const parsed = parseBulkCatalogCsv(text, user);
                    setBulkPreview(parsed);
                    if (bulkQueuedPhotos.length > 0 && parsed.items.length > 0) {
                      handleBulkBatchPhotos(bulkQueuedPhotos, parsed);
                    }
                    e.target.value = '';
                  }}
                />
              </label>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 999,
                  background: '#0284c7',
                  color: '#ffffff',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: bulkUploadingPhotos ? 'wait' : 'pointer',
                  opacity: bulkUploadingPhotos ? 0.65 : 1,
                }}
              >
                <ImageIcon size={13} />
                <span>
                  {bulkUploadingPhotos
                    ? 'Matching Photos…'
                    : bulkQueuedPhotos.length > 0
                      ? `2. Photo Folder (${bulkQueuedPhotos.length} ready)`
                      : '2. Choose Photo Folder'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  webkitdirectory=""
                  directory=""
                  disabled={bulkUploadingPhotos}
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    handleBulkBatchPhotos(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 999,
                  background: '#ffffff',
                  color: '#0c4a6e',
                  border: '1px solid rgba(2,132,199,0.35)',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: bulkUploadingPhotos ? 'wait' : 'pointer',
                }}
              >
                <Upload size={13} />
                <span>Select Photos (Phone/PC)</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={bulkUploadingPhotos}
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    handleBulkBatchPhotos(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <div className="form-group-n8n" style={{ marginTop: 12 }}>
              <label className="form-label-n8n">
                Or Paste CSV / Excel / Google Sheets Rows (columns: name, category, price, original_price, stock, badge, image_url, description)
              </label>
              <textarea
                rows={6}
                className="input-n8n"
                placeholder={'name,category,price,original_price,stock,badge,image_url,description\nClassic Linen Shirt,fashion,45000,55000,30,New Arrival,images/headset.jpg,Breathable summer linen shirt'}
                value={bulkCsvText}
                onChange={(e) => {
                  const val = e.target.value;
                  setBulkCsvText(val);
                  const parsed = val.trim() ? parseBulkCatalogCsv(val, user) : { items: [], errors: [] };
                  setBulkPreview(parsed);
                  if (bulkQueuedPhotos.length > 0 && parsed.items.length > 0) {
                    handleBulkBatchPhotos(bulkQueuedPhotos, parsed);
                  }
                }}
              />
            </div>

            {bulkPreview.errors.length > 0 && (
              <div
                className="admin-note"
                style={{
                  marginTop: 10,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'rgba(239,68,68,0.08)',
                  border: '1px solid rgba(239,68,68,0.28)',
                }}
              >
                <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#b91c1c', marginBottom: 4 }}>
                  ⚠️ Seller Reminder — Please fix {bulkPreview.errors.length} issue{bulkPreview.errors.length === 1 ? '' : 's'} before publishing:
                </div>
                {bulkPreview.errors.slice(0, 8).map((err, i) => (
                  <p key={i} style={{ margin: '3px 0', fontSize: '0.74rem', color: '#991b1b' }}>• {err}</p>
                ))}
                {bulkPreview.errors.length > 8 && (
                  <p style={{ margin: '4px 0 0', fontSize: '0.72rem', color: '#991b1b', fontWeight: 700 }}>
                    + {bulkPreview.errors.length - 8} more issue(s). Download the .csv Template for exact formatting.
                  </p>
                )}
              </div>
            )}

            {bulkPreview.items.length > 0 && (() => {
              const missingPhotoCount = bulkPreview.items.filter((it) => it.needsPhoto || it.brokenPhoto || !it.image).length;
              const canPublishBulk = !bulkPreview.blocked && missingPhotoCount === 0 && !bulkUploadingPhotos;
              return (
              <div style={{ marginTop: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
                  <div>
                    <strong style={{ fontSize: '0.82rem', color: canPublishBulk ? '#1c1917' : '#b45309' }}>
                      {bulkPreview.blocked
                        ? `Valid rows: ${bulkPreview.items.length} (fix errors above to publish)`
                        : missingPhotoCount > 0
                          ? `${bulkPreview.items.length} items loaded — add required photos to ${missingPhotoCount} item${missingPhotoCount === 1 ? '' : 's'} before publishing`
                          : `All checks & photos passed — Ready to Publish: ${bulkPreview.items.length} item${bulkPreview.items.length === 1 ? '' : 's'}`}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {missingPhotoCount > 0 && (
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '6px 12px',
                          borderRadius: 999,
                          background: '#0284c7',
                          color: '#ffffff',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: bulkUploadingPhotos ? 'wait' : 'pointer',
                          opacity: bulkUploadingPhotos ? 0.65 : 1,
                        }}
                      >
                        <Upload size={13} />
                        <span>{bulkUploadingPhotos ? 'Uploading Photos…' : `Select Photos (${missingPhotoCount} needed)`}</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={bulkUploadingPhotos}
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            handleBulkBatchPhotos(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      className="admin-save-btn"
                      disabled={!canPublishBulk}
                      style={!canPublishBulk ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                      onClick={() => {
                        if (!canPublishBulk) {
                          onShowToast(
                            missingPhotoCount > 0
                              ? `Please attach required photos to ${missingPhotoCount} item(s) first.`
                              : 'Please fix the highlighted CSV issues first.'
                          );
                          return;
                        }
                        const cleanedItems = bulkPreview.items.map(
                          ({ needsPhoto: _np, brokenPhoto: _bp, expectedPhotoFile: _ef, photoNote: _pn, ...clean }) => clean
                        );
                        const normKey = (it) => `${String(it.ownerEmail || '').trim().toLowerCase()}::${String(it.name || '').trim().toLowerCase()}`;
                        const existingByKey = new Map(items.map((it) => [normKey(it), it]));
                        const updatedIds = new Set();
                        let updatedCount = 0;
                        let addedCount = 0;
                        const mergedIncoming = cleanedItems.map((incoming) => {
                          const existing = existingByKey.get(normKey(incoming));
                          if (existing) {
                            updatedIds.add(existing.id);
                            updatedCount += 1;
                            return { ...existing, ...incoming, id: existing.id };
                          }
                          addedCount += 1;
                          return incoming;
                        });
                        const nextCatalog = [
                          ...mergedIncoming,
                          ...items.filter((it) => !updatedIds.has(it.id)),
                        ];
                        saveStoredItems(nextCatalog);
                        onUpdateItems(nextCatalog);
                        syncMyCatalogToCloud(nextCatalog, { silent: true }).catch(() => {});
                        setEditingItem(mergedIncoming[0]);
                        dispatchBackendN8NEvent('inventory.bulk_imported', {
                          count: mergedIncoming.length,
                          addedCount,
                          updatedCount,
                          sellerEmail: user?.email || '',
                          sellerName: user?.name || '',
                          sampleNames: mergedIncoming.slice(0, 5).map((it) => it.name),
                        }).catch(() => {});
                        onShowToast(
                          updatedCount > 0
                            ? `Saved ${mergedIncoming.length} items (${addedCount} new, ${updatedCount} updated) to storefront!`
                            : `Published ${mergedIncoming.length} items with photos to storefront!`
                        );
                        setBulkCsvText('');
                        setBulkQueuedPhotos([]);
                        setBulkPreview({ items: [], errors: [] });
                        setActiveAdminTab('editor');
                      }}
                    >
                      <CheckCircle2 size={14} /> Publish {bulkPreview.items.length} Items
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 280, overflowY: 'auto' }}>
                  {bulkPreview.items.slice(0, 50).map((it) => {
                    const photoMissing = it.needsPhoto || it.brokenPhoto || !it.image;
                    return (
                    <div
                      key={it.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        padding: '8px 10px',
                        borderRadius: 10,
                        background: photoMissing ? 'rgba(245,158,11,0.08)' : '#f6f3ee',
                        border: photoMissing ? '1px solid rgba(245,158,11,0.35)' : '1px solid rgba(28,25,23,0.08)',
                        fontSize: '0.78rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 8,
                            overflow: 'hidden',
                            flexShrink: 0,
                            background: photoMissing ? 'rgba(245,158,11,0.16)' : '#e7e5e4',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            border: '1px solid rgba(28,25,23,0.08)',
                          }}
                        >
                          {it.image && !it.brokenPhoto ? (
                            <img
                              src={it.image}
                              alt={it.name}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              onError={() => {
                                setBulkPreview((prev) => ({
                                  ...prev,
                                  items: prev.items.map((row) =>
                                    row.id === it.id ? { ...row, brokenPhoto: true, needsPhoto: true } : row
                                  ),
                                }));
                              }}
                            />
                          ) : (
                            <ImageIcon size={18} color="#b45309" />
                          )}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ color: '#1c1917', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {it.name}
                          </strong>
                          <div style={{ fontSize: '0.7rem', color: '#57534e' }}>
                            {it.category_name} · Stock {it.stock} · {formatNativeMoney(it.sourcePrice, it.sourceCurrency)}
                          </div>
                          {it.brokenPhoto ? (
                            <div style={{ fontSize: '0.68rem', color: '#b91c1c', fontWeight: 700 }}>
                              Photo URL failed to load — set Drive link to "Anyone with link" or upload below
                            </div>
                          ) : it.needsPhoto ? (
                            <div style={{ fontSize: '0.68rem', color: '#b45309', fontWeight: 700 }}>
                              {it.expectedPhotoFile
                                ? `Photo required · Waiting for "${it.expectedPhotoFile}"`
                                : 'Photo required before publishing'}
                            </div>
                          ) : it.photoNote ? (
                            <div style={{ fontSize: '0.68rem', color: '#047857', fontWeight: 600 }}>
                              ✓ {it.photoNote}
                            </div>
                          ) : null}
                        </div>
                      </div>
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '5px 10px',
                          borderRadius: 999,
                          background: photoMissing ? '#1c1917' : '#ffffff',
                          color: photoMissing ? '#f6f3ee' : '#44403c',
                          border: photoMissing ? 'none' : '1px solid rgba(28,25,23,0.14)',
                          fontSize: '0.71rem',
                          fontWeight: 700,
                          cursor: bulkUploadingPhotos ? 'wait' : 'pointer',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        <Upload size={12} />
                        <span>{photoMissing ? 'Add Photo' : 'Change'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={bulkUploadingPhotos}
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleBulkSinglePhoto(it.id, f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                    );
                  })}
                </div>
              </div>
              );
            })()}
          </div>
        )}

        {/* Tab 3: Payment & Bank Settings */}
        {activeAdminTab === 'payment' && (
          <div className="n8n-console-body" style={{ maxHeight: '72vh', overflowY: 'auto', padding: 24 }}>

            {/* Saved confirmation */}
            {paymentSaved && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: 10, marginBottom: 18, fontSize: '0.82rem', fontWeight: 700, color: '#10b981' }}>
                <CheckCircle2 size={15} /> Store contact settings saved
              </div>
            )}

            {/* ── Non-Custodial Direct Settlement & Security Notice ── */}
            <div className="admin-settings-group">
              <div className="admin-settings-group-title">🔒 Verified Seller Security & Direct Settlement</div>
              <p className="admin-settings-desc" style={{ marginBottom: 0 }}>
                <strong>HTTPS Encrypted · Zero Card/PIN Storage · Owner-Locked Controls.</strong>{' '}
                Your deposit-only payout details (PayID / BSB / PromptPay) and messaging apps are stored on the authenticated Trendy backend, locked so only your verified account can edit them, and shown only at Checkout for items you own. Never enter card numbers, CVVs, or bank passwords.
              </p>
            </div>

            {sellerProfileSaved && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: 10, marginBottom: 14, fontSize: '0.82rem', fontWeight: 700, color: '#10b981' }}>
                <CheckCircle2 size={15} /> Your seller payout & contact details are live at Checkout
              </div>
            )}

            {/* ── Individual Seller Payout & Direct Contact Form ── */}
            <div className="admin-settings-group">
              <div className="admin-settings-group-title">💳 Your Payout & Direct Contact ({user?.name || 'My Shop'})</div>
              <p className="admin-settings-desc">Shown to buyers at Checkout & Receipt ONLY for items owned by your account.</p>
              {[
                { key: 'shopName',     label: 'Shop Display Name',               placeholder: user?.name || 'e.g. Trendy Official Store' },
                { key: 'auPayId',      label: '🇦🇺 Australia PayID (Phone/Email)', placeholder: 'e.g. pay@myshop.com.au or 0412 345 678' },
                { key: 'auBsbAccount', label: '🇦🇺 Australia BSB & Account #',     placeholder: 'e.g. BSB 062-000 · Acc 1234 5678 (Name)' },
                { key: 'thPromptPay',  label: '🇹🇭 Thailand PromptPay',            placeholder: 'e.g. 081-234-5678 (Account Name)' },
                { key: 'qrPayLabel',   label: '📱 QR Pay / Wallet Name (LINE Pay, Viber Pay, PromptPay, KBZPay)', placeholder: 'e.g. LINE Pay · Viber Pay · PromptPay QR' },
                { key: 'whatsapp',     label: 'WhatsApp (Common in Australia)',   placeholder: 'e.g. +61 412 345 678' },
                { key: 'lineId',       label: 'LINE ID (Common in Thailand)',     placeholder: 'e.g. myshop_th' },
                { key: 'viber',        label: 'Viber Number',                     placeholder: 'e.g. +95 9 504 3252 or +61...' },
                { key: 'telegram',     label: 'Telegram Username',                placeholder: 'e.g. @myshop_support' },
                { key: 'note',         label: 'Buyer Transfer Instruction Note',  placeholder: 'e.g. Include Order ID (TRN-...) as reference' },
              ].map((f) => (
                <div key={f.key} className="admin-settings-field">
                  <label>{f.label}</label>
                  <input
                    value={sellerProfile[f.key] || ''}
                    placeholder={f.placeholder}
                    onChange={(e) => setSellerProfile((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  />
                </div>
              ))}
              <div className="admin-settings-field" style={{ marginTop: 10 }}>
                <label>📱 Payment QR Code Image (LINE Pay / Viber Pay / PromptPay / KBZPay / Bank QR)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
                  {sellerProfile.paymentQr && (
                    <img
                      src={sellerProfile.paymentQr}
                      alt="Seller payment QR"
                      style={{
                        width: 132,
                        height: 132,
                        objectFit: 'contain',
                        borderRadius: 12,
                        background: '#ffffff',
                        border: '1px solid rgba(28,25,23,0.16)',
                        padding: 6,
                      }}
                    />
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '8px 12px',
                        borderRadius: 10,
                        border: '1px dashed rgba(28,25,23,0.28)',
                        background: '#f8f7f2',
                        color: '#1c1917',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <span>📷 {sellerProfile.paymentQr ? 'Change QR Image' : 'Upload Payment QR Screenshot'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const compressed = await compressQrImageFile(file);
                            setSellerProfile((prev) => ({ ...prev, paymentQr: compressed }));
                            onShowToast('QR image ready — tap "Save My Payout & Contact Details" to publish!');
                          } catch (err) {
                            onShowToast(err.message || 'Could not load QR image.');
                          }
                        }}
                      />
                    </label>
                    {sellerProfile.paymentQr && (
                      <button
                        type="button"
                        onClick={() => setSellerProfile((prev) => ({ ...prev, paymentQr: '' }))}
                        style={{
                          alignSelf: 'flex-start',
                          padding: '4px 10px',
                          borderRadius: 8,
                          border: '1px solid rgba(220,38,38,0.28)',
                          background: '#fef2f2',
                          color: '#dc2626',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Remove QR
                      </button>
                    )}
                    <span style={{ fontSize: '0.68rem', color: '#78716c' }}>
                      Buyers see this scannable QR at Checkout &amp; Orders for instant transfers.
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="admin-save-btn"
                style={{ width: '100%', marginTop: 8, background: '#171914', color: '#f6f3ee', boxShadow: 'none' }}
                onClick={async () => {
                  const res = await syncSaveSellerProfile(sellerKeyFromUser(user), sellerProfile, user);
                  if (!res.ok) {
                    onShowToast(res.error || 'Could not save payout details.');
                    return;
                  }
                  setSellerProfile(res.profile);
                  setSellerProfileSaved(true);
                  onShowToast(res.synced
                    ? '✓ Saved securely to verified seller backend!'
                    : '✓ Saved on this device (cloud sync retrying)');
                  setTimeout(() => setSellerProfileSaved(false), 4000);
                }}
              >
                <Save size={16} />
                Save My Payout & Contact Details
              </button>
            </div>

            {/* ── Store Contact ─────────────────────────── */}
            <div className="admin-settings-group">
              <div className="admin-settings-group-title">🏪 Store Contact Info</div>
              <p className="admin-settings-desc">Shown on order confirmation and receipts.</p>
              {[
                { key: 'storeName',    label: 'Store Name',     placeholder: 'e.g. Trendy Commerce' },
                { key: 'supportEmail', label: 'Support Email',  placeholder: 'e.g. support@trendy.com' },
                { key: 'supportPhone', label: 'Support Phone',  placeholder: 'e.g. +61 4XX XXX XXX' },
              ].map(f => (
                <div key={f.key} className="admin-settings-field">
                  <label>{f.label}</label>
                  <input
                    value={paymentSettings[f.key] || ''}
                    placeholder={f.placeholder}
                    disabled={!isSheetOwner(user)}
                    onChange={e => setPaymentSettings(s => ({ ...s, [f.key]: e.target.value }))}
                  />
                </div>
              ))}
            </div>

            {/* Save button (primary owner only) */}
            {isSheetOwner(user) && (
              <button
                className="admin-save-btn"
                style={{ width: '100%', marginTop: 8, background: '#1c1917', color: '#f6f3ee', boxShadow: 'none' }}
                onClick={() => {
                  savePaymentSettings({
                    storeName: paymentSettings.storeName || '',
                    supportEmail: paymentSettings.supportEmail || '',
                    supportPhone: paymentSettings.supportPhone || '',
                  });
                  setPaymentSaved(true);
                  onShowToast('✓ Store contact settings saved!');
                  setTimeout(() => setPaymentSaved(false), 4000);
                }}
              >
                <Save size={16} />
                Save Store Contact Settings
              </button>
            )}
          </div>
        )}

        {activeAdminTab === 'dispatch' && (
          <div className="n8n-console-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
            <div className="admin-live-banner">
              {isSheetOwner(user)
                ? 'Primary Owner view: showing all Australia, Thailand & Myanmar buyer shipments. Update status or enter a courier tracking number to sync live to the buyer.'
                : 'Showing only Australia, Thailand & Myanmar orders containing your own sold items. Update status or enter a courier tracking number to sync live to the buyer.'}
            </div>

            <div className="admin-settings-group" style={{ marginTop: 12 }}>
              <div className="admin-settings-group-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>🚚 Quick Update by Order ID</span>
                <button type="button" className="admin-reset-btn" onClick={loadShipments} disabled={shipmentsLoading}>
                  <RefreshCw size={12} /> Refresh
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.9fr 1.2fr auto', gap: 8, marginTop: 8 }}>
                <input
                  className="input-n8n"
                  placeholder="Order ID (TRN-...)"
                  value={manualDispatch.orderId}
                  onChange={(e) => setManualDispatch((s) => ({ ...s, orderId: e.target.value.toUpperCase() }))}
                />
                <select
                  className="input-n8n"
                  value={manualDispatch.current}
                  onChange={(e) => setManualDispatch((s) => ({ ...s, current: e.target.value }))}
                >
                  <option value="booked">Booked</option>
                  <option value="pickup">Picked Up</option>
                  <option value="transit">In Transit</option>
                  <option value="delivered">Delivered</option>
                </select>
                <input
                  className="input-n8n"
                  placeholder="Tracking # (e.g. AP123...AU)"
                  value={manualDispatch.trackingNumber}
                  onChange={(e) => setManualDispatch((s) => ({ ...s, trackingNumber: e.target.value }))}
                />
                <button
                  type="button"
                  className="admin-save-btn"
                  disabled={shipmentsLoading}
                  onClick={async () => {
                    await handleDispatchUpdate(manualDispatch);
                    setManualDispatch({ orderId: '', current: 'transit', trackingNumber: '' });
                  }}
                >
                  Save
                </button>
              </div>
            </div>

            {shipmentsNote && (
              <div className="admin-note" style={{ marginTop: 8 }}>
                <p style={{ fontSize: '0.78rem', color: '#57534e', margin: 0 }}>{shipmentsNote}</p>
              </div>
            )}

            {shipments.length > 0 && (() => {
              const pendingCount = shipments.filter((s) => s.current === 'booked' || s.current === 'pickup').length;
              const transitCount = shipments.filter((s) => s.current === 'transit').length;
              const deliveredCount = shipments.filter((s) => s.current === 'delivered').length;
              const cancelledCount = shipments.filter((s) => s.current === 'cancelled').length;
              const filters = [
                { id: 'all', label: `All (${shipments.length})` },
                { id: 'pending', label: `Needs Dispatch (${pendingCount})` },
                { id: 'transit', label: `In Transit (${transitCount})` },
                { id: 'delivered', label: `Delivered (${deliveredCount})` },
                ...(cancelledCount > 0 ? [{ id: 'cancelled', label: `Cancelled (${cancelledCount})` }] : []),
              ];
              return (
                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <input
                    className="input-n8n"
                    placeholder="Search Order ID, courier, item, state, or tracking #..."
                    value={dispatchQuery}
                    onChange={(e) => setDispatchQuery(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {filters.map((f) => {
                      const active = dispatchFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setDispatchFilter(f.id)}
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '5px 10px',
                            borderRadius: 999,
                            border: '1px solid rgba(28,25,23,0.12)',
                            background: active ? '#1c1917' : '#f6f3ee',
                            color: active ? '#f6f3ee' : '#44403c',
                            cursor: 'pointer',
                          }}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {shipments.length === 0 && !shipmentsLoading && (
                <p style={{ fontSize: '0.8rem', color: '#57534e' }}>No Australia, Thailand, or Myanmar courier shipments booked yet.</p>
              )}
              {shipments
                .filter((s) => {
                  if (dispatchFilter === 'pending' && s.current !== 'booked' && s.current !== 'pickup') return false;
                  if (dispatchFilter === 'transit' && s.current !== 'transit') return false;
                  if (dispatchFilter === 'delivered' && s.current !== 'delivered') return false;
                  if (dispatchFilter === 'cancelled' && s.current !== 'cancelled') return false;
                  const q = dispatchQuery.trim().toLowerCase();
                  if (!q) return true;
                  return [s.orderId, s.courierName, s.itemSummary, s.regionState, s.country, s.trackingNumber]
                    .some((v) => String(v || '').toLowerCase().includes(q));
                })
                .map((s) => {
                const draft = dispatchDrafts[s.orderId] || {
                  current: s.current || 'booked',
                  trackingNumber: s.trackingNumber || '',
                };
                const link = courierTrailUrl(s.courierId, draft.trackingNumber || s.trackingNumber);
                const portal = courierPortalUrl(s.courierId);
                return (
                  <div key={s.orderId} style={{ padding: 12, borderRadius: 14, background: '#f6f3ee', border: '1px solid rgba(28,25,23,0.08)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: s.itemSummary ? 4 : 6 }}>
                      <strong style={{ color: '#1c1917', fontSize: '0.86rem' }}>{s.orderId} · {s.courierName}</strong>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#4d563c', background: '#e8f4cb', padding: '2px 8px', borderRadius: 999 }}>
                        {[s.regionState, s.country].filter(Boolean).join(', ')} · {s.current}
                      </span>
                    </div>
                    {s.itemSummary && (
                      <div style={{ fontSize: '0.75rem', color: '#1c1917', fontWeight: 600, marginBottom: 4 }}>
                        📦 Items: {s.itemSummary}
                      </div>
                    )}
                    {(s.buyerName || s.buyerPhone || s.buyerAddress) && (
                      <div
                        style={{
                          fontSize: '0.73rem',
                          color: '#44403c',
                          background: '#ffffff',
                          border: '1px solid rgba(28,25,23,0.08)',
                          borderRadius: 10,
                          padding: '7px 9px',
                          marginBottom: 8,
                          lineHeight: 1.45,
                        }}
                      >
                        <div>
                          <strong>Ship To:</strong> {[s.buyerName, s.buyerPhone].filter(Boolean).join(' · ')}
                          {s.buyerEmail ? ` (${s.buyerEmail})` : ''}
                        </div>
                        {s.buyerAddress && <div><strong>Address:</strong> {s.buyerAddress}</div>}
                        {s.paymentLabel && (
                          <div>
                            <strong>Payment:</strong> {s.paymentLabel}
                            {(s.nativeTotalDisplay || s.totalMmk) ? ` · ${s.nativeTotalDisplay || formatNativeMoney(s.totalMmk, 'MMK')}` : ''}
                          </div>
                        )}
                      </div>
                    )}
                    {(() => {
                      const links = buyerContactLinks({ phone: s.buyerPhone, contact: s.buyerContact });
                      return (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                          <button
                            type="button"
                            onClick={() => setSlipSource(s)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              padding: '4px 10px',
                              borderRadius: 999,
                              border: 'none',
                              background: '#1c1917',
                              color: '#f6f3ee',
                              cursor: 'pointer',
                            }}
                          >
                            <Printer size={11} />
                            <span>Print / Portable Slip</span>
                          </button>
                          {links.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                if (c.display) navigator.clipboard?.writeText(c.display).catch(() => {});
                                openExternalUrl(c.url);
                              }}
                              title={`${c.label}: ${c.display} (opens app & copies)`}
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                padding: '3px 9px',
                                borderRadius: 999,
                                border: 'none',
                                background: c.color,
                                color: '#ffffff',
                                cursor: 'pointer',
                              }}
                            >
                              {c.label} ↗
                            </button>
                          ))}
                        </div>
                      );
                    })()}
                    {(() => {
                      const hasUnsaved =
                        draft.current !== (s.current || 'booked') ||
                        String(draft.trackingNumber || '').trim() !== String(s.trackingNumber || '').trim();
                      return (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                          <select
                            className="input-n8n"
                            style={{ flex: '1 1 130px', minWidth: 120, color: '#171914', background: '#ffffff' }}
                            value={draft.current}
                            onChange={(e) => setDispatchDrafts((prev) => ({
                              ...prev,
                              [s.orderId]: { ...draft, current: e.target.value },
                            }))}
                          >
                            <option value="booked">Booked</option>
                            <option value="pickup">Picked Up</option>
                            <option value="transit">In Transit</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled (Unpaid)</option>
                          </select>
                          <input
                            className="input-n8n"
                            style={{ flex: '1 1 150px', minWidth: 140, color: '#171914', background: '#ffffff' }}
                            placeholder="Paste courier tracking #"
                            value={draft.trackingNumber}
                            onChange={(e) => setDispatchDrafts((prev) => ({
                              ...prev,
                              [s.orderId]: { ...draft, trackingNumber: e.target.value },
                            }))}
                          />
                          <button
                            type="button"
                            className="admin-save-btn"
                            disabled={shipmentsLoading}
                            style={hasUnsaved ? { background: '#65a30d', color: '#ffffff', flex: '0 0 auto' } : { flex: '0 0 auto' }}
                            onClick={() => handleDispatchUpdate({
                              orderId: s.orderId,
                              current: draft.current,
                              trackingNumber: draft.trackingNumber,
                            })}
                          >
                            {shipmentsLoading ? 'Saving…' : (hasUnsaved ? 'Save Change' : 'Update')}
                          </button>
                        </div>
                      );
                    })()}
                    {/* Seller Cancel Unpaid Order action */}
                    {s.current !== 'delivered' && s.current !== 'cancelled' && (
                      <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed rgba(28,25,23,0.1)' }}>
                        {cancelConfirmOrderId === s.orderId ? (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#991b1b' }}>
                              Cancel order (no payment received)?
                            </span>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                disabled={shipmentsLoading}
                                onClick={async () => {
                                  setCancelConfirmOrderId('');
                                  await handleDispatchUpdate({
                                    orderId: s.orderId,
                                    current: 'cancelled',
                                    trackingNumber: draft.trackingNumber || s.trackingNumber || '',
                                  });
                                  dispatchBackendN8NEvent('order.cancelled', {
                                    orderId: s.orderId,
                                    cancelledBy: 'seller',
                                    sellerEmail: user?.email || '',
                                    reason: 'No payment received',
                                  }).catch(() => {});
                                }}
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: 999,
                                  border: 'none',
                                  background: '#dc2626',
                                  color: '#ffffff',
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                Yes, Cancel Order
                              </button>
                              <button
                                type="button"
                                onClick={() => setCancelConfirmOrderId('')}
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: 999,
                                  border: '1px solid rgba(28,25,23,0.16)',
                                  background: '#ffffff',
                                  color: '#44403c',
                                  fontSize: '0.7rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                Keep
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setCancelConfirmOrderId(s.orderId)}
                            style={{
                              padding: '4px 10px',
                              borderRadius: 999,
                              border: '1px solid rgba(220,38,38,0.35)',
                              background: 'rgba(239,68,68,0.06)',
                              color: '#b91c1c',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            Cancel Order (No Payment)
                          </button>
                        )}
                      </div>
                    )}
                    {(portal || link) && (
                      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
                        {portal && (
                          <button
                            type="button"
                            onClick={() => openExternalUrl(portal)}
                            style={{ background: 'none', border: 'none', padding: 0, fontSize: '0.74rem', color: '#44403c', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}
                          >
                            Book / Open {s.courierName} ↗
                          </button>
                        )}
                        {link && (
                          <button
                            type="button"
                            onClick={() => openExternalUrl(link)}
                            style={{ background: 'none', border: 'none', padding: 0, fontSize: '0.74rem', color: '#4f46e5', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
                          >
                            Open carrier trail ↗
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeAdminTab === 'helpbot' && (
          <div className="n8n-console-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
            <SellerSupportBotPanel
              userName={user?.name || ''}
              sellerItems={
                isPrimaryOwner
                  ? items
                  : items.filter((it) => {
                      const e = String(user?.email || '').trim().toLowerCase();
                      const p = digitsOnly(user?.phone);
                      return (e && String(it.ownerEmail || '').trim().toLowerCase() === e)
                        || (p && p.length >= 6 && digitsOnly(it.ownerPhone) === p);
                    })
              }
              catalogItems={items}
            />
          </div>
        )}

        {activeAdminTab === 'users' && (
          <div className="n8n-console-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
            <div className="admin-live-banner">
              {canCreateUsers
                ? 'Add or delete other accounts on the Users sheet. The account you are signed in with stays. A shared email does not make two phones the same account.'
                : 'You can see accounts here. Only the shop account can add or delete a user, and that change is saved on the Users sheet.'}
            </div>
            {usersNote && (
              <div className="admin-note">
                <p style={{ fontSize: '0.78rem', color: '#57534e', margin: 0 }}>{usersNote}</p>
              </div>
            )}
            {canCreateUsers && (
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1.2fr 0.9fr auto', gap: 8, marginTop: 12 }}>
              <input className="input-n8n" placeholder="Name" value={newAccount.name} onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })} />
              <input className="input-n8n" placeholder="09…" inputMode="tel" value={newAccount.phone} onChange={(e) => setNewAccount({ ...newAccount, phone: e.target.value })} />
              <input className="input-n8n" placeholder="Email (optional)" type="email" value={newAccount.email} onChange={(e) => setNewAccount({ ...newAccount, email: e.target.value })} />
              <select className="input-n8n" value={newAccount.role} onChange={(e) => setNewAccount({ ...newAccount, role: e.target.value })}>
                <option value={ROLE_KEEPER}>Shop Keeper</option>
                <option value={ROLE_OWNER}>Business Owner</option>
              </select>
              <button type="button" className="admin-save-btn" onClick={handleAddAccount} disabled={usersLoading}>
                <Plus size={14} /> Add
              </button>
            </div>
            )}
            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sheetUsers.length === 0 && !usersLoading && (
                <p style={{ fontSize: '0.8rem', color: '#57534e' }}>No accounts on the Users sheet yet.</p>
              )}
              {sheetUsers.map((account) => {
                const signedIn = isOwnAccount(user, account);
                const emailKey = String(account.email || '').trim().toLowerCase();
                const sharedEmail = Boolean(emailKey) && sheetUsers.filter((row) => (
                  String(row.email || '').trim().toLowerCase() === emailKey
                )).length > 1;
                return (
                  <div key={`${account.phone}-${account.role}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 12, background: '#f6f3ee' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, color: '#1c1917' }}>{account.name || 'Staff'}</div>
                      <div style={{ fontSize: '0.75rem', color: '#57534e' }}>
                        {account.phone} · {account.role} · {account.active === 'No' ? 'Inactive' : 'Active'}
                        {account.email ? ` · ${account.email}` : ''}
                        {sharedEmail ? ' · Shared email' : ''}
                      </div>
                    </div>
                    {signedIn ? (
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#57534e' }}>Signed in</span>
                    ) : canDeleteUsers ? (
                      <button
                        type="button"
                        className="admin-close-btn"
                        aria-label={`Delete ${account.name || account.phone}`}
                        disabled={usersLoading}
                        title="Delete account"
                        onClick={() => handleDeleteAccount(account)}
                      >
                        <Trash2 size={16} />
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Admin-Only Tab: Individual Activity & Issue Monitor Log (strictly hidden from non-admin users) */}
        {isPrimaryOwner && activeAdminTab === 'monitor' && (
          <div className="n8n-console-body" style={{ display: 'flex', flexDirection: 'column', maxHeight: '72vh', overflow: 'hidden' }}>
            <div className="admin-live-banner">
              <strong>Activity &amp; Issue Monitor</strong> shows activity recorded on this device. Filter for errors, order updates, or cancellations.
            </div>

            {(() => {
              const issueCount = activityLogs.filter(isIssueEntry).length;
              const orderCount = activityLogs.filter((e) => String(e.eventType || '').startsWith('order.') || String(e.eventType || '').startsWith('dispatch.')).length;
              const filters = [
                { id: 'all', label: `All (${activityLogs.length})` },
                { id: 'issues', label: `Issues / Needs Help (${issueCount})` },
                { id: 'orders', label: `Orders & Dispatch (${orderCount})` },
              ];
              const q = activityQuery.trim().toLowerCase();
              const filtered = activityLogs.filter((entry) => {
                if (activityFilter === 'issues' && !isIssueEntry(entry)) return false;
                if (activityFilter === 'orders' && !String(entry.eventType || '').startsWith('order.') && !String(entry.eventType || '').startsWith('dispatch.')) return false;
                if (!q) return true;
                return [entry.actorName, entry.actorEmail, entry.actorPhone, entry.orderId, entry.eventType, entry.summary, entry.detail]
                  .some((v) => String(v || '').toLowerCase().includes(q));
              });
              return (
                <>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
                    <input
                      className="input-n8n"
                      style={{ flex: '1 1 200px' }}
                      placeholder="Filter by name, email, phone, Order ID, or issue..."
                      value={activityQuery}
                      onChange={(e) => {
                        setActivityQuery(e.target.value);
                        setActivityVisibleCount(15);
                      }}
                    />
                    <button
                      type="button"
                      className="admin-reset-btn"
                      onClick={() => {
                        setActivityLogs(getActivityLogs());
                      }}
                    >
                      <RefreshCw size={12} /> Refresh
                    </button>
                    {activityLogs.length > 0 && (
                      <button
                        type="button"
                        className="admin-reset-btn"
                        onClick={() => {
                          clearActivityLogs();
                          setActivityLogs([]);
                          onShowToast('Cleared monitor log');
                        }}
                      >
                        <Trash2 size={12} /> Clear
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                    {filters.map((f) => {
                      const active = activityFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setActivityFilter(f.id);
                            setActivityVisibleCount(15);
                          }}
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '5px 10px',
                            borderRadius: 999,
                            border: '1px solid rgba(28,25,23,0.12)',
                            background: active ? '#1c1917' : '#f6f3ee',
                            color: active ? '#f6f3ee' : '#44403c',
                            cursor: 'pointer',
                          }}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      marginTop: 10,
                      flex: 1,
                      minHeight: 160,
                      maxHeight: '46vh',
                      overflowY: 'auto',
                      WebkitOverflowScrolling: 'touch',
                      overscrollBehavior: 'contain',
                      paddingRight: 4,
                    }}
                  >
                    {filtered.length === 0 ? (
                      <p style={{ fontSize: '0.78rem', color: '#57534e' }}>
                        No matching activity entries yet. Events will appear here automatically as buyers and sellers sign in, place/cancel orders, update dispatch, or share shops.
                      </p>
                    ) : (
                      filtered.slice(0, activityVisibleCount).map((entry) => {
                        const sevStyle =
                          entry.severity === 'error'
                            ? { bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.3)', badgeBg: '#fee2e2', badgeColor: '#b91c1c', label: 'Error' }
                            : entry.severity === 'warning'
                              ? { bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.32)', badgeBg: '#fef3c7', badgeColor: '#92400e', label: 'Attention' }
                              : entry.severity === 'success'
                                ? { bg: 'rgba(16,185,129,0.06)', border: 'rgba(16,185,129,0.22)', badgeBg: '#d1fae5', badgeColor: '#047857', label: 'OK' }
                                : { bg: '#f6f3ee', border: 'rgba(28,25,23,0.08)', badgeBg: '#e7e5e4', badgeColor: '#44403c', label: 'Info' };
                        const helpLinks = buyerContactLinks({ phone: entry.actorPhone });
                        return (
                          <div
                            key={entry.id}
                            style={{
                              padding: '9px 11px',
                              borderRadius: 12,
                              background: sevStyle.bg,
                              border: `1px solid ${sevStyle.border}`,
                              fontSize: '0.75rem',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.66rem', fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: sevStyle.badgeBg, color: sevStyle.badgeColor }}>
                                  {sevStyle.label}
                                </span>
                                <strong style={{ color: '#1c1917' }}>{entry.summary || entry.eventType}</strong>
                              </div>
                              <span style={{ fontSize: '0.67rem', color: '#78716c' }}>
                                {new Date(entry.timestamp).toLocaleString()}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.7rem', color: '#57534e', marginTop: 3 }}>
                              {[entry.actorName, entry.actorEmail, entry.actorPhone, entry.actorRole, entry.orderId && `Order ${entry.orderId}`].filter(Boolean).join(' · ')}
                            </div>
                            {entry.detail && (
                              <div style={{ fontSize: '0.7rem', color: '#44403c', marginTop: 3 }}>
                                {entry.detail}
                              </div>
                            )}
                            {helpLinks.length > 0 && (
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                                {helpLinks.map((c) => (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => openExternalUrl(c.url)}
                                    style={{
                                      fontSize: '0.66rem',
                                      fontWeight: 700,
                                      padding: '3px 8px',
                                      borderRadius: 999,
                                      border: 'none',
                                      background: c.color,
                                      color: '#ffffff',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    Assist via {c.label} ↗
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                    {filtered.length > activityVisibleCount && (
                      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, padding: '8px 0 4px' }}>
                        <span style={{ fontSize: '0.7rem', color: '#78716c' }}>
                          Showing {Math.min(activityVisibleCount, filtered.length)} of {filtered.length}
                        </span>
                        <button
                          type="button"
                          className="admin-reset-btn"
                          onClick={() => setActivityVisibleCount((c) => c + 20)}
                        >
                          Load 20 More
                        </button>
                      </div>
                    )}
                    {filtered.length > 15 && activityVisibleCount >= filtered.length && (
                      <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0 4px' }}>
                        <button
                          type="button"
                          className="admin-reset-btn"
                          onClick={() => setActivityVisibleCount(15)}
                        >
                          Show Latest 15 Only
                        </button>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* Tab 4: Backend Automation (n8n) */}
        {activeAdminTab === 'n8n' && (
          <div className="n8n-console-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
            <div className="admin-note">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#1c1917', fontWeight: 700, fontSize: '0.88rem' }}>
                <Radio size={16} />
                <span>Internal Backend Automation (Hidden from Public Users)</span>
              </div>
              <p style={{ fontSize: '0.78rem', color: '#57534e', marginTop: 4, lineHeight: 1.4 }}>
                This automation engine executes purely in the backend. When customers place orders or save items on the Trendy mobile app, structured payloads are automatically routed to your n8n workflow nodes.
              </p>
            </div>

            {!backendEditor ? (
              <div className="admin-note">
                <p style={{ fontSize: '0.82rem', color: '#1c1917', fontWeight: 700, margin: 0 }}>
                  Backend automation is locked.
                </p>
                <p style={{ fontSize: '0.78rem', color: '#57534e', marginTop: 6, lineHeight: 1.45 }}>
                  Business owners can run the shop. Automation settings stay with the account that set them up.
                </p>
              </div>
            ) : (
            <form onSubmit={handleSaveN8NConfig} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-group-n8n">
                <label className="form-label-n8n">n8n Backend Webhook URL</label>
                <input
                  type="url"
                  className="input-n8n"
                  value={n8nConfig.webhookUrl}
                  onChange={(e) => setN8nConfig({ ...n8nConfig, webhookUrl: e.target.value })}
                />
              </div>

              <div className="form-group-n8n">
                <label className="form-label-n8n">Authentication Token (X-Trendy-Backend-Secret)</label>
                <input
                  type="text"
                  className="input-n8n"
                  value={n8nConfig.secretToken}
                  onChange={(e) => setN8nConfig({ ...n8nConfig, secretToken: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="submit"
                  style={{
                    background: '#1c1917',
                    color: '#f6f3ee',
                    padding: '8px 16px',
                    borderRadius: 8,
                    fontSize: '0.82rem',
                    fontWeight: 600
                  }}
                >
                  Save Automation Settings
                </button>

                <button
                  type="button"
                  onClick={handleTestN8N}
                  disabled={isTestingN8N}
                  style={{
                    background: '#fff',
                    border: '1px solid rgba(28, 25, 23, 0.12)',
                    color: '#1c1917',
                    padding: '8px 16px',
                    borderRadius: 8,
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  <Send size={13} />
                  <span>{isTestingN8N ? 'Sending...' : 'Test n8n Webhook Node'}</span>
                </button>
              </div>
            </form>
            )}

            {backendEditor && (
            <div style={{ marginTop: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span className="form-label-n8n">Backend Event Stream ({logs.length})</span>
                {backendEditor && logs.length > 0 && (
                  <button
                    onClick={() => { clearBackendLogs(); setLogs([]); setSelectedLog(null); }}
                    style={{ color: '#ef4444', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: 4 }}
                  >
                    <Trash2 size={12} /> Clear Stream
                  </button>
                )}
              </div>

              <div className="logs-box-n8n">
                {logs.length === 0 ? (
                  <div style={{ padding: '16px', textAlign: 'center', color: '#64748b' }}>
                    No backend events dispatched yet.
                  </div>
                ) : (
                  logs.map((log) => (
                    <div
                      key={log.id}
                      className="log-item-row"
                      onClick={() => setSelectedLog(selectedLog?.id === log.id ? null : log)}
                      style={{ cursor: 'pointer', background: selectedLog?.id === log.id ? '#efece6' : 'transparent' }}
                    >
                      <div>
                        <span style={{ color: '#1c1917', fontWeight: 600, marginRight: 8 }}>{log.eventType}</span>
                        <span style={{ color: '#64748b' }}>{log.timestamp}</span>
                      </div>
                      <span className={`log-status-badge ${log.status.includes('delivered') ? 'status-delivered' : 'status-simulated'}`}>
                        {log.status}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {selectedLog && (
                <div style={{ marginTop: 10, background: '#f6f3ee', border: '1px solid rgba(28,25,23,0.08)', borderRadius: 8, padding: 12, color: '#1c1917' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', color: '#38bdf8', marginBottom: 6 }}>
                    <Code2 size={13} />
                    <span>Payload: {selectedLog.id}</span>
                  </div>
                  <pre style={{ color: '#a5f3fc', fontSize: '0.72rem', overflowX: 'auto', maxHeight: 150, fontFamily: 'var(--font-mono)' }}>
                    {JSON.stringify(selectedLog.payload, null, 2)}
                  </pre>
                </div>
              )}
            </div>
            )}
          </div>
        )}
      </div>
      <OrderSlipModal
        source={slipSource}
        sellerProfile={sellerProfile}
        onClose={() => setSlipSource(null)}
        onToast={onShowToast}
      />
    </div>
  );
}
