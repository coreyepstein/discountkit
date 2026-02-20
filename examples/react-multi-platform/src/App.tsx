import { useState, useMemo } from "react";
import { createIncentive } from "@discountkit/core";
import type { Incentive, PlatformAdapter } from "@discountkit/core";
import { ShopifyAdapter } from "@discountkit/shopify";
import { BigCommerceAdapter } from "@discountkit/bigcommerce";
import { WooCommerceAdapter } from "@discountkit/woocommerce";
import { MagentoAdapter } from "@discountkit/magento";
import {
  useIncentive,
  useCapabilityCheck,
  useCodeGenerator,
} from "@discountkit/react";

type PlatformKey = "shopify" | "bigcommerce" | "woocommerce" | "magento";

/**
 * Demo adapters -- in production, these would use real credentials.
 */
const adapters: Record<PlatformKey, PlatformAdapter<unknown>> = {
  shopify: new ShopifyAdapter({
    shop: "demo-store.myshopify.com",
    accessToken: "demo",
  }),
  bigcommerce: new BigCommerceAdapter({
    storeHash: "demo123",
    accessToken: "demo",
  }),
  woocommerce: new WooCommerceAdapter({
    url: "https://demo-store.com",
    consumerKey: "ck_demo",
    consumerSecret: "cs_demo",
  }),
  magento: new MagentoAdapter({
    baseUrl: "https://demo-store.com",
    accessToken: "demo",
  }),
};

const platformLabels: Record<PlatformKey, string> = {
  shopify: "Shopify",
  bigcommerce: "BigCommerce",
  woocommerce: "WooCommerce",
  magento: "Magento",
};

export function App() {
  const [platform, setPlatform] = useState<PlatformKey>("shopify");
  const [output, setOutput] = useState<string>("");

  const adapter = adapters[platform];
  const { incentive, setField } = useIncentive(
    createIncentive({
      title: "Cross-Platform Discount",
      value: { type: "percentage", percentage: 0.15 },
      code: { type: "static", code: "MULTI15" },
    }),
  );
  const { warnings, errors, isValid } = useCapabilityCheck(adapter, incentive);
  const { code, regenerate } = useCodeGenerator({ prefix: "DK", length: 6 });

  function handleCreate() {
    const validation = adapter.validateCapabilities(incentive);
    setOutput(
      JSON.stringify(
        {
          platform,
          valid: validation.valid,
          warnings: validation.warnings,
          errors: validation.errors,
          incentive,
        },
        null,
        2,
      ),
    );
  }

  return (
    <div style={{ maxWidth: 700, margin: "0 auto", padding: "2rem", fontFamily: "system-ui" }}>
      <h1>DiscountKit Multi-Platform Demo</h1>
      <p>
        Switch platforms to see how capability validation adapts in real time.
        The same incentive is validated against each platform's capabilities.
      </p>

      {/* Platform Selector */}
      <fieldset style={{ marginBottom: "1.5rem" }}>
        <legend><strong>Platform</strong></legend>
        {(Object.keys(adapters) as PlatformKey[]).map((key) => (
          <label key={key} style={{ marginRight: "1rem" }}>
            <input
              type="radio"
              name="platform"
              value={key}
              checked={platform === key}
              onChange={() => setPlatform(key)}
            />{" "}
            {platformLabels[key]}
          </label>
        ))}
      </fieldset>

      {/* Discount Form */}
      <div style={{ marginBottom: "1rem" }}>
        <label>
          <strong>Title</strong>
          <br />
          <input
            type="text"
            value={incentive.title}
            onChange={(e) => setField("title", e.target.value)}
            style={{ width: "100%", padding: "0.5rem" }}
          />
        </label>
      </div>

      <div style={{ marginBottom: "1rem" }}>
        <label>
          <strong>Value Type</strong>
          <br />
          <select
            value={incentive.value.type}
            onChange={(e) => {
              const type = e.target.value;
              if (type === "percentage") {
                setField("value", { type: "percentage", percentage: 0.15 });
              } else if (type === "fixed_amount") {
                setField("value", { type: "fixed_amount", amount: 10, currency: "USD" });
              } else if (type === "free_shipping") {
                setField("value", { type: "free_shipping" });
              } else if (type === "bxgy") {
                setField("value", {
                  type: "bxgy",
                  customerBuys: { quantity: 2, items: { type: "all" } },
                  customerGets: {
                    quantity: 1,
                    items: { type: "all" },
                    value: { type: "percentage", percentage: 1.0 },
                  },
                });
              }
            }}
            style={{ padding: "0.5rem" }}
          >
            <option value="percentage">Percentage</option>
            <option value="fixed_amount">Fixed Amount</option>
            <option value="free_shipping">Free Shipping</option>
            <option value="bxgy">Buy X Get Y</option>
          </select>
        </label>
      </div>

      <div style={{ marginBottom: "1rem" }}>
        <label>
          <strong>Code</strong>
          <br />
          <input
            type="text"
            value={incentive.code.type === "static" ? incentive.code.code ?? "" : ""}
            onChange={(e) => setField("code", { type: "static", code: e.target.value })}
            style={{ width: "70%", padding: "0.5rem" }}
          />
        </label>
        <button onClick={() => {
          regenerate();
          setField("code", { type: "static", code });
        }} style={{ marginLeft: "0.5rem", padding: "0.5rem" }}>
          Generate
        </button>
      </div>

      {/* Capability Validation */}
      <div style={{
        padding: "1rem",
        marginBottom: "1rem",
        border: `2px solid ${isValid ? "#2ed573" : "#ff4757"}`,
        borderRadius: "8px",
      }}>
        <h3 style={{ margin: "0 0 0.5rem" }}>
          {platformLabels[platform]} Capabilities
        </h3>
        {isValid && warnings.length === 0 && (
          <p style={{ color: "#2ed573", margin: 0 }}>All features supported.</p>
        )}
        {warnings.map((w, i) => (
          <p key={i} style={{ color: "#ffa502", margin: "0.25rem 0" }}>
            Warning: {w.feature} -- {w.message}
          </p>
        ))}
        {errors.map((e, i) => (
          <p key={i} style={{ color: "#ff4757", margin: "0.25rem 0" }}>
            Error: {e.feature} -- {e.message}
          </p>
        ))}
      </div>

      <button
        onClick={handleCreate}
        disabled={!isValid}
        style={{
          padding: "0.75rem 1.5rem",
          fontSize: "1rem",
          backgroundColor: isValid ? "#0070f3" : "#ccc",
          color: "#fff",
          border: "none",
          borderRadius: "8px",
          cursor: isValid ? "pointer" : "not-allowed",
        }}
      >
        Create on {platformLabels[platform]}
      </button>

      {output && (
        <pre style={{
          marginTop: "1rem",
          padding: "1rem",
          backgroundColor: "#f5f5f5",
          borderRadius: "8px",
          overflow: "auto",
          fontSize: "0.8rem",
        }}>
          {output}
        </pre>
      )}
    </div>
  );
}
