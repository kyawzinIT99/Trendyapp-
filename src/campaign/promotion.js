export const marketplaceUrl = 'https://kyawzinit99.github.io/Trendyapp-/';

export const promotionSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['style'],
  properties: {
    style: { type: 'string', enum: ['catalog', 'flash'], description: 'Use catalog for general promotions or flash for a merchant-approved event with an end time.' },
    endsAt: { type: 'string', description: 'Required for flash. ISO date and time with Z or an explicit timezone offset, using the merchant’s confirmed deadline.' },
  },
};

export function normalizePromotion(input, now = Date.now()) {
  if (input?.style === 'catalog') return { style: 'catalog' };
  if (input?.style !== 'flash') throw new Error('Use the catalog or flash campaign style.');
  const deadline = input.endsAt;
  if (typeof deadline !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/.test(deadline)) {
    throw new Error('Supply a flash deadline with an explicit time zone.');
  }
  const utcDay = new Date(deadline.slice(0, 10) + 'T00:00:00Z');
  const end = Date.parse(deadline);
  if (!Number.isFinite(end) || !Number.isFinite(+utcDay) || utcDay.toISOString().slice(0, 10) !== deadline.slice(0, 10)) {
    throw new Error('Supply a valid flash deadline.');
  }
  if (end <= now) throw new Error('The flash deadline has passed.');
  return { style: 'flash', endsAt: new Date(end).toISOString().replace('.000Z', 'Z') };
}

export function readPromotionLink(search, now) {
  const params = new URLSearchParams(search);
  const style = params.get('promotions');
  if (!style) return null;
  try {
    return normalizePromotion({ style, endsAt: params.get('ends') }, now);
  } catch {
    return { style: 'catalog' };
  }
}

export function promotionListings(rows) {
  return (Array.isArray(rows) ? rows : []).filter((item) => {
    if (!item || item.id == null || item.visible === false || typeof item.name !== 'string' || !item.name.trim()) return false;
    const price = Number(item.price);
    if (!(typeof item.price === 'number' || (typeof item.price === 'string' && item.price.trim())) || !Number.isFinite(price) || price < 0) return false;
    return item.type === 'digital' || (Number.isFinite(Number(item.stock)) && Number(item.stock) > 0);
  });
}

export function lowStockQuantity(item) {
  if (!item || item.type === 'digital') return null;
  const stock = item.stock;
  if (typeof stock !== 'number' && typeof stock !== 'string') return null;
  const quantity = Number(stock);
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 4 ? quantity : null;
}

export function selectFlashIds(ids, seed) {
  const score = (id) => {
    let hash = seed | 0;
    for (const character of id) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
    return hash >>> 0;
  };
  const candidates = [...new Set(ids.map(String))].map((id) => ({ id, score: score(id) }));
  candidates.sort((a, b) => a.score - b.score || a.id.localeCompare(b.id));
  return new Set(candidates.slice(0, 3).map(({ id }) => id));
}
