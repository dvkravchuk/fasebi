#!/usr/bin/env node
import { createServer as createHttpServer } from 'node:http';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod';
import { charge } from './apify.js';
import { getProduct, searchProducts } from './sources.js';

const annotations = { readOnlyHint: true, openWorldHint: true };

const reply = async (lookup) => {
  const { results, failed } = await lookup;
  await charge();
  const text = JSON.stringify({ currency: 'GEL', checked_at: new Date().toISOString(), ...results, failed_sources: failed });
  return { content: [{ type: 'text', text }] };
};

function createServer() {
  const server = new McpServer(
    { name: 'georgia-prices-mcp', version: '1.1.0' },
    {
      instructions:
        'Prices in Georgian shops from tarifebi.ge, Gamige and Dazoge. ' +
        'Georgian queries find the most, English is a good second try, Russian works only on Gamige. Keep electronics models in Latin letters. Send searches one at a time. ' +
        'A price whose city is not batumi does not prove the item is sold in Batumi.',
    },
  );

  server.registerTool(
    'search_products',
    {
      title: 'Search products in Georgian shops',
      description:
        'Search groceries, electronics, appliances, pharmacy and household goods in shops of Georgia: Carrefour, SPAR, Goodwill, Agrohub, 2 Nabiji, Nikora, Zoommer, Alta, iTechnics, Extra, Kontakt and more. ' +
        'Returns matches per source with every known shop price in GEL. tarifebi_batumi holds Batumi prices, the other sources cover all of Georgia. ' +
        'The search is fuzzy, so check that a match is the same model or size.',
      inputSchema: z.object({
        query: z.string().trim().min(2).max(100).describe('2-4 words. Georgian finds the most (სანტე რძე), English can add more, Russian works only on Gamige. Electronics: brand and model in Latin letters (iphone 17 pro 256).'),
        batumi_only: z.boolean().default(false).describe('Only prices known to be from Batumi shops'),
        min_price: z.number().positive().optional().describe('GEL. Set it for expensive items to hide cases and cables'),
        max_price: z.number().positive().optional().describe('GEL'),
        sort: z.enum(['relevance', 'price']).default('relevance').describe('price sorts the most relevant matches, cheapest first'),
        limit: z.number().int().min(1).max(20).default(6).describe('Products per source'),
      }),
      annotations,
    },
    ({ query, batumi_only, min_price, max_price, sort, limit }) =>
      reply(searchProducts({ query, batumiOnly: batumi_only, minPrice: min_price, maxPrice: max_price, sort, limit })),
  );

  server.registerTool(
    'get_product',
    {
      title: 'Compare one product by barcode',
      description: 'Prices of one product in every shop that Gamige and Dazoge know, by the barcode from search_products. An empty source does not know this barcode.',
      inputSchema: z.object({ barcode: z.string().regex(/^\d{6,14}$/).describe('Digits only, for example 4860051001298') }),
      annotations,
    },
    ({ barcode }) => reply(getProduct(barcode)),
  );

  return server;
}

// No authorization and no Host check: the data is public and read-only.
function serveHttp(host, port) {
  const mcp = toNodeHandler(createMcpHandler(createServer));
  createHttpServer((req, res) => {
    const [pathname] = req.url.split('?');
    if (pathname === '/mcp') return mcp(req, res);
    // Hosts such as Apify ask for / to see that the server is up.
    res.writeHead(pathname === '/' ? 200 : 404, { 'content-type': 'text/plain' });
    res.end('georgia-prices-mcp: the MCP endpoint is /mcp\n');
  }).listen(port, host, () => console.error(`Listening on http://${host}:${port}/mcp`));
}

if (process.argv.includes('--http')) serveHttp(process.env.HOST ?? '127.0.0.1', Number(process.env.PORT ?? 8000));
else serveStdio(createServer);
