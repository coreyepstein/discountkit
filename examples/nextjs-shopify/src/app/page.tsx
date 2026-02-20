"use client";

import { useState } from "react";
import { createIncentive } from "@discountkit/core";
import type { Incentive } from "@discountkit/core";
import { ShopifyAdapter } from "@discountkit/shopify";
import { ThemeProvider, StyledIncentiveForm } from "@discountkit/ui";

/**
 * Demo page showing DiscountKit's styled UI with Shopify adapter.
 *
 * In production, the adapter would be server-side. This example
 * keeps it client-side for simplicity.
 */
export default function Home() {
  const [result, setResult] = useState<string | null>(null);

  const adapter = new ShopifyAdapter({
    shop: "demo-store.myshopify.com",
    accessToken: "demo-token",
  });

  async function handleSubmit(incentive: Incentive) {
    // Validate capabilities before creating
    const validation = adapter.validateCapabilities(incentive);
    if (!validation.valid) {
      setResult(
        `Validation failed:\n${validation.errors
          .map((e) => `  - ${e.feature}: ${e.message}`)
          .join("\n")}`,
      );
      return;
    }

    // Show warnings
    if (validation.warnings.length > 0) {
      console.warn(
        "Warnings:",
        validation.warnings.map((w) => w.message),
      );
    }

    // In production, this would call a server action
    setResult(
      `Would create on Shopify:\n${JSON.stringify(incentive, null, 2)}`,
    );
  }

  return (
    <ThemeProvider defaultTheme="dark">
      <main
        style={{
          maxWidth: 640,
          margin: "0 auto",
          padding: "2rem",
        }}
      >
        <h1 style={{ color: "var(--dk-text)" }}>
          DiscountKit + Shopify
        </h1>
        <p style={{ color: "var(--dk-text-secondary)" }}>
          Create discounts using the universal model and push to Shopify.
        </p>

        <StyledIncentiveForm
          initialIncentive={createIncentive({
            title: "Summer Sale 20%",
            value: { type: "percentage", percentage: 0.2 },
            code: { type: "static", code: "SUMMER20" },
          })}
          onSubmit={handleSubmit}
        >
          <StyledIncentiveForm.Value />
          <StyledIncentiveForm.Scope />
          <StyledIncentiveForm.Conditions />
          <StyledIncentiveForm.Limits />
          <StyledIncentiveForm.Schedule />
          <StyledIncentiveForm.Code />
          <StyledIncentiveForm.Capabilities adapter={adapter} />
          <button type="submit" className="dk-button">
            Create Discount
          </button>
        </StyledIncentiveForm>

        {result && (
          <pre
            style={{
              marginTop: "1rem",
              padding: "1rem",
              backgroundColor: "var(--dk-bg-secondary)",
              color: "var(--dk-text)",
              borderRadius: "var(--dk-radius)",
              overflow: "auto",
              fontSize: "0.875rem",
            }}
          >
            {result}
          </pre>
        )}
      </main>
    </ThemeProvider>
  );
}
