import { z } from "zod";

/**
 * Schedule configuration for a discount's active period.
 *
 * Defines when a discount starts and optionally when it ends.
 *
 * @remarks
 * All platforms support start/end dates. Timezone handling varies:
 * Shopify: UTC ISO 8601.
 * BigCommerce: RFC 2822 format.
 * WooCommerce: MySQL datetime in site timezone.
 * Magento: MySQL datetime in configured timezone.
 */
export const ScheduleSchema = z.object({
  /**
   * When the discount becomes active (ISO 8601 string).
   *
   * @remarks
   * Shopify: `startsAt`. BigCommerce: `enabled` + date fields.
   * WooCommerce: `date_created` or manual activation.
   * Magento: `from_date`.
   */
  startsAt: z.coerce.date(),
  /**
   * When the discount expires (ISO 8601 string). Omit for no expiration.
   *
   * @remarks
   * Shopify: `endsAt`. BigCommerce: `expires` (RFC 2822).
   * WooCommerce: `date_expires`.
   * Magento: `to_date`.
   */
  endsAt: z.coerce.date().optional(),
  /**
   * IANA timezone identifier for interpreting the schedule (e.g., "America/New_York").
   * Defaults to UTC if omitted.
   *
   * @remarks
   * Shopify: always UTC. BigCommerce: store timezone.
   * WooCommerce: WordPress site timezone.
   * Magento: store-configured timezone.
   */
  timezone: z.string().optional(),
});

/** TypeScript type inferred from {@link ScheduleSchema}. */
export type Schedule = z.infer<typeof ScheduleSchema>;
