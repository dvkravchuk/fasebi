import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { charge } from './apify.js';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.ACTOR_RUN_ID;
  delete process.env.APIFY_TOKEN;
});

test('charges only on Apify', async () => {
  const calls = [];
  globalThis.fetch = async (url, options) => { calls.push([url, JSON.parse(options.body)]); return new Response('{}', { status: 201 }); };
  await charge();
  assert.deepEqual(calls, []);
  Object.assign(process.env, { ACTOR_RUN_ID: 'run1', APIFY_TOKEN: 'token' });
  await charge();
  assert.deepEqual(calls, [['https://api.apify.com/v2/actor-runs/run1/charge', { eventName: 'price-lookup', count: 1 }]]);
});

test('a failed charge does not throw', async () => {
  Object.assign(process.env, { ACTOR_RUN_ID: 'run1', APIFY_TOKEN: 'token' });
  globalThis.fetch = async () => { throw new Error('no'); };
  await charge();
});
