/** Australia, Thailand, and Myanmar all route through the unified Seller My Dispatch tracking flow. */

export const DELIVERY_COUNTRIES = ['Australia', 'Myanmar', 'Thailand'];

export const LOCATIONS = {
  Australia: [
    'New South Wales', 'Victoria', 'Queensland', 'Western Australia',
    'South Australia', 'Tasmania', 'Australian Capital Territory', 'Northern Territory',
  ],
  Myanmar: [
    'Ayeyarwady Region', 'Bago Region', 'Chin State', 'Kachin State',
    'Kayah State', 'Kayin State', 'Magway Region', 'Mandalay Region',
    'Mon State', 'Nay Pyi Taw Union Territory', 'Rakhine State',
    'Sagaing Region', 'Shan State', 'Tanintharyi Region', 'Yangon Region',
  ],
  Thailand: [
    'Bangkok', 'Chiang Mai', 'Chiang Rai', 'Chonburi',
    'Khon Kaen', 'Nakhon Ratchasima', 'Phuket', 'Songkhla',
  ],
};

const API = 'api';

const MYANMAR = [
  {
    id: 'mm-nationwide',
    labelKey: 'courier.mmNationwide',
    etaKey: 'courier.eta37',
    noteKey: 'courier.hiredNote',
    price: 8000,
    currency: 'MMK',
    tracking: API,
    places: '*',
  },
  {
    id: 'mm-city',
    labelKey: 'courier.mmCity',
    etaKey: 'courier.eta12',
    noteKey: 'courier.hiredNote',
    price: 5000,
    currency: 'MMK',
    tracking: API,
    places: ['Yangon Region', 'Mandalay Region', 'Nay Pyi Taw Union Territory'],
  },
  {
    id: 'mm-day',
    labelKey: 'courier.mmDay',
    etaKey: 'courier.etaSame',
    noteKey: 'courier.hiredNote',
    price: 3500,
    currency: 'MMK',
    tracking: API,
    places: ['Yangon Region'],
  },
  {
    id: 'mm-royal',
    labelKey: 'courier.mmRoyal',
    etaKey: 'courier.eta37',
    noteKey: 'courier.hiredNote',
    price: 7000,
    currency: 'MMK',
    tracking: API,
    places: '*',
  },
  {
    id: 'mm-ninja',
    labelKey: 'courier.mmNinja',
    etaKey: 'courier.eta12',
    noteKey: 'courier.hiredNote',
    price: 4500,
    currency: 'MMK',
    tracking: API,
    places: ['Yangon Region', 'Mandalay Region', 'Nay Pyi Taw Union Territory', 'Bago Region'],
  },
];

const THAILAND = [
  {
    id: 'th-flash',
    labelKey: 'courier.thFlash',
    etaKey: 'courier.etaTh2',
    noteKey: 'courier.hiredNote',
    price: 45,
    priceMmk: 5400,
    currency: 'THB',
    tracking: API,
    places: '*',
  },
  {
    id: 'th-kerry',
    labelKey: 'courier.thKerry',
    etaKey: 'courier.etaTh2',
    noteKey: 'courier.hiredNote',
    price: 50,
    priceMmk: 6000,
    currency: 'THB',
    tracking: API,
    places: '*',
  },
  {
    id: 'th-post',
    labelKey: 'courier.thPost',
    etaKey: 'courier.eta37',
    noteKey: 'courier.hiredNote',
    price: 35,
    priceMmk: 4200,
    currency: 'THB',
    tracking: API,
    places: '*',
  },
  {
    id: 'th-jt',
    labelKey: 'courier.thJt',
    etaKey: 'courier.etaTh1',
    noteKey: 'courier.hiredNote',
    price: 40,
    priceMmk: 4800,
    currency: 'THB',
    tracking: API,
    places: '*',
  },
];

const CHIANG_MAI = {
  id: 'cm-sameday',
  labelKey: 'courier.cmBike',
  etaKey: 'courier.etaSame',
  noteKey: 'courier.hiredNote',
  price: 35,
  priceMmk: 4200,
  currency: 'THB',
  tracking: API,
  places: ['Chiang Mai'],
};

