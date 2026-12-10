// Trendy Catalog Data & Admin Storage Service
// Connects to local Ecomerce/Admin backend or uses persisted reactive store

import { persistableCatalog } from './catalogImages';
import { markCurrencyMmk, migrateCatalogToMmk } from './currency';

const STORAGE_KEY = 'trendy_admin_catalog_items';

export const SHOWCASE_ITEMS = [
  {
    id: 901,
    name: "Australian Merino Wool Throw",
    category_slug: "home",
    category_name: "Home & Living",
    type: "physical",
    demoOnly: true,
    price: 180000,
    original_price: null,
    sourceCurrency: "AUD",
    sourcePrice: 120,
    locationCountry: "Australia",
    locationCity: "Sydney",
    ownerEmail: "kyawzin.ccna@gmail.com",
    ownerName: "Trendy Official Showcase",
    rating: 4.9,
    reviews_count: 28,
    stock: 10,
    condition: "brand_new",
    image: "images/showcase-au-merino.png",
    photos: ["images/showcase-au-merino.png"],
    badge: "Showcase · Preview",
    badge_type: "accent",
    visible: true,
    featured: true,
    description: "Soft 100% Australian merino wool throw blanket crafted in oatmeal & cream tones. Regional showcase post by Admin — display only.",
    specs: {
      Material: "100% Australian Merino Wool",
      Origin: "Sydney, Australia",
      Status: "Showcase Only (Not for Sale)"
    }
  },
  {
    id: 902,
    name: "Barista Espresso Machine (Pre-loved)",
    category_slug: "secondhand",
    category_name: "Secondhand",
    type: "physical",
    demoOnly: true,
    price: 570000,
    original_price: null,
    sourceCurrency: "AUD",
    sourcePrice: 380,
    locationCountry: "Australia",
    locationCity: "Melbourne",
    localCollect: true,
    pickupArea: "Melbourne CBD",
    ownerEmail: "kyawzin.ccna@gmail.com",
    ownerName: "Trendy Official Showcase",
    rating: 4.8,
    reviews_count: 19,
    stock: 1,
    condition: "like_new",
    image: "images/showcase-au-espresso.png",
    photos: ["images/showcase-au-espresso.png"],
    badge: "Showcase · Preview",
    badge_type: "accent",
    visible: true,
    featured: true,
    description: "Gently used brushed stainless-steel espresso maker for home baristas in Melbourne. Regional showcase post by Admin — display only.",
    specs: {
      Condition: "Secondhand · Like New",
      Pickup: "Melbourne CBD, Australia",
      Status: "Showcase Only (Not for Sale)"
    }
  },
  {
    id: 903,
    name: "Bangkok Botanical Skincare Set",
    category_slug: "beauty",
    category_name: "Beauty & Skincare",
    type: "physical",
    demoOnly: true,
    price: 154800,
    original_price: null,
    sourceCurrency: "THB",
    sourcePrice: 1290,
    locationCountry: "Thailand",
    locationCity: "Bangkok",
    ownerEmail: "kyawzin.ccna@gmail.com",
    ownerName: "Trendy Official Showcase",
    rating: 4.9,
    reviews_count: 34,
    stock: 15,
    condition: "brand_new",
    image: "images/showcase-th-skincare.png",
    photos: ["images/showcase-th-skincare.png"],
    badge: "Showcase · Preview",
    badge_type: "accent",
    visible: true,
    featured: true,
    description: "Hydrating herbal essence dropper serum & soothing cream jar curated from Bangkok boutiques. Regional showcase post by Admin — display only.",
    specs: {
      Origin: "Bangkok, Thailand",
      Formulation: "Botanical Spa Blend",
      Status: "Showcase Only (Not for Sale)"
    }
  },
  {
    id: 904,
    name: "Chiang Mai Artisan Ceramic Tea Set",
    category_slug: "home",
    category_name: "Home & Living",
    type: "physical",
    demoOnly: true,
    price: 106800,
    original_price: null,
    sourceCurrency: "THB",
    sourcePrice: 890,
    locationCountry: "Thailand",
    locationCity: "Chiang Mai",
    ownerEmail: "kyawzin.ccna@gmail.com",
    ownerName: "Trendy Official Showcase",
    rating: 4.95,
    reviews_count: 22,
    stock: 8,
    condition: "brand_new",
    image: "images/showcase-th-ceramic.png",
    photos: ["images/showcase-th-ceramic.png"],
    badge: "Showcase · Preview",
    badge_type: "accent",
    visible: true,
    featured: true,
    description: "Hand-thrown matte celadon teapot and matching tasting cups on a pale wood tray from Chiang Mai. Regional showcase post by Admin — display only.",
    specs: {
      Craft: "Chiang Mai Stoneware",
      Origin: "Chiang Mai, Thailand",
      Status: "Showcase Only (Not for Sale)"
    }
  },
  {
    id: 905,
    name: "Shan Highlands Specialty Coffee",
    category_slug: "groceries",
    category_name: "Food & Groceries",
    type: "physical",
    demoOnly: true,
    price: 35000,
    original_price: null,
    sourceCurrency: "MMK",
    sourcePrice: 35000,
    locationCountry: "Myanmar",
    locationCity: "Yangon",
    ownerEmail: "kyawzin.ccna@gmail.com",
    ownerName: "Trendy Official Showcase",
    rating: 4.9,
    reviews_count: 41,
    stock: 20,
    condition: "brand_new",
    image: "images/showcase-mm-coffee.png",
    photos: ["images/showcase-mm-coffee.png"],
    badge: "Showcase · Preview",
    badge_type: "accent",
    visible: true,
    featured: true,
    description: "Single-origin washed Arabica beans roasted fresh in Myanmar with caramel & citrus tasting notes. Regional showcase post by Admin — display only.",
    specs: {
      Origin: "Shan State / Yangon, Myanmar",
      Roast: "Medium Artisan Roast",
      Status: "Showcase Only (Not for Sale)"
    }
  },
  {
    id: 906,
    name: "Remote IT, Legal & Advisory Desk",
    category_slug: "services",
    category_name: "Remote Services & Jobs",
    type: "service",
    demoOnly: true,
    price: 127500,
    original_price: null,
    sourceCurrency: "AUD",
    sourcePrice: 85,
    locationCountry: "Remote",
    locationCity: "Worldwide · Zoom",
    ownerEmail: "kyawzin.ccna@gmail.com",
    ownerName: "Trendy Official Showcase",
    rating: 5.0,
    reviews_count: 16,
    stock: 10,
    condition: "new",
    image: "images/showcase-remote-it.png",
    photos: ["images/showcase-remote-it.png"],
    badge: "Showcase · Preview",
    badge_type: "accent",
    visible: true,
    featured: true,
    description: "Example remote IT support, legal consulting, translation, or online freelance listing. Independent providers post & set their own rates here. Display only.",
    specs: {
      Availability: "Worldwide · Zoom / Call",
      Delivery: "Remote Digital Session",
      Status: "Showcase Only (Not for Sale)"
    }
  }
];

