require("dotenv").config();
const { createObjectCsvWriter } = require("csv-writer");
const https = require("https");

// Config from .env
const SHOP = process.env.SHOPIFY_SHOP;
const TOKEN = process.env.SHOPIFY_ACCESS_TOKEN;
const TAG = process.env.EXPORT_TAG;
const COUNTRY = process.env.COUNTRY_CODE || "PL";

if (!SHOP || !TOKEN || !TAG) {
  console.error("ERROR: Falta configuracion en .env");
  console.error("Asegurate de tener SHOPIFY_SHOP, SHOPIFY_ACCESS_TOKEN y EXPORT_TAG");
  process.exit(1);
}

const PRODUCTS_QUERY = `
  query ($cursor: String, $tag: String!, $country: CountryCode!) @inContext(country: $country) {
    products(first: 50, after: $cursor, query: $tag) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          id
          title
          tags
          handle
          vendor
          productType
          status
          variants(first: 100) {
            edges {
              node {
                title
                sku
                barcode
                inventoryQuantity
                contextualPricing(context: { country: $country }) {
                  price {
                    amount
                    currencyCode
                  }
                  compareAtPrice {
                    amount
                    currencyCode
                  }
                }
              }
            }
          }
        }
      }
    }
  }
`;

function graphqlRequest(query, variables = {}) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ query, variables });
    const req = https.request(
      `https://${SHOP}/admin/api/2024-10/graphql.json`,
      {
        method: "POST",
        headers: {
          "X-Shopify-Access-Token": TOKEN,
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error(`Response parse error: ${data.substring(0, 200)}`));
          }
        });
      }
    );
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const timestamp = new Date().toISOString().slice(0, 10);
  const outputFile = `productos_${COUNTRY}_${TAG.replace(/[^a-zA-Z0-9]/g, "_")}_${timestamp}.csv`;

  console.log(`\n=== Shopify Export ===`);
  console.log(`Tienda: ${SHOP}`);
  console.log(`Tag: "${TAG}"`);
  console.log(`Pais/Moneda: ${COUNTRY}`);
  console.log(`Archivo: ${outputFile}\n`);

  let cursor = null;
  let hasNext = true;
  const rows = [];
  let page = 0;

  while (hasNext) {
    page++;
    console.log(`Pagina ${page}... (${rows.length} variantes hasta ahora)`);

    const result = await graphqlRequest(PRODUCTS_QUERY, {
      cursor,
      tag: `tag:${TAG}`,
      country: COUNTRY,
    });

    // Check for errors
    if (result.errors) {
      console.error("\nError de la API de Shopify:");
      for (const err of result.errors) {
        console.error(`  - ${err.message}`);
      }
      if (!result.data) {
        process.exit(1);
      }
    }

    const products = result.data.products;
    const { edges, pageInfo } = products;

    for (const { node: product } of edges) {
      for (const { node: variant } of product.variants.edges) {
        const pricing = variant.contextualPricing;
        rows.push({
          product_id: product.id.replace("gid://shopify/Product/", ""),
          title: product.title,
          handle: product.handle,
          vendor: product.vendor,
          product_type: product.productType,
          status: product.status,
          tags: product.tags.join(", "),
          variant_title: variant.title,
          sku: variant.sku || "",
          barcode: variant.barcode || "",
          price: pricing.price.amount,
          currency: pricing.price.currencyCode,
          compare_at_price: pricing.compareAtPrice
            ? pricing.compareAtPrice.amount
            : "",
          compare_at_currency: pricing.compareAtPrice
            ? pricing.compareAtPrice.currencyCode
            : "",
          inventory_quantity: variant.inventoryQuantity,
        });
      }
    }

    hasNext = pageInfo.hasNextPage;
    cursor = pageInfo.endCursor;

    // Respect rate limits
    if (hasNext) await sleep(500);
  }

  if (rows.length === 0) {
    console.log(`\nNo se encontraron productos con el tag "${TAG}".`);
    console.log("Verifica que el tag exista y este bien escrito (case-sensitive).");
    return;
  }

  console.log(`\nTotal: ${rows.length} variantes de productos encontradas.`);

  const csvWriter = createObjectCsvWriter({
    path: outputFile,
    header: [
      { id: "product_id", title: "Product ID" },
      { id: "title", title: "Title" },
      { id: "handle", title: "Handle" },
      { id: "vendor", title: "Vendor" },
      { id: "product_type", title: "Product Type" },
      { id: "status", title: "Status" },
      { id: "tags", title: "Tags" },
      { id: "variant_title", title: "Variant" },
      { id: "sku", title: "SKU" },
      { id: "barcode", title: "Barcode" },
      { id: "price", title: `Price (${COUNTRY})` },
      { id: "currency", title: "Currency" },
      { id: "compare_at_price", title: "Compare At Price" },
      { id: "compare_at_currency", title: "Compare At Currency" },
      { id: "inventory_quantity", title: "Inventory" },
    ],
  });

  await csvWriter.writeRecords(rows);
  console.log(`CSV exportado: ${outputFile}`);
}

main().catch((err) => {
  console.error("Error fatal:", err.message);
  process.exit(1);
});
