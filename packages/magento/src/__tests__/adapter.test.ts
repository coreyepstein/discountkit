import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createIncentive,
  assertIncentiveRoundTrip,
} from "@discountkit/core";
import type { Incentive } from "@discountkit/core";
import { MagentoAdapter } from "../adapter.js";
import type { MagentoSalesRule, MagentoSearchResponse } from "../types.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createAdapter(): MagentoAdapter {
  const adapter = new MagentoAdapter({
    baseUrl: "https://magento.example.com",
    accessToken: "test-admin-token",
  });
  return adapter;
}

function mockFetch(responseData: unknown, status = 200): ReturnType<typeof vi.fn> {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : status === 201 ? "Created" : "Error",
    json: async () => responseData,
  });
}

function mockFetchError(status: number, statusText: string): ReturnType<typeof vi.fn> {
  return vi.fn().mockResolvedValue({
    ok: false,
    status,
    statusText,
    json: async () => ({ message: statusText }),
  });
}

// Fixed date for deterministic tests
const FIXED_DATE = new Date("2024-06-01T00:00:00.000Z");
const END_DATE = new Date("2024-12-31T23:59:59.000Z");

function percentageIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_pct",
    title: "25% Off Everything",
    status: "active",
    value: { type: "percentage", percentage: 0.25 },
    scope: { type: "all" },
    conditions: [],
    limit: {
      totalUses: 100,
      usesPerCustomer: 1,
    },
    schedule: { startsAt: FIXED_DATE, endsAt: END_DATE },
    code: { type: "static", code: "SAVE25" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    ...overrides,
  });
}

function fixedPerItemIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_fixed_item",
    title: "$5 Off Each Item",
    status: "active",
    value: {
      type: "fixed_amount",
      amount: 5,
      currency: "USD",
      appliesOnEachItem: true,
    },
    scope: {
      type: "products",
      ids: ["SKU001", "SKU002"],
    },
    conditions: [{ type: "minimum_subtotal", amount: 50, currency: "USD" }],
    limit: { totalUses: 50 },
    schedule: { startsAt: FIXED_DATE },
    code: { type: "static", code: "PERITEM5" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    ...overrides,
  });
}

function fixedCartIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_fixed_cart",
    title: "$10 Off Order",
    status: "active",
    value: {
      type: "fixed_amount",
      amount: 10,
      currency: "USD",
      appliesOnEachItem: false,
    },
    scope: { type: "all" },
    conditions: [],
    limit: {},
    schedule: { startsAt: FIXED_DATE },
    code: { type: "static", code: "TENOFF" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    ...overrides,
  });
}

function freeShippingIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_freeship",
    title: "Free Shipping",
    status: "active",
    value: { type: "free_shipping" },
    scope: { type: "all" },
    conditions: [],
    limit: {},
    schedule: { startsAt: FIXED_DATE },
    code: { type: "static", code: "FREESHIP" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    ...overrides,
  });
}

function bxgyIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_bxgy",
    title: "Buy 2 Get 1 Free",
    status: "active",
    value: {
      type: "bxgy",
      customerBuys: {
        quantity: 2,
        items: ["SKU100"],
      },
      customerGets: {
        quantity: 1,
        items: ["SKU100"],
        discountValue: { type: "percentage", percentage: 1.0 },
      },
    },
    scope: { type: "all" },
    conditions: [],
    limit: {},
    schedule: { startsAt: FIXED_DATE },
    code: { type: "static", code: "B2G1" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    ...overrides,
  });
}

function autoApplyIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_auto",
    title: "Auto 10% Off",
    status: "active",
    value: { type: "percentage", percentage: 0.10 },
    scope: { type: "all" },
    conditions: [],
    limit: {},
    schedule: { startsAt: FIXED_DATE },
    code: { type: "auto_apply" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    ...overrides,
  });
}

function dynamicCodeIncentive(overrides: Partial<Incentive> = {}): Incentive {
  return createIncentive({
    id: "dk_test_dynamic",
    title: "Dynamic Codes Sale",
    status: "active",
    value: { type: "percentage", percentage: 0.15 },
    scope: { type: "all" },
    conditions: [],
    limit: {},
    schedule: { startsAt: FIXED_DATE },
    code: { type: "dynamic", prefix: "SUMMER-" },
    subscription: {
      appliesOnOneTimePurchase: true,
      appliesOnSubscription: false,
    },
    ...overrides,
  });
}

// ---------------------------------------------------------------------------
// Mock Magento API responses
// ---------------------------------------------------------------------------

