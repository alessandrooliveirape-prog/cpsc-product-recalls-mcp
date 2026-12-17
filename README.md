# US CPSC Consumer Product Recalls & Safety Intelligence (MCP Ready)

Extract official **US Consumer Product Safety Commission (CPSC) recalls** directly from the federal **SaferProducts.gov REST API** — including recall number, recall date, title, recalled product name, category, units affected, manufacturer/importer/retailer, fire/burn/injury hazards, remedies, and official `cpsc.gov` notice URL.

Fast, keyless, zero-proxy, and **MCP-ready** for e-commerce compliance, retail QA, product liability attorneys, insurance underwriters, and AI agents.

## Why use this Actor?

- **Official Federal Safety Feed**: Queries `saferproducts.gov` directly with zero proxy cost and millisecond latency.
- **Retail & Legal Filters**: Filter by `searchQuery`, `productName`, `manufacturer`, and recall date window (`dateFrom` / `dateTo`).
- **MCP & Automation Ready**: Connect directly to Claude, ChatGPT (`https://mcp.apify.com`), n8n, Make, or Zapier for real-time product recall monitoring.

## Input Parameters

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `searchQuery` | string | `""` | Keyword across title, product, manufacturer, hazard, and description |
| `productName` | string | `""` | Optional CPSC product name filter |
| `manufacturer` | string | `""` | Optional manufacturer/brand filter |
| `dateFrom` | string | 180 days ago | Start recall date (`YYYY-MM-DD`) |
| `dateTo` | string | today | End recall date (`YYYY-MM-DD`) |
| `maxItems` | integer | `50` | Maximum recall records to return (`1` to `2000`) |

## Sample Output

```json
{
  "recallNumber": "27131",
  "recallDate": "2026-12-10",
  "title": "Alliance Sports Group Recalls HALO Power Banks Due to Risk of Serious Injury or Death from Fire or Burn Hazards",
  "productName": "HALO Lipstick Power Banks",
  "productType": "Adapter/Power Supply/Charger/Battery",
  "unitsAffected": "About 101,270",
  "manufacturer": "See recall notice",
  "hazard": "The power banks' lithium-ion battery can overheat and ignite, posing a risk of serious injury or death from fire or burn hazards.",
  "recallUrl": "https://cpsc.gov/Recalls/2027/Alliance-Sports-Group-Recalls-HALO-Power-Banks-Due-to-Risk-of-Serious-Injury-or-Death-from-Fire-or-Burn-Hazards",
  "scrapedAt": "2026-12-17T08:30:00.000Z"
}
```

## Pricing & Data Source

Uses **Pay-Per-Event (PPE)** billing so you only pay for the exact CPSC recall records delivered (`apify-default-dataset-item`). Data is retrieved live from the public US **CPSC SaferProducts.gov REST API**. This Actor is an independent tool and is not affiliated with the CPSC.
