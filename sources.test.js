import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { getProduct, parseDazoge, parseGamige, parseTarifebi, searchProducts, selectProducts } from './sources.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

const tarifebi = {
  success: true,
  products: [
    {
      name: 'Milk 1L', compare_key: 'b:4860051001298', url: '/market/carrefour/product/1/milk', city_slug: 'tbilisi',
      store_name: 'Carrefour', original_price: '4.95', sale_price: '3.99',
      other_stores: [
        { store_name: 'Carrefour', original_price: '4.95', sale_price: '3.99', product_url: 'https://wolt.com/ka/geo/tbilisi/venue/carrefour/items/x' },
        { store_name: 'Agrohub', original_price: '6.35', sale_price: null, product_url: 'https://agrohub.ge/product/1' },
      ],
    },
    { name: 'iPhone', barcode: null, url: '/electronics/zoommer/product/2/iphone', city_slug: 'batumi', store_name: 'Zoommer', original_price: '2799.00', sale_price: null },
  ],
};
const gamige = { results: [{ name: 'Milk', barcode: '4860051001298', slug: 'რძე-1', prices: { SPAR: 5.7, Goodwill: 4.95 }, oldPrices: { Goodwill: 6.95 } }] };
const dazoge = { items: [{ name: 'Milk', price: 390, old_price: 454, store: { name: 'Jibe' }, href: '/product/4860051001298/რძე' }] };

test('tarifebi: sale price, city and shop links', () => {
  const [milk, phone] = parseTarifebi(tarifebi);
  assert.equal(milk.barcode, '4860051001298');
  assert.deepEqual(milk.offers[0], { store: 'Carrefour', price: 3.99, old_price: 4.95, city: 'tbilisi', url: 'https://wolt.com/ka/geo/tbilisi/venue/carrefour/items/x' });
  assert.deepEqual(milk.offers[1], { store: 'Agrohub', price: 6.35, city: 'unknown', url: 'https://agrohub.ge/product/1' });
  assert.deepEqual(phone.offers, [{ store: 'Zoommer', price: 2799, city: 'batumi', url: 'https://tarifebi.ge/electronics/zoommer/product/2/iphone' }]);
});

test('gamige and dazoge: prices in GEL', () => {
  assert.deepEqual(parseGamige(gamige)[0].offers[1], { store: 'Goodwill', price: 4.95, old_price: 6.95, city: 'unknown' });
  const [milk] = parseDazoge(dazoge);
  assert.equal(milk.barcode, '4860051001298');
  assert.deepEqual(milk.offers, [{ store: 'Jibe', price: 3.9, old_price: 4.54, city: 'unknown' }]);
});

test('selectProducts: price range, zero prices, sorting, limit', () => {
  const products = [
    { name: 'phone', offers: [{ price: 2799 }, { price: 2499 }] },
    { name: 'case', offers: [{ price: 20 }] },
    { name: 'broken', offers: [{ price: 0 }] },
    { name: 'cheap phone', offers: [{ price: 900 }] },
  ];
  assert.deepEqual(selectProducts(products, { limit: 9 }).map((p) => p.name), ['phone', 'case', 'cheap phone']);
  const sorted = selectProducts(products, { minPrice: 500, sort: 'price', limit: 9 });
  assert.deepEqual(sorted.map((p) => p.offers[0].price), [900, 2499]);
  assert.equal(selectProducts(products, { limit: 1 }).length, 1);
});

test('one blocked source does not hide the others', async () => {
  globalThis.fetch = async (url) => {
    if (url.startsWith('https://tarifebi.ge')) return json({}, 429);
    return json(url.startsWith('https://gamige.com') ? gamige : dazoge);
  };
  const { results, failed } = await searchProducts({ query: 'blocked', limit: 5 });
  assert.deepEqual(Object.keys(results), ['gamige', 'dazoge']);
  assert.match(failed.tarifebi_batumi, /too many requests/);
});

test('all sources down is an error, not an empty result', async () => {
  globalThis.fetch = async () => json({}, 503);
  await assert.rejects(searchProducts({ query: 'down', limit: 5 }), /All sources failed/);
});

test('getProduct: unknown barcode in one source is not a failure', async () => {
  globalThis.fetch = async (url) => (url.startsWith('https://gamige.com') ? json({ product: gamige.results[0] }) : json({}, 404));
  const { results, failed } = await getProduct('4860051001298');
  assert.deepEqual(results.gamige[0].offers.map((o) => o.price), [4.95, 5.7]);
  assert.deepEqual(results.dazoge, []);
  assert.deepEqual(failed, {});
});

test('SKIP_SOURCES leaves a source out', async (t) => {
  process.env.SKIP_SOURCES = 'dazoge';
  t.after(() => { delete process.env.SKIP_SOURCES; });
  const asked = [];
  globalThis.fetch = async (url) => { asked.push(new URL(url).host); return json(null, 404); };
  const { results, failed } = await getProduct('1234567890123');
  assert.deepEqual(asked, ['gamige.com']);
  assert.deepEqual([results, failed], [{ gamige: [] }, {}]);
});