function mockMagentoRule(overrides: Partial<MagentoSalesRule> = {}): MagentoSalesRule {
  return {
    rule_id: 1,
    name: "Test Rule",
    description: "Test Rule Description",
    is_active: true,
    simple_action: "by_percent",
    discount_amount: 25,
    discount_qty: 0,
    discount_step: 0,
    apply_to_shipping: false,
    stop_rules_processing: false,
    coupon_type: 1,
    use_auto_generation: false,
    uses_per_coupon: 0,
    uses_per_customer: 0,
    from_date: null,
    to_date: null,
    sort_order: 0,
    website_ids: [1],
    customer_group_ids: [0, 1, 2, 3],
    condition: {
      condition_type: "Magento\\SalesRule\\Model\\Rule\\Condition\\Combine",
      aggregator_type: "all",
      value: "1",
      conditions: [],
    },
    action_condition: {
      condition_type: "Magento\\SalesRule\\Model\\Rule\\Condition\\Product\\Combine",
      aggregator_type: "all",
      value: "1",
      conditions: [],
    },
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("MagentoAdapter", () => {
  let adapter: MagentoAdapter;

  beforeEach(() => {
    adapter = createAdapter();
  });

  describe("constructor", () => {
    it("sets platform to magento", () => {
      expect(adapter.platform).toBe("magento");
    });

    it("strips trailing slash from base URL", () => {
      const a = new MagentoAdapter({
        baseUrl: "https://magento.example.com/",
        accessToken: "token",
      });
      const responseRule = mockMagentoRule({ rule_id: 1 });
      const fetchMock = mockFetch(responseRule);
      a.fetchFn = fetchMock as typeof fetch;

      void a.read("1");

      expect(fetchMock).toHaveBeenCalledWith(
        "https://magento.example.com/rest/V1/salesRules/1",
        expect.anything(),
      );
    });
  });

  // -------------------------------------------------------------------------
  // fromNormalized (Universal -> Magento)
  // -------------------------------------------------------------------------

  describe("fromNormalized", () => {
    it("converts percentage incentive to Magento sales rule", () => {
      const incentive = percentageIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.name).toBe("25% Off Everything");
      expect(result.simple_action).toBe("by_percent");
      expect(result.discount_amount).toBe(25);
      expect(result.is_active).toBe(true);
      expect(result.uses_per_coupon).toBe(100);
      expect(result.uses_per_customer).toBe(1);
      expect(result.coupon_type).toBe(1);
      expect(result.use_auto_generation).toBe(false);
    });

    it("converts by_fixed (per item) incentive to Magento sales rule", () => {
      const incentive = fixedPerItemIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.simple_action).toBe("by_fixed");
      expect(result.discount_amount).toBe(5);
    });

    it("converts cart_fixed incentive to Magento sales rule", () => {
      const incentive = fixedCartIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.simple_action).toBe("cart_fixed");
      expect(result.discount_amount).toBe(10);
    });

    it("converts free_shipping incentive to by_percent with apply_to_shipping", () => {
      const incentive = freeShippingIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.simple_action).toBe("by_percent");
      expect(result.discount_amount).toBe(0);
    });

    it("converts bxgy incentive to buy_x_get_y action", () => {
      const incentive = bxgyIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.simple_action).toBe("buy_x_get_y");
      expect(result.discount_amount).toBe(100);
      expect(result.discount_step).toBe(2);
      expect(result.discount_qty).toBe(1);
    });

    it("maps auto_apply code to coupon_type NO_COUPON (0)", () => {
      const incentive = autoApplyIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.coupon_type).toBe(0);
      expect(result.use_auto_generation).toBe(false);
    });

    it("maps dynamic code to SPECIFIC_COUPON with use_auto_generation", () => {
      const incentive = dynamicCodeIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.coupon_type).toBe(1);
      expect(result.use_auto_generation).toBe(true);
    });

    it("maps static code to SPECIFIC_COUPON without auto generation", () => {
      const incentive = percentageIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.coupon_type).toBe(1);
      expect(result.use_auto_generation).toBe(false);
    });

    it("maps products scope to action condition tree with SKU", () => {
      const incentive = percentageIncentive({
        scope: { type: "products", ids: ["SKU1", "SKU2"] },
      });
      const result = adapter.fromNormalized(incentive);

      const actionConds = result.action_condition?.conditions ?? [];
      expect(actionConds).toContainEqual(
        expect.objectContaining({
          attribute: "sku",
          operator: "()",
          value: "SKU1,SKU2",
        }),
      );
    });

    it("maps collections scope to action condition tree with category_ids", () => {
      const incentive = percentageIncentive({
        scope: { type: "collections", ids: ["10", "20"] },
      });
      const result = adapter.fromNormalized(incentive);

      const actionConds = result.action_condition?.conditions ?? [];
      expect(actionConds).toContainEqual(
        expect.objectContaining({
          attribute: "category_ids",
          operator: "()",
          value: "10,20",
        }),
      );
    });

    it("maps variants scope to SKU action condition", () => {
      const incentive = percentageIncentive({
        scope: { type: "variants", ids: ["VAR1", "VAR2"] },
      });
      const result = adapter.fromNormalized(incentive);

      const actionConds = result.action_condition?.conditions ?? [];
      expect(actionConds).toContainEqual(
        expect.objectContaining({
          attribute: "sku",
          operator: "()",
          value: "VAR1,VAR2",
        }),
      );
    });

    it("maps all scope to empty action condition children", () => {
      const incentive = percentageIncentive({ scope: { type: "all" } });
      const result = adapter.fromNormalized(incentive);

      const actionConds = result.action_condition?.conditions ?? [];
      expect(actionConds).toHaveLength(0);
    });

    it("maps minimum_subtotal condition to condition tree", () => {
      const incentive = percentageIncentive({
        conditions: [{ type: "minimum_subtotal", amount: 100, currency: "USD" }],
      });
      const result = adapter.fromNormalized(incentive);

      const conds = result.condition?.conditions ?? [];
      expect(conds).toContainEqual(
        expect.objectContaining({
          attribute: "base_subtotal",
          operator: ">=",
          value: "100",
        }),
      );
    });

    it("maps customer_eligibility segments to customer_group_ids", () => {
      const incentive = percentageIncentive({
        conditions: [
          { type: "customer_eligibility", eligibility: "segments", ids: ["1", "2"] },
        ],
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.customer_group_ids).toEqual([1, 2]);
    });

    it("defaults customer_group_ids to all groups when no eligibility condition", () => {
      const incentive = percentageIncentive({ conditions: [] });
      const result = adapter.fromNormalized(incentive);

      expect(result.customer_group_ids).toEqual([0, 1, 2, 3]);
    });

    it("maps combinesWith to stop_rules_processing", () => {
      const incentive = percentageIncentive({
        limit: {
          combinesWith: {
            orderDiscounts: false,
            productDiscounts: false,
            shippingDiscounts: false,
          },
        },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.stop_rules_processing).toBe(true);
    });

    it("sets stop_rules_processing false when all combines are true", () => {
      const incentive = percentageIncentive({
        limit: {
          combinesWith: {
            orderDiscounts: true,
            productDiscounts: true,
            shippingDiscounts: true,
          },
        },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.stop_rules_processing).toBe(false);
    });

    it("sets stop_rules_processing false when combinesWith is undefined", () => {
      const incentive = percentageIncentive({ limit: {} });
      const result = adapter.fromNormalized(incentive);
      expect(result.stop_rules_processing).toBe(false);
    });

    it("formats from_date as date-only string", () => {
      const incentive = percentageIncentive({
        schedule: { startsAt: FIXED_DATE },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.from_date).toBe("2024-06-01");
    });

    it("formats to_date as date-only string when end date exists", () => {
      const incentive = percentageIncentive({
        schedule: { startsAt: FIXED_DATE, endsAt: END_DATE },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.to_date).toBe("2024-12-31");
    });

    it("sets to_date to null when no end date", () => {
      const incentive = percentageIncentive({
        schedule: { startsAt: FIXED_DATE },
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.to_date).toBeNull();
    });

    it("sets 0 for uses_per_coupon when no totalUses limit", () => {
      const incentive = percentageIncentive({ limit: {} });
      const result = adapter.fromNormalized(incentive);
      expect(result.uses_per_coupon).toBe(0);
    });

    it("preserves Magento extensions from incentive", () => {
      const incentive = percentageIncentive({
        extensions: {
          magento: {
            sort_order: 5,
            website_ids: [1, 2],
          },
        },
      });
      const result = adapter.fromNormalized(incentive);

      expect(result.sort_order).toBe(5);
      expect(result.website_ids).toEqual([1, 2]);
    });

    it("defaults Magento extension fields when not present", () => {
      const incentive = percentageIncentive();
      const result = adapter.fromNormalized(incentive);

      expect(result.sort_order).toBe(0);
      expect(result.website_ids).toEqual([1]);
    });

    it("maps draft status to is_active false", () => {
      const incentive = percentageIncentive({ status: "draft" });
      const result = adapter.fromNormalized(incentive);
      expect(result.is_active).toBe(false);
    });

    it("maps expired status to is_active false", () => {
      const incentive = percentageIncentive({ status: "expired" });
      const result = adapter.fromNormalized(incentive);
      expect(result.is_active).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // toNormalized (Magento -> Universal)
  // -------------------------------------------------------------------------

  describe("toNormalized", () => {
    it("converts by_percent rule to percentage Incentive", () => {
      const rule = mockMagentoRule({
        rule_id: 42,
        name: "Summer Sale",
        simple_action: "by_percent",
        discount_amount: 15,
        uses_per_coupon: 200,
        uses_per_customer: 1,
        to_date: "2027-09-01",
      });

      const result = adapter.toNormalized(rule);

      expect(result.id).toBe("42");
      expect(result.title).toBe("Summer Sale");
      expect(result.status).toBe("active");
      expect(result.value).toEqual({ type: "percentage", percentage: 0.15 });
      expect(result.scope).toEqual({ type: "all" });
      expect(result.limit).toEqual({
        totalUses: 200,
        usesPerCustomer: 1,
      });
      expect(result.platform).toBe("magento");
      expect(result.platformId).toBe("42");
    });

    it("converts by_fixed rule to fixed_amount with appliesOnEachItem", () => {
      const rule = mockMagentoRule({
        simple_action: "by_fixed",
        discount_amount: 5,
      });

      const result = adapter.toNormalized(rule);

      expect(result.value).toEqual({
        type: "fixed_amount",
        amount: 5,
        currency: "USD",
        appliesOnEachItem: true,
      });
    });

    it("converts cart_fixed rule to fixed_amount with appliesOnEachItem false", () => {
      const rule = mockMagentoRule({
        simple_action: "cart_fixed",
        discount_amount: 10,
      });

      const result = adapter.toNormalized(rule);

      expect(result.value).toEqual({
        type: "fixed_amount",
        amount: 10,
        currency: "USD",
        appliesOnEachItem: false,
      });
    });

    it("converts buy_x_get_y rule to bxgy Incentive", () => {
      const rule = mockMagentoRule({
        simple_action: "buy_x_get_y",
        discount_amount: 100,
        discount_step: 2,
        discount_qty: 1,
      });

      const result = adapter.toNormalized(rule);

      expect(result.value.type).toBe("bxgy");
      if (result.value.type === "bxgy") {
        expect(result.value.customerBuys.quantity).toBe(2);
        expect(result.value.customerGets.quantity).toBe(1);
        expect(result.value.customerGets.discountValue).toEqual({
          type: "percentage",
          percentage: 1.0,
        });
      }
    });

    it("converts NO_COUPON rule to auto_apply code", () => {
      const rule = mockMagentoRule({
        coupon_type: 0,
        use_auto_generation: false,
      });

      const result = adapter.toNormalized(rule);

      expect(result.code).toEqual({ type: "auto_apply" });
    });

    it("converts auto_generation rule to dynamic code", () => {
      const rule = mockMagentoRule({
        coupon_type: 1,
        use_auto_generation: true,
      });

      const result = adapter.toNormalized(rule);

      expect(result.code).toEqual({ type: "dynamic" });
    });

    it("converts SPECIFIC_COUPON rule to static code", () => {
      const rule = mockMagentoRule({
        coupon_type: 1,
        use_auto_generation: false,
        name: "Test Rule",
      });

      const result = adapter.toNormalized(rule);

      expect(result.code.type).toBe("static");
      expect(result.code.code).toBe("TESTRULE");
    });

    it("extracts product scope from action condition tree", () => {
      const rule = mockMagentoRule({
        action_condition: {
          condition_type: "Magento\\SalesRule\\Model\\Rule\\Condition\\Product\\Combine",
          aggregator_type: "all",
          value: "1",
          conditions: [
            {
              condition_type: "Magento\\SalesRule\\Model\\Rule\\Condition\\Product",
              attribute: "sku",
              operator: "()",
              value: "SKU1,SKU2",
            },
          ],
        },
      });

      const result = adapter.toNormalized(rule);

      expect(result.scope).toEqual({
        type: "products",
        ids: ["SKU1", "SKU2"],
      });
    });

    it("extracts category scope from action condition tree", () => {
      const rule = mockMagentoRule({
        action_condition: {
          condition_type: "Magento\\SalesRule\\Model\\Rule\\Condition\\Product\\Combine",
          aggregator_type: "all",
          value: "1",
          conditions: [
            {
              condition_type: "Magento\\SalesRule\\Model\\Rule\\Condition\\Product",
              attribute: "category_ids",
              operator: "()",
              value: "10,20",
            },
          ],
        },
      });

      const result = adapter.toNormalized(rule);

      expect(result.scope).toEqual({
        type: "collections",
        ids: ["10", "20"],
      });
    });

    it("returns all scope when no condition tree targeting", () => {
      const rule = mockMagentoRule();

      const result = adapter.toNormalized(rule);

      expect(result.scope).toEqual({ type: "all" });
    });

    it("extracts subtotal condition from condition tree", () => {
      const rule = mockMagentoRule({
        condition: {
          condition_type: "Magento\\SalesRule\\Model\\Rule\\Condition\\Combine",
          aggregator_type: "all",
          value: "1",
          conditions: [
            {
              condition_type: "Magento\\SalesRule\\Model\\Rule\\Condition\\Address",
              attribute: "base_subtotal",
              operator: ">=",
              value: "50",
            },
          ],
        },
      });

      const result = adapter.toNormalized(rule);

      expect(result.conditions).toContainEqual({
        type: "minimum_subtotal",
        amount: 50,
        currency: "USD",
      });
    });

    it("omits subtotal condition when not present in tree", () => {
      const rule = mockMagentoRule();

      const result = adapter.toNormalized(rule);

      const subtotalConditions = result.conditions.filter(
        (c) => c.type === "minimum_subtotal",
      );
      expect(subtotalConditions).toHaveLength(0);
    });

    it("maps restricted customer_group_ids to customer_eligibility", () => {
      const rule = mockMagentoRule({
        customer_group_ids: [2, 3],
      });

      const result = adapter.toNormalized(rule);

      expect(result.conditions).toContainEqual({
        type: "customer_eligibility",
        eligibility: "segments",
        ids: ["2", "3"],
      });
    });

    it("omits customer_eligibility when all common groups included", () => {
      const rule = mockMagentoRule({
        customer_group_ids: [0, 1, 2, 3],
      });

      const result = adapter.toNormalized(rule);

      const eligibilityConditions = result.conditions.filter(
        (c) => c.type === "customer_eligibility",
      );
      expect(eligibilityConditions).toHaveLength(0);
    });

    it("normalizes stop_rules_processing to combinesWith all-false", () => {
      const rule = mockMagentoRule({
        stop_rules_processing: true,
      });

      const result = adapter.toNormalized(rule);

      expect(result.limit.combinesWith).toEqual({
        orderDiscounts: false,
        productDiscounts: false,
        shippingDiscounts: false,
      });
    });

    it("omits combinesWith when stop_rules_processing is false", () => {
      const rule = mockMagentoRule({
        stop_rules_processing: false,
      });

      const result = adapter.toNormalized(rule);

      expect(result.limit.combinesWith).toBeUndefined();
    });

    it("normalizes expired rule to expired status", () => {
      const rule = mockMagentoRule({
        to_date: "2021-01-01",
      });

      const result = adapter.toNormalized(rule);
      expect(result.status).toBe("expired");
    });

    it("normalizes inactive rule to draft status", () => {
      const rule = mockMagentoRule({
        is_active: false,
      });

      const result = adapter.toNormalized(rule);
      expect(result.status).toBe("draft");
    });

    it("normalizes active rule with future end date", () => {
      const rule = mockMagentoRule({
        is_active: true,
        to_date: "2099-01-01",
      });

      const result = adapter.toNormalized(rule);
      expect(result.status).toBe("active");
    });

    it("normalizes subscription to one-time purchase only", () => {
      const rule = mockMagentoRule();

      const result = adapter.toNormalized(rule);

      expect(result.subscription).toEqual({
        appliesOnOneTimePurchase: true,
        appliesOnSubscription: false,
      });
    });

    it("omits totalUses when uses_per_coupon is 0", () => {
      const rule = mockMagentoRule({
        uses_per_coupon: 0,
        uses_per_customer: 0,
      });

      const result = adapter.toNormalized(rule);

      expect(result.limit.totalUses).toBeUndefined();
      expect(result.limit.usesPerCustomer).toBeUndefined();
    });

    it("preserves Magento extension fields in extensions.magento", () => {
      const rule = mockMagentoRule({
        sort_order: 5,
        website_ids: [1, 2],
        store_labels: [{ store_id: 1, store_label: "Test Label" }],
        apply_to_shipping: true,
      });

      const result = adapter.toNormalized(rule);
      const magentoExt = result.extensions?.["magento"] as Record<string, unknown>;
      expect(magentoExt?.["sort_order"]).toBe(5);
      expect(magentoExt?.["website_ids"]).toEqual([1, 2]);
      expect(magentoExt?.["store_labels"]).toEqual([{ store_id: 1, store_label: "Test Label" }]);
      expect(magentoExt?.["apply_to_shipping"]).toBe(true);
    });

    it("omits extension fields when they are default/empty", () => {
      const rule = mockMagentoRule({
        sort_order: 0,
        website_ids: [],
        store_labels: [],
        apply_to_shipping: false,
      });

      const result = adapter.toNormalized(rule);
      expect(result.extensions).toBeUndefined();
    });

    it("builds schedule from from_date/to_date", () => {
      const rule = mockMagentoRule({
        from_date: "2024-06-01",
        to_date: "2024-12-31",
      });

      const result = adapter.toNormalized(rule);

      expect(result.schedule.startsAt).toBeDefined();
      expect(result.schedule.endsAt).toBeDefined();
      expect(result.schedule.endsAt?.getFullYear()).toBe(2024);
    });

    it("omits endsAt when to_date is null", () => {
      const rule = mockMagentoRule({ to_date: null });

      const result = adapter.toNormalized(rule);

      expect(result.schedule.endsAt).toBeUndefined();
    });
  });

  // -------------------------------------------------------------------------
  // Round-trip tests
  // -------------------------------------------------------------------------

  describe("round-trip normalization", () => {
    it("round-trips percentage incentive", () => {
      const incentive = percentageIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips by_fixed (fixed_amount appliesOnEachItem=true)", () => {
      const incentive = fixedPerItemIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips cart_fixed (fixed_amount appliesOnEachItem=false)", () => {
      const incentive = fixedCartIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips free_shipping incentive", () => {
      const incentive = freeShippingIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips bxgy incentive", () => {
      const incentive = bxgyIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips auto_apply incentive", () => {
      const incentive = autoApplyIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips dynamic code incentive", () => {
      const incentive = dynamicCodeIncentive();
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with product scope", () => {
      const incentive = percentageIncentive({
        scope: { type: "products", ids: ["SKU1", "SKU2"] },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with collection/category scope", () => {
      const incentive = percentageIncentive({
        scope: { type: "collections", ids: ["10", "20"] },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with minimum subtotal condition", () => {
      const incentive = percentageIncentive({
        conditions: [
          { type: "minimum_subtotal", amount: 100, currency: "USD" },
        ],
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with usage limits", () => {
      const incentive = percentageIncentive({
        limit: { totalUses: 500, usesPerCustomer: 3 },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with combinesWith", () => {
      const incentive = percentageIncentive({
        limit: {
          combinesWith: {
            orderDiscounts: false,
            productDiscounts: true,
            shippingDiscounts: false,
          },
        },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips incentive with no end date", () => {
      const incentive = percentageIncentive({
        schedule: { startsAt: FIXED_DATE },
      });
      assertIncentiveRoundTrip(adapter, incentive, (a, b) =>
        expect(a).toEqual(b),
      );
    });

    it("round-trips two-step create flow data", () => {
      // This verifies the data integrity of the two-step create pattern:
      // the incentive -> fromNormalized -> rule contains all needed info
      // and toNormalized -> returns the same incentive
      const incentive = percentageIncentive({
        code: { type: "static", code: "TESTCODE" },
      });

      const rule = adapter.fromNormalized(incentive);
      // Verify rule has the coupon type for two-step creation
      expect(rule.coupon_type).toBe(1);
      expect(rule.use_auto_generation).toBe(false);

      // Verify round-trip preserves code
      const roundTripped = adapter.toNormalized(rule);
      expect(roundTripped.code).toEqual({ type: "static", code: "TESTCODE" });
    });
  });

  // -------------------------------------------------------------------------
  // CRUD operations with mock fetch
  // -------------------------------------------------------------------------

  describe("create", () => {
    it("creates a percentage rule with two-step flow", async () => {
      const incentive = percentageIncentive();
      const responseRule = mockMagentoRule({
        rule_id: 42,
        name: "25% Off Everything",
        simple_action: "by_percent",
        discount_amount: 25,
      });

      // Mock: first call creates rule, second creates coupon
      let callCount = 0;
      adapter.fetchFn = vi.fn().mockImplementation(async () => {
        callCount++;
        return {
          ok: true,
          status: 200,
          statusText: "OK",
          json: async () => {
            if (callCount === 1) return responseRule;
            return { coupon_id: 1, code: "SAVE25", rule_id: 42 };
          },
        };
      }) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.rule_id).toBe(42);
        expect(result.data.simple_action).toBe("by_percent");
      }

      // Verify two API calls were made (rule + coupon)
      expect(callCount).toBe(2);
    });

    it("creates an auto-apply rule without coupon step", async () => {
      const incentive = autoApplyIncentive();
      const responseRule = mockMagentoRule({
        rule_id: 43,
        coupon_type: 0,
      });

      adapter.fetchFn = mockFetch(responseRule) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);

      // Only one API call (no coupon creation for NO_COUPON)
      expect(adapter.fetchFn).toHaveBeenCalledTimes(1);
    });

    it("creates a dynamic code rule without coupon step", async () => {
      const incentive = dynamicCodeIncentive();
      const responseRule = mockMagentoRule({
        rule_id: 44,
        coupon_type: 1,
        use_auto_generation: true,
      });

      adapter.fetchFn = mockFetch(responseRule) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(true);

      // Only one API call (auto-generation means Magento handles coupon codes)
      expect(adapter.fetchFn).toHaveBeenCalledTimes(1);
    });

    it("sends correct request to Magento API", async () => {
      const incentive = percentageIncentive();
      const responseRule = mockMagentoRule({ rule_id: 1 });

      let callCount = 0;
      const fetchMock = vi.fn().mockImplementation(async () => {
        callCount++;
        return {
          ok: true,
          status: 200,
          statusText: "OK",
          json: async () => {
            if (callCount === 1) return responseRule;
            return { coupon_id: 1, code: "SAVE25", rule_id: 1 };
          },
        };
      });
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.create(incentive);

      // First call should be to salesRules
      expect(fetchMock).toHaveBeenNthCalledWith(
        1,
        "https://magento.example.com/rest/V1/salesRules",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "Content-Type": "application/json",
            Authorization: "Bearer test-admin-token",
          }),
        }),
      );
    });

    it("wraps rule data in { rule: ... } envelope", async () => {
      const incentive = percentageIncentive();
      const responseRule = mockMagentoRule({ rule_id: 1 });

      let callCount = 0;
      const fetchMock = vi.fn().mockImplementation(async () => {
        callCount++;
        return {
          ok: true,
          status: 200,
          statusText: "OK",
          json: async () => {
            if (callCount === 1) return responseRule;
            return { coupon_id: 1, code: "SAVE25", rule_id: 1 };
          },
        };
      });
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.create(incentive);

      const callBody = JSON.parse(
        fetchMock.mock.calls[0]?.[1]?.body as string,
      );
      expect(callBody).toHaveProperty("rule");
      // rawExtensions should NOT be in the payload
      expect(callBody.rule).not.toHaveProperty("rawExtensions");
    });

    it("returns error on HTTP failure", async () => {
      const incentive = percentageIncentive();
      adapter.fetchFn = mockFetchError(401, "Unauthorized") as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain("401");
      }
    });

    it("returns error on network failure", async () => {
      const incentive = percentageIncentive();
      adapter.fetchFn = vi
        .fn()
        .mockRejectedValue(new Error("Network failure")) as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toBe("Network failure");
      }
    });

    it("returns error on non-Error throw", async () => {
      const incentive = percentageIncentive();
      adapter.fetchFn = vi
        .fn()
        .mockRejectedValue("string error") as typeof fetch;

      const result = await adapter.create(incentive);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toBe("Unknown error");
      }
    });
  });

  describe("read", () => {
    it("reads a sales rule by ID", async () => {
      const responseRule = mockMagentoRule({
        rule_id: 42,
        name: "Read Test",
      });

      adapter.fetchFn = mockFetch(responseRule) as typeof fetch;

      const result = await adapter.read("42");

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.rule_id).toBe(42);
        expect(result.data.name).toBe("Read Test");
      }
    });

    it("sends GET request to correct URL", async () => {
      const responseRule = mockMagentoRule({ rule_id: 42 });
      const fetchMock = mockFetch(responseRule);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.read("42");

      expect(fetchMock).toHaveBeenCalledWith(
        "https://magento.example.com/rest/V1/salesRules/42",
        expect.objectContaining({ method: "GET" }),
      );
    });

    it("returns error on 404", async () => {
      adapter.fetchFn = mockFetchError(404, "Not Found") as typeof fetch;

      const result = await adapter.read("999");

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain("404");
      }
    });
  });

  describe("update", () => {
    it("updates a sales rule", async () => {
      const incentive = percentageIncentive({
        title: "Updated Sale",
        value: { type: "percentage", percentage: 0.3 },
      });
      const responseRule = mockMagentoRule({
        rule_id: 42,
        name: "Updated Sale",
        discount_amount: 30,
      });

      adapter.fetchFn = mockFetch(responseRule) as typeof fetch;

      const result = await adapter.update("42", incentive);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe("Updated Sale");
      }
    });

    it("sends PUT request with rule ID in URL", async () => {
      const incentive = percentageIncentive();
      const responseRule = mockMagentoRule({ rule_id: 42 });
      const fetchMock = mockFetch(responseRule);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.update("42", incentive);

      expect(fetchMock).toHaveBeenCalledWith(
        "https://magento.example.com/rest/V1/salesRules/42",
        expect.objectContaining({ method: "PUT" }),
      );
    });

    it("wraps update data in { rule: ... } envelope", async () => {
      const incentive = percentageIncentive();
      const responseRule = mockMagentoRule({ rule_id: 42 });
      const fetchMock = mockFetch(responseRule);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.update("42", incentive);

      const callBody = JSON.parse(
        fetchMock.mock.calls[0]?.[1]?.body as string,
      );
      expect(callBody).toHaveProperty("rule");
      expect(callBody.rule.rule_id).toBe(42);
    });

    it("returns error on update failure", async () => {
      const incentive = percentageIncentive();
      adapter.fetchFn = mockFetchError(500, "Server Error") as typeof fetch;

      const result = await adapter.update("42", incentive);
      expect(result.success).toBe(false);
    });
  });

  describe("delete", () => {
    it("deletes a sales rule", async () => {
      adapter.fetchFn = mockFetch(true) as typeof fetch;

      const result = await adapter.delete("42");

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe(true);
      }
    });

    it("sends DELETE request to correct URL", async () => {
      const fetchMock = mockFetch(true);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.delete("42");

      expect(fetchMock).toHaveBeenCalledWith(
        "https://magento.example.com/rest/V1/salesRules/42",
        expect.objectContaining({ method: "DELETE" }),
      );
    });

    it("returns error on delete failure", async () => {
      adapter.fetchFn = mockFetchError(500, "Server Error") as typeof fetch;

      const result = await adapter.delete("42");
      expect(result.success).toBe(false);
    });
  });

  describe("list", () => {
    it("lists rules without filters", async () => {
      const searchResponse: MagentoSearchResponse<MagentoSalesRule> = {
        items: [
          mockMagentoRule({ rule_id: 1, name: "Rule 1" }),
          mockMagentoRule({ rule_id: 2, name: "Rule 2" }),
        ],
        search_criteria: {},
        total_count: 2,
      };
      adapter.fetchFn = mockFetch(searchResponse) as typeof fetch;

      const result = await adapter.list();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(2);
        expect(result.data[0]?.name).toBe("Rule 1");
      }
    });

    it("lists rules with limit (pageSize) parameter", async () => {
      const fetchMock = mockFetch({ items: [], search_criteria: {}, total_count: 0 });
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.list({ limit: 10 });

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("pageSize]=10"),
        expect.anything(),
      );
    });

    it("lists rules with cursor (currentPage) parameter", async () => {
      const fetchMock = mockFetch({ items: [], search_criteria: {}, total_count: 0 });
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.list({ cursor: "2" });

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("currentPage]=2"),
        expect.anything(),
      );
    });

    it("includes searchCriteria in URL even without filters", async () => {
      const fetchMock = mockFetch({ items: [], search_criteria: {}, total_count: 0 });
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.list();

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("searchCriteria"),
        expect.anything(),
      );
    });

    it("filters by active status client-side", async () => {
      const searchResponse: MagentoSearchResponse<MagentoSalesRule> = {
        items: [
          mockMagentoRule({ rule_id: 1, is_active: true }),
          mockMagentoRule({ rule_id: 2, is_active: false }),
        ],
        search_criteria: {},
        total_count: 2,
      };
      adapter.fetchFn = mockFetch(searchResponse) as typeof fetch;

      const result = await adapter.list({ status: "active" });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveLength(1);
        expect(result.data[0]?.rule_id).toBe(1);
      }
    });

    it("returns empty array when no rules found", async () => {
      adapter.fetchFn = mockFetch({ items: [], search_criteria: {}, total_count: 0 }) as typeof fetch;

      const result = await adapter.list();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual([]);
      }
    });

    it("returns empty array when null response", async () => {
      adapter.fetchFn = mockFetch(null) as typeof fetch;

      const result = await adapter.list();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual([]);
      }
    });

    it("returns error on list failure", async () => {
      adapter.fetchFn = mockFetchError(500, "Server Error") as typeof fetch;

      const result = await adapter.list();
      expect(result.success).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // validateCapabilities
  // -------------------------------------------------------------------------

  describe("validateCapabilities", () => {
    it("returns valid with no warnings for basic percentage discount", () => {
      const result = adapter.validateCapabilities(percentageIncentive());
      expect(result.valid).toBe(true);
      expect(result.warnings).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it("returns valid with no warnings for fixed_amount discount", () => {
      const result = adapter.validateCapabilities(fixedPerItemIncentive());
      expect(result.valid).toBe(true);
      expect(result.warnings).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it("returns valid with no warnings for bxgy discount", () => {
      const result = adapter.validateCapabilities(bxgyIncentive());
      expect(result.valid).toBe(true);
      expect(result.warnings).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it("warns about free_shipping requiring special handling", () => {
      const result = adapter.validateCapabilities(freeShippingIncentive());

      expect(result.valid).toBe(true);
      expect(result.warnings).toContainEqual(
        expect.objectContaining({
          feature: "value.free_shipping",
        }),
      );
    });

    it("warns about combine granularity when combinesWith has mixed values", () => {
      const incentive = percentageIncentive({
        limit: {
          combinesWith: {
            orderDiscounts: true,
            productDiscounts: false,
            shippingDiscounts: true,
          },
        },
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.valid).toBe(true);
      expect(result.warnings).toContainEqual(
        expect.objectContaining({
          feature: "limit.combinesWith",
        }),
      );
    });

    it("does not warn about combinesWith when all values are the same", () => {
      const incentive = percentageIncentive({
        limit: {
          combinesWith: {
            orderDiscounts: true,
            productDiscounts: true,
            shippingDiscounts: true,
          },
        },
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.warnings).not.toContainEqual(
        expect.objectContaining({
          feature: "limit.combinesWith",
        }),
      );
    });

    it("warns about country restrictions", () => {
      const incentive = percentageIncentive({
        conditions: [
          { type: "country_restriction", mode: "include", countries: ["US", "CA"] },
        ],
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.valid).toBe(true);
      expect(result.warnings).toContainEqual(
        expect.objectContaining({
          feature: "conditions.country_restriction",
        }),
      );
    });

    it("warns about subscription discounts", () => {
      const incentive = percentageIncentive({
        subscription: {
          appliesOnOneTimePurchase: true,
          appliesOnSubscription: true,
        },
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.valid).toBe(true);
      expect(result.warnings).toContainEqual(
        expect.objectContaining({
          feature: "subscription",
        }),
      );
    });

    it("does not warn about subscription when appliesOnSubscription is false", () => {
      const incentive = percentageIncentive({
        subscription: {
          appliesOnOneTimePurchase: true,
          appliesOnSubscription: false,
        },
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.warnings).not.toContainEqual(
        expect.objectContaining({
          feature: "subscription",
        }),
      );
    });

    it("returns no errors for any standard discount type", () => {
      const percentResult = adapter.validateCapabilities(percentageIncentive());
      const fixedResult = adapter.validateCapabilities(fixedPerItemIncentive());
      const cartResult = adapter.validateCapabilities(fixedCartIncentive());
      const bxgyResult = adapter.validateCapabilities(bxgyIncentive());

      expect(percentResult.errors).toHaveLength(0);
      expect(fixedResult.errors).toHaveLength(0);
      expect(cartResult.errors).toHaveLength(0);
      expect(bxgyResult.errors).toHaveLength(0);
    });

    it("returns multiple warnings when applicable", () => {
      const incentive = freeShippingIncentive({
        subscription: {
          appliesOnOneTimePurchase: true,
          appliesOnSubscription: true,
        },
        conditions: [
          { type: "country_restriction", mode: "include", countries: ["US"] },
        ],
      });
      const result = adapter.validateCapabilities(incentive);

      expect(result.valid).toBe(true);
      expect(result.warnings.length).toBeGreaterThanOrEqual(3);
    });
  });

  // -------------------------------------------------------------------------
  // Edge cases
  // -------------------------------------------------------------------------

  describe("edge cases", () => {
    it("handles numeric ID conversion to string for platformId", () => {
      const rule = mockMagentoRule({ rule_id: 12345 });
      const result = adapter.toNormalized(rule);
      expect(result.platformId).toBe("12345");
    });

    it("handles string ID conversion to numeric for Magento", () => {
      const incentive = percentageIncentive({ platformId: "42" });
      const result = adapter.fromNormalized(incentive);
      expect(result.rule_id).toBe(42);
    });

    it("handles non-numeric platformId gracefully", () => {
      const incentive = percentageIncentive({
        platformId: "not-a-number",
      });
      const result = adapter.fromNormalized(incentive);
      expect(result.rule_id).toBeUndefined(); // NaN from parseInt -> || undefined
    });

    it("handles incentive with no platformId", () => {
      const incentive = percentageIncentive({ platformId: undefined });
      const result = adapter.fromNormalized(incentive);
      expect(result.rule_id).toBeUndefined();
    });

    it("preserves startsAt via rawExtensions in round-trip", () => {
      const incentive = percentageIncentive({
        schedule: { startsAt: FIXED_DATE },
      });

      const rule = adapter.fromNormalized(incentive);
      expect(rule.rawExtensions?.["_dk_startsAt"]).toBe(
        FIXED_DATE.toISOString(),
      );

      const roundTripped = adapter.toNormalized(rule);
      expect(roundTripped.schedule.startsAt.toISOString()).toBe(
        FIXED_DATE.toISOString(),
      );
    });

    it("preserves combinesWith via rawExtensions in round-trip", () => {
      const incentive = percentageIncentive({
        limit: {
          combinesWith: {
            orderDiscounts: true,
            productDiscounts: false,
            shippingDiscounts: true,
          },
        },
      });

      const rule = adapter.fromNormalized(incentive);
      const roundTripped = adapter.toNormalized(rule);

      expect(roundTripped.limit.combinesWith).toEqual({
        orderDiscounts: true,
        productDiscounts: false,
        shippingDiscounts: true,
      });
    });

    it("handles fetch throwing a PlatformError", async () => {
      adapter.fetchFn = mockFetchError(429, "Too Many Requests") as typeof fetch;

      const result = await adapter.create(percentageIncentive());
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain("429");
      }
    });

    it("uses Bearer token auth", async () => {
      const responseRule = mockMagentoRule({ rule_id: 1 });
      const fetchMock = mockFetch(responseRule);
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.read("1");

      const callHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
      expect(callHeaders["Authorization"]).toBe("Bearer test-admin-token");
    });

    it("handles rule with nested condition tree", () => {
      const rule = mockMagentoRule({
        condition: {
          condition_type: "Magento\\SalesRule\\Model\\Rule\\Condition\\Combine",
          aggregator_type: "all",
          value: "1",
          conditions: [
            {
              condition_type: "Magento\\SalesRule\\Model\\Rule\\Condition\\Combine",
              aggregator_type: "all",
              value: "1",
              conditions: [
                {
                  condition_type: "Magento\\SalesRule\\Model\\Rule\\Condition\\Address",
                  attribute: "base_subtotal",
                  operator: ">=",
                  value: "100",
                },
              ],
            },
          ],
        },
      });

      const result = adapter.toNormalized(rule);

      expect(result.conditions).toContainEqual({
        type: "minimum_subtotal",
        amount: 100,
        currency: "USD",
      });
    });

    it("handles rule with null condition/action_condition", () => {
      const rule = mockMagentoRule({
        condition: undefined,
        action_condition: undefined,
      });

      const result = adapter.toNormalized(rule);

      expect(result.scope).toEqual({ type: "all" });
      expect(result.conditions).toEqual([]);
    });

    it("handles coupon creation failure gracefully in two-step create", async () => {
      const incentive = percentageIncentive();
      const responseRule = mockMagentoRule({
        rule_id: 42,
        name: "25% Off Everything",
      });

      let callCount = 0;
      adapter.fetchFn = vi.fn().mockImplementation(async () => {
        callCount++;
        if (callCount === 1) {
          return {
            ok: true,
            status: 200,
            statusText: "OK",
            json: async () => responseRule,
          };
        }
        // Coupon creation fails
        return {
          ok: false,
          status: 400,
          statusText: "Bad Request",
          json: async () => ({ message: "Coupon code already exists" }),
        };
      }) as typeof fetch;

      const result = await adapter.create(incentive);

      // Rule creation should still succeed even if coupon creation fails
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.rule_id).toBe(42);
      }
    });

    it("preserves code type and code in rawExtensions for round-trip", () => {
      const incentive = percentageIncentive({
        code: { type: "static", code: "MYCODE" },
      });

      const rule = adapter.fromNormalized(incentive);
      expect(rule.rawExtensions?.["_dk_code_type"]).toBe("static");
      expect(rule.rawExtensions?.["_dk_code"]).toBe("MYCODE");

      const roundTripped = adapter.toNormalized(rule);
      expect(roundTripped.code).toEqual({ type: "static", code: "MYCODE" });
    });

    it("preserves dynamic code prefix in round-trip", () => {
      const incentive = dynamicCodeIncentive();

      const rule = adapter.fromNormalized(incentive);
      expect(rule.rawExtensions?.["_dk_code_prefix"]).toBe("SUMMER-");

      const roundTripped = adapter.toNormalized(rule);
      expect(roundTripped.code).toEqual({ type: "dynamic", prefix: "SUMMER-" });
    });

    it("handles rule with multiple customer conditions", () => {
      const rule = mockMagentoRule({
        customer_group_ids: [2, 3],
        condition: {
          condition_type: "Magento\\SalesRule\\Model\\Rule\\Condition\\Combine",
          aggregator_type: "all",
          value: "1",
          conditions: [
            {
              condition_type: "Magento\\SalesRule\\Model\\Rule\\Condition\\Address",
              attribute: "base_subtotal",
              operator: ">=",
              value: "100",
            },
          ],
        },
      });

      const result = adapter.toNormalized(rule);

      expect(result.conditions).toHaveLength(2);
      expect(result.conditions).toContainEqual({
        type: "minimum_subtotal",
        amount: 100,
        currency: "USD",
      });
      expect(result.conditions).toContainEqual({
        type: "customer_eligibility",
        eligibility: "segments",
        ids: ["2", "3"],
      });
    });

    it("handles list with both limit and cursor", async () => {
      const fetchMock = mockFetch({ items: [], search_criteria: {}, total_count: 0 });
      adapter.fetchFn = fetchMock as typeof fetch;

      await adapter.list({ limit: 5, cursor: "3" });

      const url = fetchMock.mock.calls[0]?.[0] as string;
      expect(url).toContain("pageSize]=5");
      expect(url).toContain("currentPage]=3");
    });
  });
});
