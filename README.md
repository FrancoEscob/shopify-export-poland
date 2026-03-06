# Shopify Export - Products by Tag with Market Pricing

Exports Shopify products filtered by tag with **contextual pricing** for a specific country/market (e.g., Poland/PLN).

Uses the Shopify Admin **GraphQL API** with `contextualPricing` to get the exact price customers see in that market.

## Setup

### 1. Create a Shopify Custom App

1. Shopify Admin > **Settings** > **Apps and sales channels** > **Develop apps**
2. Click **"Allow custom app development"** (first time only)
3. Click **"Create an app"** > name it (e.g., "Export Products")
4. Go to **"Configure Admin API scopes"** > enable:
   - `read_products`
   - `read_inventory`
5. Click **"Install app"**
6. Copy the **Admin API access token** (`shpat_...`) - it's shown only once!

### 2. Configure

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
SHOPIFY_SHOP=tu-tienda.myshopify.com
SHOPIFY_ACCESS_TOKEN=shpat_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
EXPORT_TAG=tu-tag-aqui
COUNTRY_CODE=PL
```

### 3. Install & Run

```bash
npm install
npm start
```

The CSV file will be created in the project folder with the name format:
`productos_PL_<tag>_<date>.csv`

## Country Codes

Change `COUNTRY_CODE` in `.env` to export pricing for any market:

| Country | Code |
|---------|------|
| Poland | PL |
| USA | US |
| Spain | ES |
| Mexico | MX |
| Germany | DE |
| France | FR |
| UK | GB |

Full list: [ISO 3166-1 alpha-2](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2)
