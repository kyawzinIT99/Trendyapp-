const MODEL = '@cf/baai/bge-m3';
const EMBEDDING_SIZE = 1024;
const MAX_BODY_BYTES = 128 * 1024;
const MAX_PRODUCTS = 200;
const BATCH_SIZE = 24;
const MAX_CACHE_ENTRIES = 1500;
const MIN_SIMILARITY = 0.45;
const MAX_SCORE_GAP = 0.05;
const MAX_RESULTS = 6;

function json(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(body));
}

async function readSearch(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > MAX_BODY_BYTES) {
      request.resume();
      return null;
    }
    chunks.push(chunk);
  }
  const { query, products } = JSON.parse(Buffer.concat(chunks));
  if (typeof query !== 'string' || query.trim().length < 2 || query.length > 240 ||
      !Array.isArray(products) || products.length === 0 || products.length > MAX_PRODUCTS) {
    return null;
  }
  if (products.some(({ id, text } = {}) => (
    (typeof id !== 'string' && !Number.isSafeInteger(id)) ||
    (typeof id === 'string' && (!id || id.length > 80)) ||
    typeof text !== 'string' || !text.trim() || text.length > 900
  ))) return null;
  return { query: query.trim(), products };
}

function normalize(vector) {
  if (!Array.isArray(vector) || vector.length !== EMBEDDING_SIZE ||
      vector.some((value) => !Number.isFinite(value))) throw new Error('Invalid embedding');
  const norm = Math.hypot(...vector);
  if (!norm) throw new Error('Empty embedding');
  return Float32Array.from(vector, (value) => value / norm);
}

function similarity(a, b) {
  let score = 0;
  for (let index = 0; index < a.length; index++) score += a[index] * b[index];
  return score;
}

export function createCatalogSearch({ accountId, token, fetcher = fetch }) {
  const cache = new Map();
  const configured = /^[a-f0-9]{32}$/i.test(accountId || '') && Boolean(token?.trim());
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/embeddings`;

  async function getVectors(texts) {
    const vectors = new Map();
    for (const text of texts) {
      if (cache.has(text)) vectors.set(text, cache.get(text));
    }
    const missing = [...new Set(texts)].filter((text) => !vectors.has(text));
    const signal = AbortSignal.timeout(7000);
    for (let offset = 0; offset < missing.length; offset += BATCH_SIZE) {
      const batch = missing.slice(offset, offset + BATCH_SIZE);
      const upstream = await fetcher(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: MODEL, input: batch }),
        signal,
      });
      if (!upstream.ok) throw new Error('Workers AI unavailable');
      const { data } = await upstream.json();
      if (!Array.isArray(data) || data.length !== batch.length) throw new Error('Incomplete embeddings');
      const ordered = new Map(data.map(({ index, embedding }) => [index, normalize(embedding)]));
      for (const [index, text] of batch.entries()) {
        if (!ordered.has(index)) throw new Error('Invalid embedding index');
        const vector = ordered.get(index);
        vectors.set(text, vector);
        cache.set(text, vector);
        if (cache.size > MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
      }
    }
    return vectors;
  }

  return async (request, response, next) => {
    if (request.url?.split('?')[0] !== '/api/catalog-search') return next();
    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST');
      return json(response, 405, { error: 'Use POST.' });
    }
    if (request.headers['sec-fetch-site'] === 'cross-site' ||
        !/^application\/json(?:;|$)/i.test(request.headers['content-type'] || '')) {
      return json(response, 403, { error: 'Request must come from the storefront.' });
    }
    if (!configured) return json(response, 503, { error: 'Semantic search is not configured.' });
    let search;
    try {
      search = await readSearch(request);
    } catch {
      return json(response, 400, { error: 'Invalid search request.' });
    }
    if (!search) return json(response, 400, { error: 'Invalid search request.' });
    try {
      const { query, products } = search;
      const vectors = await getVectors([...products.map(({ text }) => text), query]);
      const ranked = products
        .map(({ id, text }) => ({ id, score: similarity(vectors.get(query), vectors.get(text)) }))
        .sort((a, b) => b.score - a.score);
      const minimumScore = Math.max(MIN_SIMILARITY, ranked[0].score - MAX_SCORE_GAP);
      const matches = ranked
        .filter(({ score }) => score >= minimumScore)
        .slice(0, MAX_RESULTS)
        .map(({ id }) => id);
      return json(response, 200, { matches });
    } catch {
      return json(response, 503, { error: 'Semantic search is temporarily unavailable.' });
    }
  };
}
