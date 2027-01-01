# Georgia Shop Prices MCP

Ask your AI assistant: "Where is an iPhone 17 Pro 256 cheapest in Georgia?" This MCP server searches product prices in shops of Georgia (the country): Carrefour, SPAR, Goodwill, Agrohub, 2 Nabiji, Nikora, Zoommer, Alta, iTechnics, Extra, Kontakt and more. It reads them from tarifebi.ge and Gamige.

- Groceries, electronics, appliances, pharmacy and household goods, prices in GEL.
- Read-only. No accounts or keys besides your Apify token.

## Connect

The address is on the **Server** tab of this page: `https://dvkravchuk--georgia-prices-mcp.apify.actor/mcp`. Send your [Apify API token](https://console.apify.com/settings/integrations) as a Bearer token:

```json
{
  "mcpServers": {
    "georgia-prices": {
      "type": "http",
      "url": "https://dvkravchuk--georgia-prices-mcp.apify.actor/mcp",
      "headers": { "Authorization": "Bearer <APIFY_TOKEN>" }
    }
  }
}
```

Nothing has to be started by hand. The first request after a pause takes a few seconds longer, while the server starts.

## Tools

| Tool | What it does |
|---|---|
| `search_products` | Searches all sources: product, shop, price, city, link. Can be limited by price and to Batumi |
| `get_product` | Prices of one product in every known shop, by barcode |

Georgian queries find the most, English is a good second try, Russian works only on Gamige. Keep electronics models in Latin letters. Send searches one at a time.

## Limits

- Only tarifebi.ge knows the city. Gamige prices always have the city `unknown`.
- A source that does not answer is listed in `failed_sources`, the others keep working. tarifebi.ge blocks frequent requests.
- Answers are kept for 10 minutes.
- This is an unofficial tool, not connected with the shops or the sites. The sites can change without notice.

## Cost

- **Price lookup**: one event for each call in which at least one source answered. The price is on the **Pricing** tab.
- **Platform usage** of the run that serves you, billed by Apify: computing time while the server is up, and proxy traffic. tarifebi.ge is asked through Apify's residential proxy in Georgia.

## Source code

[github.com/dvkravchuk/georgia-prices-mcp](https://github.com/dvkravchuk/georgia-prices-mcp). Report problems there or on the **Issues** tab.
