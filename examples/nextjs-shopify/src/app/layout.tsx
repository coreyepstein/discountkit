import type { Metadata } from "next";
import "@discountkit/ui/styles.css";

export const metadata: Metadata = {
  title: "DiscountKit - Shopify Example",
  description: "Next.js + Shopify adapter + styled UI kit",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}