export const INITIAL_ITEMS = [
  ...SHOWCASE_ITEMS,
  {
    id: 1,
    name: "Studio Wireless ANC Headphones",
    category_slug: "hardware",
    category_name: "Audio Tech",
    type: "physical",
    price: 1220000,
    original_price: 1400000,
    rating: 4.9,
    reviews_count: 128,
    stock: 14,
    condition: "brand_new",
    image: "images/headset.jpg",
    badge: "Trending • Ships Today",
    badge_type: "success",
    visible: true,
    featured: true,
    description: "Studio-grade planar magnetic drivers with active noise cancellation, carbon fiber chassis, and ambient acoustic isolation for audiophile environments.",
    specs: {
      "Driver Unit": "40mm Planar Titanium",
      "Frequency": "10Hz - 48kHz",
      "Battery Life": "42 Hours Continuous",
      "Connectivity": "Bluetooth 5.4 / Lossless USB-C"
    }
  },
  {
    id: 5,
    name: "Pro Wireless Earbuds",
    category_slug: "hardware",
    category_name: "Audio Tech",
    type: "physical",
    price: 660000,
    original_price: 770000,
    rating: 4.92,
    reviews_count: 94,
    stock: 11,
    condition: "brand_new",
    image: "images/headset.jpg",
    badge: "Audio Pick",
    badge_type: "accent",
    description: "Ultra-compact true wireless in-ear monitors with adaptive spatial audio head tracking, transparency mode, and titanium ceramic drivers.",
    specs: {
      "Acoustic Architecture": "Beryllium 11mm Dual Driver",
      "Noise Cancellation": "Hybrid Active ANC -45dB",
      "Battery Life": "36 Hours with Charging Vault",
      "Water Resistance": "IPX7 Hydro-Shield"
    }
  },
  {
    id: 2,
    name: "Trendy VIP Gift Voucher",
    category_slug: "digital",
    category_name: "Digital & Vouchers",
    type: "digital",
    price: 665000,
    original_price: null,
    rating: 5.0,
    reviews_count: 84,
    stock: 999,
    condition: "digital_license",
    image: "images/keypass.jpg",
    badge: "Instant Digital Delivery",
    badge_type: "cyber",
    description: "Decentralized cryptographic access pass unlocking VIP cloud compute pipelines and premium ecosystem perks.",
    specs: {
      "Token Format": "ERC-721 Hybrid Hash",
      "Delivery": "Instant Automated Webhook",
      "Validity": "Perpetual VIP Access"
    }
  },
  {
    id: 3,
    name: "Titanium Smart Watch",
    category_slug: "smart_tech",
    category_name: "Smart Devices",
    type: "physical",
    price: 2170000,
    original_price: 2450000,
    rating: 4.85,
    reviews_count: 96,
    stock: 6,
    condition: "brand_new",
    image: "images/smartwatch.jpg",
    badge: "Limited • 6 Remaining",
    badge_type: "warning",
    description: "Aerospace-grade titanium smart timepiece with micro-OLED dynamic holographic display, ECG monitoring, and sapphire crystal.",
    specs: {
      "Case Material": "Grade 5 Titanium",
      "Glass": "Double Domed Sapphire Crystal",
      "Sensors": "BioPulse ECG, SpO2, Barometer",
      "Water Resistance": "100m / 10 ATM"
    }
  },
  {
    id: 4,
    name: "Smart Home Ambient Speaker",
    category_slug: "home",
    category_name: "Home & Living",
    type: "hardware_iot",
    price: 1660000,
    original_price: 1820000,
    rating: 4.95,
    reviews_count: 42,
    stock: 9,
    condition: "brand_new",
    image: "images/orb.jpg",
    badge: "Staff Pick",
    badge_type: "accent",
    description: "Magnetic levitation ambient IoT orb with dynamic neural visualizer core. Syncs with backend automation to display real-time operational pulses.",
    specs: {
      "Levitation": "25mm Magnetic Suspension",
      "Illumination": "Dynamic ARGB Neural Array",
      "Connectivity": "Wi-Fi 6 / Bluetooth LE"
    }
  },
  {
    id: 11,
    name: "MacBook Air 13",
    category_slug: "devices",
    category_name: "Mac & iPhone",
    type: "physical",
    price: 5290000,
    original_price: 5690000,
    rating: 4.8,
    reviews_count: 186,
    stock: 8,
    condition: "brand_new",
    image: "images/macbook-air-13.png",
    photos: ["images/macbook-air-13.png"],
    badge: "Ships Today",
    badge_type: "success",
    visible: true,
    featured: true,
    description: "13-inch thin aluminum laptop for daily work, class, and travel. Fanless, all-day battery, and a bright Liquid Retina display.",
    specs: {
      "Display": "13.6-inch Liquid Retina",
      "Chip": "M4",
      "Memory": "16GB unified",
      "Storage": "256GB SSD"
    }
  },
  {
    id: 12,
    name: "MacBook Air 15",
    category_slug: "devices",
    category_name: "Mac & iPhone",
    type: "physical",
    price: 6890000,
    original_price: 7490000,
    rating: 4.7,
    reviews_count: 112,
    stock: 6,
    condition: "brand_new",
    image: "images/macbook-air-15.png",
    photos: ["images/macbook-air-15.png"],
    badge: "Bigger Screen",
    badge_type: "accent",
    visible: true,
    description: "15-inch MacBook Air with a wider workspace, midnight finish, and the same thin fanless body.",
    specs: {
      "Display": "15.3-inch Liquid Retina",
      "Chip": "M4",
      "Memory": "16GB unified",
      "Storage": "512GB SSD"
    }
  },
  {
    id: 13,
    name: "MacBook Pro 14",
    category_slug: "devices",
    category_name: "Mac & iPhone",
    type: "physical",
    price: 9450000,
    original_price: 9990000,
    rating: 4.9,
    reviews_count: 154,
    stock: 5,
    condition: "brand_new",
    image: "images/macbook-pro-14.png",
    photos: ["images/macbook-pro-14.png"],
    badge: "Pro Pick",
    badge_type: "accent",
    visible: true,
    description: "14-inch MacBook Pro for photo, video, and long work sessions. Liquid Retina XDR display and all-day battery.",
    specs: {
      "Display": "14.2-inch Liquid Retina XDR",
      "Chip": "M4 Pro",
      "Memory": "24GB unified",
      "Storage": "512GB SSD"
    }
  },
  {
    id: 14,
    name: "MacBook Pro 16",
    category_slug: "devices",
    category_name: "Mac & iPhone",
    type: "physical",
    price: 14800000,
    original_price: 15600000,
    rating: 4.9,
    reviews_count: 68,
    stock: 3,
    condition: "brand_new",
    image: "images/macbook-pro-16.png",
    photos: ["images/macbook-pro-16.png"],
    badge: "Limited • 3 Left",
    badge_type: "warning",
    visible: true,
    description: "16-inch MacBook Pro in space black. Large XDR display for editing, design, and studio work.",
    specs: {
      "Display": "16.2-inch Liquid Retina XDR",
      "Chip": "M4 Max",
      "Memory": "36GB unified",
      "Storage": "1TB SSD"
    }
  },
  {
    id: 15,
    name: "MacBook Air Starlight",
    category_slug: "devices",
    category_name: "Mac & iPhone",
    type: "physical",
    price: 4990000,
    original_price: 5390000,
    rating: 4.6,
    reviews_count: 91,
    stock: 10,
    condition: "brand_new",
    image: "images/macbook-air-starlight.png",
    photos: ["images/macbook-air-starlight.png"],
    badge: "Starlight",
    badge_type: "accent",
    visible: true,
    description: "Starlight gold MacBook Air 13. Light aluminum body for notes, browsing, and everyday carry.",
    specs: {
      "Finish": "Starlight",
      "Display": "13.6-inch Liquid Retina",
      "Chip": "M4",
      "Storage": "256GB SSD"
    }
  },
  {
    id: 16,
    name: "iPhone Duo",
    category_slug: "devices",
    category_name: "Mac & iPhone",
    type: "physical",
    price: 6400000,
    original_price: 6900000,
    rating: 4.8,
    reviews_count: 73,
    stock: 7,
    condition: "brand_new",
    image: "images/iphone-duo.png",
    photos: ["images/iphone-duo.png"],
    badge: "Pair Set",
    badge_type: "success",
    visible: true,
    description: "A matched pair of iPhones sold together. Same finish, same storage, ready for two people in one order.",
    specs: {
      "Set": "Two phones",
      "Display": "6.3-inch each",
      "Storage": "256GB each",
      "Finish": "Silver pair"
    }
  },
  {
    id: 17,
    name: "iPhone 18",
    category_slug: "devices",
    category_name: "Mac & iPhone",
    type: "physical",
    price: 4250000,
    original_price: 4590000,
    rating: 4.9,
    reviews_count: 240,
    stock: 12,
    condition: "brand_new",
    image: "images/iphone-18.png",
    photos: ["images/iphone-18.png"],
    badge: "New",
    badge_type: "success",
    visible: true,
    featured: true,
    description: "iPhone 18 in starlight. Bright display, all-day battery, and a camera built for daylight and night shots.",
    specs: {
      "Display": "6.3-inch",
      "Chip": "A19",
      "Storage": "256GB",
      "Finish": "Starlight"
    }
  }
];

