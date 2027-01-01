import { randomUUID } from 'node:crypto';

const EVENT = 'price-lookup';

// Pay per event on the Apify platform: one answer given. Does nothing anywhere else.
// A failure is only logged: the user still gets the answer.
export async function charge() {
  const { ACTOR_RUN_ID, APIFY_TOKEN } = process.env;
  if (!ACTOR_RUN_ID || !APIFY_TOKEN) return;
  try {
    const res = await fetch(`https://api.apify.com/v2/actor-runs/${ACTOR_RUN_ID}/charge`, {
      method: 'POST',
      headers: { authorization: `Bearer ${APIFY_TOKEN}`, 'content-type': 'application/json', 'idempotency-key': randomUUID() },
      body: JSON.stringify({ eventName: EVENT, count: 1 }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (error) {
    console.error(`Not charged: ${error.message}`);
  }
}
