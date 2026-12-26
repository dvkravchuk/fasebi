# fasebi

MCP server that finds products and prices in Georgian shops through tarifebi.ge, Gamige and Dazoge. Read-only, no accounts or keys. The name is Georgian for "prices" (ფასები).

| Tool | What it does |
|---|---|
| `search_products` | Searches all sources: product, shop, price, city, link |
| `get_product` | Prices of one product by barcode |

## Run

Needs Node.js 20 or newer. It is a plain stdio server:

```sh
npm install
npm test
node index.js
```

In MCPHub or any other MCP client:

```json
{ "fasebi": { "command": "npx", "args": ["-y", "github:dvkravchuk/fasebi"] } }
```

## Limits

- Only tarifebi.ge knows the city. Gamige and Dazoge prices always have the city `unknown`.
- The sources are the sites' own internal search endpoints and can change without notice. A broken source is listed in `failed_sources`, the others keep working.
- Answers are cached for 10 minutes. tarifebi.ge blocks frequent requests.