export const CATEGORIES = [
  { id: "all", name: "All Trendy", icon: "Sparkles" },
  { id: "devices", name: "Mac & iPhone", icon: "Laptop" },
  { id: "hardware", name: "Audio Tech", icon: "Headphones" },
  { id: "smart_tech", name: "Smart Devices", icon: "Watch" },
  { id: "fashion", name: "Fashion & Apparel", icon: "Shirt" },
  { id: "beauty", name: "Beauty & Skincare", icon: "Heart" },
  { id: "home", name: "Home & Living", icon: "Home" },
  { id: "groceries", name: "Food & Groceries", icon: "Coffee" },
  { id: "sports", name: "Sports & Outdoor", icon: "Dumbbell" },
  { id: "baby", name: "Baby & Toys", icon: "Baby" },
  { id: "health", name: "Health & Wellness", icon: "Pill" },
  { id: "auto", name: "Auto & Travel", icon: "Car" },
  { id: "digital", name: "Digital & Vouchers", icon: "Key" },
  { id: "services", name: "Remote Services & Jobs", icon: "Briefcase" },
  { id: "collectibles", name: "Collectibles", icon: "Cpu" },
  { id: "secondhand", name: "Secondhand", icon: "Repeat" }
];

const DEVICE_IDS = new Set([11, 12, 13, 14, 15, 16, 17, 901, 902, 903, 904, 905, 906]);

