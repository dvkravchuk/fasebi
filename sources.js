const TARIFEBI = 'https://tarifebi.ge';
const GAMIGE = 'https://gamige.com';
const DAZOGE = 'https://www.dazoge.info';

const FETCH_LIMIT = 30;
const CACHE_MS = 10 * 60 * 1000;
const cache = new Map();

async function getJson(url) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;

  const res = await fetch(url, {
    headers: { accept: 'application/json', 'user-agent': 'georgia-prices-mcp/1.0 (user-triggered price lookup)' },
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 404) return null;
  if (res.status === 429) throw new Error('too many requests, try again in a minute');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();

  // shortcut: drops the whole cache at 500 entries, use an LRU if many people share one server
  if (cache.size >= 500) cache.clear();
  cache.set(url, { at: Date.now(), data });
  return data;
}

const link = (base, path, params) => `${base}${path}?${new URLSearchParams(params)}`;

const cityFromUrl = (url) => url?.match(/(?:wolt\.com\/[a-z]+\/geo|glovoapp\.com\/[a-z]+\/ge)\/([a-z-]+)/)?.[1] ?? null;

function offer({ store, price, oldPrice, url, city }) {
  return {
    store,
    price,
    ...(oldPrice > price && { old_price: oldPrice }),
    city: city ?? 'unknown',
    ...(url && { url }),
  };
}

function tarifebiOffer(row, url, city) {
  const full = Number(row.original_price);
  return offer({ store: row.store_name, price: Number(row.sale_price ?? full), oldPrice: full, url, city });
}

export function parseTarifebi(data) {
  if (!data?.success) throw new Error('unexpected answer');
  return data.products.map((p) => {
    const url = TARIFEBI + p.url;
    return {
      name: p.name,
      barcode: p.barcode ?? p.compare_key?.match(/^b:(\d+)$/)?.[1],
      url,
      offers: p.other_stores?.length
        ? p.other_stores.map((o) => tarifebiOffer(o, o.product_url, cityFromUrl(o.product_url)))
        : [tarifebiOffer(p, url, p.city_slug)],
    };
  });
}

function parseGamigeProduct(p) {
  return {
    name: p.name,
    barcode: p.barcode,
    url: `${GAMIGE}/p/${encodeURIComponent(p.slug)}`,
    offers: Object.entries(p.prices).map(([store, price]) => offer({ store, price, oldPrice: p.oldPrices?.[store] })),
  };
}

export function parseGamige(data) {
  if (!Array.isArray(data?.results)) throw new Error('unexpected answer');
  return data.results.map(parseGamigeProduct);
}

// Dazoge prices are in tetri: 390 is 3.90 GEL.
const dazogeOffer = (store, p) => offer({ store, price: p.price / 100, oldPrice: (p.old_price ?? 0) / 100 });

const dazogeProduct = (p, offers) => ({
  name: p.name,
  barcode: p.href.match(/^\/product\/(\d+)\//)?.[1],
  url: DAZOGE + encodeURI(p.href),
  offers,
});

export function parseDazoge(data) {
  if (!Array.isArray(data?.items)) throw new Error('unexpected answer');
  return data.items.map((p) => dazogeProduct(p, [dazogeOffer(p.store.name, p)]));
}

export function selectProducts(products, { minPrice = 0, maxPrice = Infinity, sort, limit }) {
  const kept = products
    .map((p) => ({
      ...p,
      offers: p.offers
        .filter((o) => o.price > 0 && o.price >= minPrice && o.price <= maxPrice)
        .sort((a, b) => a.price - b.price),
    }))
    .filter((p) => p.offers.length);
  if (sort === 'price') kept.sort((a, b) => a.offers[0].price - b.offers[0].price);
  return kept.slice(0, limit);
}

async function collect(all) {
  const skipped = (process.env.SKIP_SOURCES ?? '').split(',');
  const lookups = Object.fromEntries(Object.entries(all).filter(([name]) => !skipped.includes(name)));
  const settled = await Promise.allSettled(Object.values(lookups).map((run) => run()));
  const results = {};
  const failed = {};
  Object.keys(lookups).forEach((name, i) => {
    const { status, value, reason } = settled[i];
    if (status === 'fulfilled') results[name] = value;
    else failed[name] = reason.message;
  });
  if (!Object.keys(results).length) throw new Error(`All sources failed: ${JSON.stringify(failed)}`);
  return { results, failed };
}

export function searchProducts({ query, batumiOnly, ...options }) {
  const tarifebi = (params) => async () => {
    const price = {
      ...(options.minPrice && { price_min: options.minPrice }),
      ...(options.maxPrice && { price_max: options.maxPrice }),
    };
    const url = link(TARIFEBI, '/api/products.php', { q: query, limit: FETCH_LIMIT, ...price, ...params });
    return selectProducts(parseTarifebi(await getJson(url)), options);
  };

  const lookups = { tarifebi_batumi: tarifebi({ city: 'batumi' }) };
  if (!batumiOnly) {
    lookups.tarifebi_georgia = tarifebi({ group: 1 });
    lookups.gamige = async () =>
      selectProducts(parseGamige(await getJson(link(GAMIGE, '/api/search', { q: query, limit: FETCH_LIMIT }))), options);
    lookups.dazoge = async () =>
      selectProducts(parseDazoge(await getJson(link(DAZOGE, '/api/search.json', { q: query, page: 1 }))), options);
  }
  return collect(lookups);
}

export function getProduct(barcode) {
  const all = { limit: 1 };
  return collect({
    gamige: async () => {
      const data = await getJson(`${GAMIGE}/api/search/barcode/${barcode}`);
      return data?.product ? selectProducts([parseGamigeProduct(data.product)], all) : [];
    },
    dazoge: async () => {
      const data = await getJson(`${DAZOGE}/api/product/${barcode}.json`);
      return data ? selectProducts([dazogeProduct(data, data.prices.map((p) => dazogeOffer(p.store_name, p)))], all) : [];
    },
  });
}
