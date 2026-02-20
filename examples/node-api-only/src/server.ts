import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createIncentive, type Incentive, type PlatformAdapter } from "@discountkit/core";
import { ShopifyAdapter } from "@discountkit/shopify";
import { BigCommerceAdapter } from "@discountkit/bigcommerce";

// --- Adapter Setup ---

type PlatformKey = "shopify" | "bigcommerce";

const adapters: Record<PlatformKey, PlatformAdapter<unknown>> = {
  shopify: new ShopifyAdapter({
    shop: process.env.SHOPIFY_SHOP ?? "demo-store.myshopify.com",
    accessToken: process.env.SHOPIFY_ACCESS_TOKEN ?? "demo",
  }),
  bigcommerce: new BigCommerceAdapter({
    storeHash: process.env.BC_STORE_HASH ?? "demo123",
    accessToken: process.env.BC_ACCESS_TOKEN ?? "demo",
  }),
};

// --- Helpers ---

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk: Buffer) => (body += chunk.toString()));
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function json(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data, null, 2));
}

function getAdapter(platform: string): PlatformAdapter<unknown> | null {
  if (platform in adapters) {
    return adapters[platform as PlatformKey];
  }
  return null;
}

// --- Routes ---

async function handleCreate(req: IncomingMessage, res: ServerResponse) {
  const body = JSON.parse(await readBody(req));
  const { platform, incentive: partial } = body;

  const adapter = getAdapter(platform);
  if (!adapter) {
    return json(res, 400, { error: `Unknown platform: ${platform}` });
  }

  const incentive = createIncentive(partial);

  // Validate first
  const validation = adapter.validateCapabilities(incentive);
  if (!validation.valid) {
    return json(res, 422, {
      error: "Capability validation failed",
      errors: validation.errors,
      warnings: validation.warnings,
    });
  }

  // Create
  const result = await adapter.create(incentive);
  if (result.success) {
    json(res, 201, { platform, data: result.data, warnings: validation.warnings });
  } else {
    json(res, 500, { error: result.error.message });
  }
}

async function handleValidate(req: IncomingMessage, res: ServerResponse) {
  const body = JSON.parse(await readBody(req));
  const { platform, incentive: partial } = body;

  const adapter = getAdapter(platform);
  if (!adapter) {
    return json(res, 400, { error: `Unknown platform: ${platform}` });
  }

  const incentive = createIncentive(partial);
  const validation = adapter.validateCapabilities(incentive);

  json(res, 200, {
    platform,
    valid: validation.valid,
    warnings: validation.warnings,
    errors: validation.errors,
  });
}

async function handleSync(req: IncomingMessage, res: ServerResponse) {
  const body = JSON.parse(await readBody(req));
  const { platforms, incentive: partial } = body as {
    platforms: string[];
    incentive: Partial<Incentive>;
  };

  const incentive = createIncentive(partial);
  const results: Record<string, unknown> = {};

  for (const platform of platforms) {
    const adapter = getAdapter(platform);
    if (!adapter) {
      results[platform] = { error: `Unknown platform: ${platform}` };
      continue;
    }

    const validation = adapter.validateCapabilities(incentive);
    if (!validation.valid) {
      results[platform] = {
        status: "skipped",
        reason: "capability_validation_failed",
        errors: validation.errors,
      };
      continue;
    }

    const result = await adapter.create(incentive);
    results[platform] = result.success
      ? { status: "created", data: result.data, warnings: validation.warnings }
      : { status: "failed", error: result.error.message };
  }

  json(res, 200, { results });
}

// --- Server ---

const server = createServer(async (req, res) => {
  const url = req.url ?? "/";
  const method = req.method ?? "GET";

  try {
    if (method === "POST" && url === "/discounts") {
      await handleCreate(req, res);
    } else if (method === "POST" && url === "/validate") {
      await handleValidate(req, res);
    } else if (method === "POST" && url === "/sync") {
      await handleSync(req, res);
    } else if (method === "GET" && url === "/") {
      json(res, 200, {
        name: "DiscountKit API Example",
        endpoints: {
          "POST /discounts": "Create a discount on a platform",
          "POST /validate": "Validate incentive against a platform",
          "POST /sync": "Create across multiple platforms",
        },
        platforms: Object.keys(adapters),
      });
    } else {
      json(res, 404, { error: "Not found" });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    json(res, 500, { error: message });
  }
});

const PORT = Number(process.env.PORT ?? 3001);
server.listen(PORT, () => {
  console.log(`DiscountKit API server running on http://localhost:${PORT}`);
  console.log(`Available platforms: ${Object.keys(adapters).join(", ")}`);
});
