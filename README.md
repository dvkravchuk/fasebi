# georgia-prices-mcp

MCP server that finds products and prices in Georgian shops through tarifebi.ge, Gamige and Dazoge. Read-only, no accounts or keys.

**[Try it on Apify](https://apify.com/dvkravchuk/georgia-prices-mcp)**: hosted, nothing to install. It needs an Apify account.

| Tool | What it does |
|---|---|
| `search_products` | Searches all sources: product, shop, price, city, link |
| `get_product` | Prices of one product by barcode |

## Run

Needs Node.js 20 or newer. By default it is a plain stdio server:

```sh
npm install
npm test
node index.js
```

In MCPHub or any other MCP client:

```json
{ "georgia-prices": { "command": "npx", "args": ["-y", "github:dvkravchuk/georgia-prices-mcp"] } }
```

`node index.js --http` serves streamable HTTP on `127.0.0.1:8000/mcp` (`HOST` and `PORT` change that). It has no authorization of its own.

On [Apify](https://apify.com) the repository builds as a Server Actor: `.actor/` has the definition, the Dockerfile and the start script. There each answered call reports the event `price-lookup`, which costs nothing while the Actor has no price. tarifebi.ge is asked through Apify's residential proxy in Georgia, and Dazoge is left out, because its `robots.txt` does not open its API to such clients. `SKIP_SOURCES` (names separated by commas) leaves sources out anywhere.

## Limits

- Only tarifebi.ge knows the city. Gamige and Dazoge prices always have the city `unknown`.
- The sources are the sites' own internal search endpoints and can change without notice. A broken source is listed in `failed_sources`, the others keep working.
- Answers are cached for 10 minutes. tarifebi.ge blocks frequent requests.