const LEGACY_NAMES = {
  'Trendy CyberPulse Studio ANC': { name: 'Studio Wireless ANC Headphones' },
  'Trendy AeroBeats Pro Studio Buds': { name: 'Pro Wireless Earbuds' },
  'Trendy Prime Genesis Pass': { name: 'Trendy VIP Gift Voucher', category_name: 'Digital & Vouchers' },
  'Trendy Chronos Titanium Watch': { name: 'Titanium Smart Watch' },
  'Trendy Aetherial AI Levitator': { name: 'Smart Home Ambient Speaker', category_slug: 'home', category_name: 'Home & Living' },
};

function withFamiliarNames(items) {
  return items.map((item) => (LEGACY_NAMES[item?.name] ? { ...item, ...LEGACY_NAMES[item.name] } : item));
}

function withDeviceListings(items) {
  const present = new Set(items.map((item) => item.id));
  const missing = INITIAL_ITEMS.filter((item) => DEVICE_IDS.has(item.id) && !present.has(item.id));
  return withFamiliarNames(missing.length ? [...items, ...missing] : items);
}

export function getStoredItems() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const migrated = withDeviceListings(migrateCatalogToMmk(parsed));
        markCurrencyMmk();
        const changed = migrated.length !== parsed.length || migrated.some((item, index) => (
          item.price !== parsed[index]?.price || item.original_price !== parsed[index]?.original_price
        ));
        if (changed) {
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(persistableCatalog(migrated))); } catch { /* keep memory copy */ }
        }
        return migrated;
      }
    }
  } catch (e) {
    console.error("Error reading stored items", e);
  }
  markCurrencyMmk();
  return INITIAL_ITEMS;
}

export function saveStoredItems(items, { notify = true } = {}) {
  const persistable = persistableCatalog(items);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
  } catch (error) {
    const quota = error?.name === 'QuotaExceededError' || error?.code === 22;
    throw new Error(quota
      ? 'Catalog storage is full. Uploaded photos are saved separately — click Upload again, then Save.'
      : 'Could not save the catalog.');
  }
  if (notify) {
    window.dispatchEvent(new CustomEvent('trendy-catalog-updated', { detail: persistable }));
  }
  return persistable;
}

export function resetCatalogToDefault() {
  localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new CustomEvent('trendy-catalog-updated', { detail: INITIAL_ITEMS }));
  return INITIAL_ITEMS;
}

/**
 * Generates a unique numeric ID using timestamp + random suffix
 * Prevents duplicate React key errors when adding items via Admin Panel
 */
export function generateUniqueId() {
  return Date.now() + Math.floor(Math.random() * 9999);
}