const AUSTRALIA = [
  {
    id: 'au-post',
    labelKey: 'courier.auPost',
    etaKey: 'courier.etaAu35',
    noteKey: 'courier.hiredNote',
    price: 12,
    priceMmk: 18000,
    currency: 'AUD',
    tracking: API,
    places: '*',
  },
  {
    id: 'au-post-express',
    labelKey: 'courier.auPostExpress',
    etaKey: 'courier.eta12',
    noteKey: 'courier.hiredNote',
    price: 18,
    priceMmk: 27000,
    currency: 'AUD',
    tracking: API,
    places: '*',
  },
  {
    id: 'au-startrack',
    labelKey: 'courier.auStarTrack',
    etaKey: 'courier.etaTh2',
    noteKey: 'courier.hiredNote',
    price: 16,
    priceMmk: 24000,
    currency: 'AUD',
    tracking: API,
    places: '*',
  },
  {
    id: 'au-sendle',
    labelKey: 'courier.auSendle',
    etaKey: 'courier.etaAu35',
    noteKey: 'courier.hiredNote',
    price: 11,
    priceMmk: 16500,
    currency: 'AUD',
    tracking: API,
    places: [
      'New South Wales', 'Victoria', 'Queensland',
      'Western Australia', 'South Australia', 'Australian Capital Territory',
    ],
  },
  {
    id: 'au-dhl',
    labelKey: 'courier.auDhl',
    etaKey: 'courier.eta12',
    noteKey: 'courier.hiredNote',
    price: 22,
    priceMmk: 33000,
    currency: 'AUD',
    tracking: API,
    places: '*',
  },
];

export const LOCAL_COLLECT_OPTION = {
  id: 'local-collect',
  labelKey: 'courier.localCollect',
  etaKey: 'courier.etaCollect',
  noteKey: 'courier.collectNote',
  price: 0,
  priceMmk: 0,
  currency: 'MMK',
  tracking: 'api',
  places: '*',
  isLocalCollect: true,
};

export const DIGITAL_DELIVERY_OPTION = {
  id: 'digital-instant',
  labelKey: 'courier.digitalInstant',
  etaKey: 'courier.etaInstant',
  noteKey: 'courier.digitalNote',
  price: 0,
  priceMmk: 0,
  currency: 'MMK',
  tracking: 'api',
  places: '*',
  isDigital: true,
};

export const REMOTE_SERVICE_OPTION = {
  id: 'remote-service',
  labelKey: 'courier.remoteService',
  etaKey: 'courier.remoteServiceEta',
  noteKey: 'courier.remoteServiceNote',
  price: 0,
  priceMmk: 0,
  currency: 'AUD',
  tracking: 'api',
  places: '*',
  isService: true,
};

export function couriersFor(country, location) {
  if (!location) return [];
  if (country === 'Australia') {
    return AUSTRALIA.filter((courier) => courier.places === '*' || courier.places.includes(location));
  }
  if (country === 'Thailand') {
    const list = location === 'Chiang Mai' ? [CHIANG_MAI, ...THAILAND] : THAILAND;
    return list.filter((courier) => courier.places === '*' || courier.places.includes(location));
  }
  return MYANMAR.filter((courier) => courier.places === '*' || courier.places.includes(location));
}

export function feeInMmk(courier) {
  if (!courier) return 0;
  return courier.currency === 'MMK' ? courier.price : (courier.priceMmk || 0);
}

export function formatCourierPrice(courier) {
  if (!courier) return '';
  if (Number(courier.price) === 0) return 'Free';
  if (courier.currency === 'THB') return `฿${courier.price}`;
  if (courier.currency === 'AUD') return `A$${courier.price}`;
  return '';
}

export function courierTrailUrl(courierId, trackingNumber) {
  const number = encodeURIComponent(String(trackingNumber || '').trim());
  if (!number) return '';
  const pages = {
    'au-post': `https://auspost.com.au/mypost/track/#/details/${number}`,
    'au-post-express': `https://auspost.com.au/mypost/track/#/details/${number}`,
    'au-startrack': `https://startrack.com.au/track/details/${number}`,
    'au-sendle': `https://track.sendle.com/tracking?ref=${number}`,
    'au-dhl': `https://www.dhl.com/au-en/home/tracking.html?tracking-id=${number}`,
    'th-flash': `https://www.flashexpress.com/fle/tracking?se=${number}`,
    'th-kerry': `https://th.kerryexpress.com/en/track/?track=${number}`,
    'th-post': `https://track.thailandpost.co.th/?trackNumber=${number}`,
    'th-jt': `https://www.jtexpress.co.th/service/track?waybillNo=${number}`,
    'mm-royal': `https://www.royalx.net/track?waybill=${number}`,
    'mm-ninja': `https://www.ninjavan.co/en-mm/tracking?id=${number}`,
  };
  return pages[courierId] || '';
}

export function courierPortalUrl(courierId) {
  const portals = {
    'au-post': 'https://auspost.com.au/sending/send-within-australia',
    'au-post-express': 'https://auspost.com.au/sending/send-within-australia/express-post',
    'au-startrack': 'https://startrack.com.au/',
    'au-sendle': 'https://app.sendle.com/',
    'au-dhl': 'https://mydhl.express.dhl/au/en/home.html',
    'th-flash': 'https://www.flashexpress.com/',
    'th-kerry': 'https://th.kerryexpress.com/en/home',
    'th-post': 'https://www.thailandpost.co.th/un/home',
    'th-jt': 'https://www.jtexpress.co.th/',
    'mm-royal': 'https://www.royalx.net/',
    'mm-ninja': 'https://www.ninjavan.co/en-mm',
  };
  return portals[courierId] || '';
}
