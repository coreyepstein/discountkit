/**
 * Shopify Admin GraphQL query and mutation templates.
 *
 * All queries are externalized as template strings for readability and testability.
 */

// ---------------------------------------------------------------------------
// Fragments
// ---------------------------------------------------------------------------

const DISCOUNT_CODE_FIELDS = `
  title
  status
  startsAt
  endsAt
  usageLimit
  appliesOncePerCustomer
  combinesWith {
    orderDiscounts
    productDiscounts
    shippingDiscounts
  }
  codes(first: 1) {
    nodes {
      code
    }
  }
`;

const CUSTOMER_SELECTION_FIELDS = `
  customerSelection {
    ... on DiscountCustomerAll {
      allCustomers
    }
    ... on DiscountCustomerSegments {
      segments {
        id
      }
    }
    ... on DiscountCustomers {
      customers {
        id
      }
    }
  }
`;

const DISCOUNT_ITEMS_FIELDS = `
  ... on AllDiscountItems {
    allItems
  }
  ... on DiscountProducts {
    products(first: 250) {
      nodes {
        id
      }
    }
  }
  ... on DiscountCollections {
    collections(first: 250) {
      nodes {
        id
      }
    }
  }
`;

const MINIMUM_REQUIREMENT_FIELDS = `
  minimumRequirement {
    ... on DiscountMinimumSubtotal {
      greaterThanOrEqualToSubtotal {
        amount
        currencyCode
      }
    }
    ... on DiscountMinimumQuantity {
      greaterThanOrEqualToQuantity
    }
  }
`;

// ---------------------------------------------------------------------------
// Code Discount Mutations
// ---------------------------------------------------------------------------

/**
 * Creates a basic code discount (percentage or fixed amount).
 */
export const DISCOUNT_CODE_BASIC_CREATE = `
  mutation discountCodeBasicCreate($basicCodeDiscount: DiscountCodeBasicInput!) {
    discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
      codeDiscountNode {
        id
        codeDiscount {
          ... on DiscountCodeBasic {
            ${DISCOUNT_CODE_FIELDS}
            ${CUSTOMER_SELECTION_FIELDS}
            customerGets {
              items {
                ${DISCOUNT_ITEMS_FIELDS}
              }
              value {
                ... on DiscountPercentage {
                  percentage
                }
                ... on DiscountAmount {
                  amount {
                    amount
                    currencyCode
                  }
                  appliesOnEachItem
                }
              }
            }
            ${MINIMUM_REQUIREMENT_FIELDS}
            appliesOnOneTimePurchase
            appliesOnSubscription
            recurringCycleLimit
          }
        }
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

/**
 * Creates a free shipping code discount.
 */
export const DISCOUNT_CODE_FREE_SHIPPING_CREATE = `
  mutation discountCodeFreeShippingCreate($freeShippingCodeDiscount: DiscountCodeFreeShippingInput!) {
    discountCodeFreeShippingCreate(freeShippingCodeDiscount: $freeShippingCodeDiscount) {
      codeDiscountNode {
        id
        codeDiscount {
          ... on DiscountCodeFreeShipping {
            ${DISCOUNT_CODE_FIELDS}
            ${CUSTOMER_SELECTION_FIELDS}
            ${MINIMUM_REQUIREMENT_FIELDS}
            maximumShippingPrice {
              amount
              currencyCode
            }
            destinationSelection {
              ... on DiscountCountryAll {
                allCountries
              }
              ... on DiscountCountries {
                countries
                includeRestOfWorld
              }
            }
            appliesOnOneTimePurchase
            appliesOnSubscription
            recurringCycleLimit
          }
        }
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

/**
 * Creates a BXGY code discount.
 */
export const DISCOUNT_CODE_BXGY_CREATE = `
  mutation discountCodeBxgyCreate($bxgyCodeDiscount: DiscountCodeBxgyInput!) {
    discountCodeBxgyCreate(bxgyCodeDiscount: $bxgyCodeDiscount) {
      codeDiscountNode {
        id
        codeDiscount {
          ... on DiscountCodeBxgy {
            ${DISCOUNT_CODE_FIELDS}
            ${CUSTOMER_SELECTION_FIELDS}
            customerBuys {
              items {
                ${DISCOUNT_ITEMS_FIELDS}
              }
              value {
                ... on DiscountQuantity {
                  quantity
                }
              }
            }
            customerGets {
              items {
                ${DISCOUNT_ITEMS_FIELDS}
              }
              value {
                ... on DiscountOnQuantity {
                  quantity {
                    quantity
                  }
                  effect {
                    ... on DiscountPercentage {
                      percentage
                    }
                    ... on DiscountAmount {
                      amount {
                        amount
                        currencyCode
                      }
                    }
                  }
                }
              }
            }
            usesPerOrderLimit
          }
        }
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

// ---------------------------------------------------------------------------
// Automatic Discount Mutations
// ---------------------------------------------------------------------------

/**
 * Creates an automatic basic discount (percentage or fixed amount, no code).
 */
export const DISCOUNT_AUTOMATIC_BASIC_CREATE = `
  mutation discountAutomaticBasicCreate($automaticBasicDiscount: DiscountAutomaticBasicInput!) {
    discountAutomaticBasicCreate(automaticBasicDiscount: $automaticBasicDiscount) {
      automaticDiscountNode {
        id
        automaticDiscount {
          ... on DiscountAutomaticBasic {
            title
            status
            startsAt
            endsAt
            combinesWith {
              orderDiscounts
              productDiscounts
              shippingDiscounts
            }
            customerGets {
              items {
                ${DISCOUNT_ITEMS_FIELDS}
              }
              value {
                ... on DiscountPercentage {
                  percentage
                }
                ... on DiscountAmount {
                  amount {
                    amount
                    currencyCode
                  }
                  appliesOnEachItem
                }
              }
            }
            ${MINIMUM_REQUIREMENT_FIELDS}
          }
        }
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

/**
 * Creates an automatic free shipping discount.
 */
export const DISCOUNT_AUTOMATIC_FREE_SHIPPING_CREATE = `
  mutation discountAutomaticFreeShippingCreate($freeShippingAutomaticDiscount: DiscountAutomaticFreeShippingInput!) {
    discountAutomaticFreeShippingCreate(freeShippingAutomaticDiscount: $freeShippingAutomaticDiscount) {
      automaticDiscountNode {
        id
        automaticDiscount {
          ... on DiscountAutomaticFreeShipping {
            title
            status
            startsAt
            endsAt
            combinesWith {
              orderDiscounts
              productDiscounts
              shippingDiscounts
            }
            ${MINIMUM_REQUIREMENT_FIELDS}
            maximumShippingPrice {
              amount
              currencyCode
            }
            destinationSelection {
              ... on DiscountCountryAll {
                allCountries
              }
              ... on DiscountCountries {
                countries
                includeRestOfWorld
              }
            }
          }
        }
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

/**
 * Creates an automatic BXGY discount.
 */
export const DISCOUNT_AUTOMATIC_BXGY_CREATE = `
  mutation discountAutomaticBxgyCreate($automaticBxgyDiscount: DiscountAutomaticBxgyInput!) {
    discountAutomaticBxgyCreate(automaticBxgyDiscount: $automaticBxgyDiscount) {
      automaticDiscountNode {
        id
        automaticDiscount {
          ... on DiscountAutomaticBxgy {
            title
            status
            startsAt
            endsAt
            combinesWith {
              orderDiscounts
              productDiscounts
              shippingDiscounts
            }
            customerBuys {
              items {
                ${DISCOUNT_ITEMS_FIELDS}
              }
              value {
                ... on DiscountQuantity {
                  quantity
                }
              }
            }
            customerGets {
              items {
                ${DISCOUNT_ITEMS_FIELDS}
              }
              value {
                ... on DiscountOnQuantity {
                  quantity {
                    quantity
                  }
                  effect {
                    ... on DiscountPercentage {
                      percentage
                    }
                    ... on DiscountAmount {
                      amount {
                        amount
                        currencyCode
                      }
                    }
                  }
                }
              }
            }
            usesPerOrderLimit
          }
        }
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

// ---------------------------------------------------------------------------
// Update Mutations
// ---------------------------------------------------------------------------

export const DISCOUNT_CODE_BASIC_UPDATE = `
  mutation discountCodeBasicUpdate($id: ID!, $basicCodeDiscount: DiscountCodeBasicInput!) {
    discountCodeBasicUpdate(id: $id, basicCodeDiscount: $basicCodeDiscount) {
      codeDiscountNode {
        id
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

export const DISCOUNT_CODE_FREE_SHIPPING_UPDATE = `
  mutation discountCodeFreeShippingUpdate($id: ID!, $freeShippingCodeDiscount: DiscountCodeFreeShippingInput!) {
    discountCodeFreeShippingUpdate(id: $id, freeShippingCodeDiscount: $freeShippingCodeDiscount) {
      codeDiscountNode {
        id
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

export const DISCOUNT_CODE_BXGY_UPDATE = `
  mutation discountCodeBxgyUpdate($id: ID!, $bxgyCodeDiscount: DiscountCodeBxgyInput!) {
    discountCodeBxgyUpdate(id: $id, bxgyCodeDiscount: $bxgyCodeDiscount) {
      codeDiscountNode {
        id
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

export const DISCOUNT_AUTOMATIC_BASIC_UPDATE = `
  mutation discountAutomaticBasicUpdate($id: ID!, $automaticBasicDiscount: DiscountAutomaticBasicInput!) {
    discountAutomaticBasicUpdate(id: $id, automaticBasicDiscount: $automaticBasicDiscount) {
      automaticDiscountNode {
        id
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

export const DISCOUNT_AUTOMATIC_FREE_SHIPPING_UPDATE = `
  mutation discountAutomaticFreeShippingUpdate($id: ID!, $freeShippingAutomaticDiscount: DiscountAutomaticFreeShippingInput!) {
    discountAutomaticFreeShippingUpdate(id: $id, freeShippingAutomaticDiscount: $freeShippingAutomaticDiscount) {
      automaticDiscountNode {
        id
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

export const DISCOUNT_AUTOMATIC_BXGY_UPDATE = `
  mutation discountAutomaticBxgyUpdate($id: ID!, $automaticBxgyDiscount: DiscountAutomaticBxgyInput!) {
    discountAutomaticBxgyUpdate(id: $id, automaticBxgyDiscount: $automaticBxgyDiscount) {
      automaticDiscountNode {
        id
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

// ---------------------------------------------------------------------------
// Delete Mutations
// ---------------------------------------------------------------------------

export const DISCOUNT_CODE_DELETE = `
  mutation discountCodeDelete($id: ID!) {
    discountCodeDelete(id: $id) {
      deletedCodeDiscountId
      userErrors {
        field
        message
        code
      }
    }
  }
`;

export const DISCOUNT_AUTOMATIC_DELETE = `
  mutation discountAutomaticDelete($id: ID!) {
    discountAutomaticDelete(id: $id) {
      deletedAutomaticDiscountId
      userErrors {
        field
        message
        code
      }
    }
  }
`;

// ---------------------------------------------------------------------------
// Read Queries
// ---------------------------------------------------------------------------

export const DISCOUNT_CODE_NODE_QUERY = `
  query discountCodeNode($id: ID!) {
    codeDiscountNode(id: $id) {
      id
      codeDiscount {
        ... on DiscountCodeBasic {
          __typename
          ${DISCOUNT_CODE_FIELDS}
          ${CUSTOMER_SELECTION_FIELDS}
          customerGets {
            items {
              ${DISCOUNT_ITEMS_FIELDS}
            }
            value {
              ... on DiscountPercentage {
                percentage
              }
              ... on DiscountAmount {
                amount {
                  amount
                  currencyCode
                }
                appliesOnEachItem
              }
            }
          }
          ${MINIMUM_REQUIREMENT_FIELDS}
          appliesOnOneTimePurchase
          appliesOnSubscription
          recurringCycleLimit
        }
        ... on DiscountCodeFreeShipping {
          __typename
          ${DISCOUNT_CODE_FIELDS}
          ${CUSTOMER_SELECTION_FIELDS}
          ${MINIMUM_REQUIREMENT_FIELDS}
          maximumShippingPrice {
            amount
            currencyCode
          }
          appliesOnOneTimePurchase
          appliesOnSubscription
          recurringCycleLimit
        }
        ... on DiscountCodeBxgy {
          __typename
          ${DISCOUNT_CODE_FIELDS}
          ${CUSTOMER_SELECTION_FIELDS}
          customerBuys {
            items {
              ${DISCOUNT_ITEMS_FIELDS}
            }
            value {
              ... on DiscountQuantity {
                quantity
              }
            }
          }
          customerGets {
            items {
              ${DISCOUNT_ITEMS_FIELDS}
            }
            value {
              ... on DiscountOnQuantity {
                quantity {
                  quantity
                }
                effect {
                  ... on DiscountPercentage {
                    percentage
                  }
                  ... on DiscountAmount {
                    amount {
                      amount
                      currencyCode
                    }
                  }
                }
              }
            }
          }
          usesPerOrderLimit
        }
      }
    }
  }
`;

export const DISCOUNT_AUTOMATIC_NODE_QUERY = `
  query discountAutomaticNode($id: ID!) {
    automaticDiscountNode(id: $id) {
      id
      automaticDiscount {
        ... on DiscountAutomaticBasic {
          __typename
          title
          status
          startsAt
          endsAt
          combinesWith {
            orderDiscounts
            productDiscounts
            shippingDiscounts
          }
          customerGets {
            items {
              ${DISCOUNT_ITEMS_FIELDS}
            }
            value {
              ... on DiscountPercentage {
                percentage
              }
              ... on DiscountAmount {
                amount {
                  amount
                  currencyCode
                }
                appliesOnEachItem
              }
            }
          }
          ${MINIMUM_REQUIREMENT_FIELDS}
        }
        ... on DiscountAutomaticFreeShipping {
          __typename
          title
          status
          startsAt
          endsAt
          combinesWith {
            orderDiscounts
            productDiscounts
            shippingDiscounts
          }
          ${MINIMUM_REQUIREMENT_FIELDS}
          maximumShippingPrice {
            amount
            currencyCode
          }
        }
        ... on DiscountAutomaticBxgy {
          __typename
          title
          status
          startsAt
          endsAt
          combinesWith {
            orderDiscounts
            productDiscounts
            shippingDiscounts
          }
          customerBuys {
            items {
              ${DISCOUNT_ITEMS_FIELDS}
            }
            value {
              ... on DiscountQuantity {
                quantity
              }
            }
          }
          customerGets {
            items {
              ${DISCOUNT_ITEMS_FIELDS}
            }
            value {
              ... on DiscountOnQuantity {
                quantity {
                  quantity
                }
                effect {
                  ... on DiscountPercentage {
                    percentage
                  }
                  ... on DiscountAmount {
                    amount {
                      amount
                      currencyCode
                    }
                  }
                }
              }
            }
          }
          usesPerOrderLimit
        }
      }
    }
  }
`;

export const DISCOUNT_NODES_LIST_QUERY = `
  query discountNodes($first: Int!, $after: String, $query: String) {
    discountNodes(first: $first, after: $after, query: $query) {
      nodes {
        id
        discount {
          ... on DiscountCodeBasic {
            __typename
            ${DISCOUNT_CODE_FIELDS}
            customerGets {
              items {
                ${DISCOUNT_ITEMS_FIELDS}
              }
              value {
                ... on DiscountPercentage {
                  percentage
                }
                ... on DiscountAmount {
                  amount {
                    amount
                    currencyCode
                  }
                  appliesOnEachItem
                }
              }
            }
            ${MINIMUM_REQUIREMENT_FIELDS}
            appliesOnOneTimePurchase
            appliesOnSubscription
            recurringCycleLimit
          }
          ... on DiscountCodeFreeShipping {
            __typename
            ${DISCOUNT_CODE_FIELDS}
            ${MINIMUM_REQUIREMENT_FIELDS}
            maximumShippingPrice {
              amount
              currencyCode
            }
            appliesOnOneTimePurchase
            appliesOnSubscription
            recurringCycleLimit
          }
          ... on DiscountCodeBxgy {
            __typename
            ${DISCOUNT_CODE_FIELDS}
            customerBuys {
              items {
                ${DISCOUNT_ITEMS_FIELDS}
              }
              value {
                ... on DiscountQuantity {
                  quantity
                }
              }
            }
            customerGets {
              items {
                ${DISCOUNT_ITEMS_FIELDS}
              }
              value {
                ... on DiscountOnQuantity {
                  quantity {
                    quantity
                  }
                  effect {
                    ... on DiscountPercentage {
                      percentage
                    }
                  }
                }
              }
            }
            usesPerOrderLimit
          }
          ... on DiscountAutomaticBasic {
            __typename
            title
            status
            startsAt
            endsAt
            combinesWith {
              orderDiscounts
              productDiscounts
              shippingDiscounts
            }
            customerGets {
              items {
                ${DISCOUNT_ITEMS_FIELDS}
              }
              value {
                ... on DiscountPercentage {
                  percentage
                }
                ... on DiscountAmount {
                  amount {
                    amount
                    currencyCode
                  }
                  appliesOnEachItem
                }
              }
            }
            ${MINIMUM_REQUIREMENT_FIELDS}
          }
          ... on DiscountAutomaticFreeShipping {
            __typename
            title
            status
            startsAt
            endsAt
            combinesWith {
              orderDiscounts
              productDiscounts
              shippingDiscounts
            }
            ${MINIMUM_REQUIREMENT_FIELDS}
            maximumShippingPrice {
              amount
              currencyCode
            }
          }
          ... on DiscountAutomaticBxgy {
            __typename
            title
            status
            startsAt
            endsAt
            combinesWith {
              orderDiscounts
              productDiscounts
              shippingDiscounts
            }
            customerBuys {
              items {
                ${DISCOUNT_ITEMS_FIELDS}
              }
              value {
                ... on DiscountQuantity {
                  quantity
                }
              }
            }
            customerGets {
              items {
                ${DISCOUNT_ITEMS_FIELDS}
              }
              value {
                ... on DiscountOnQuantity {
                  quantity {
                    quantity
                  }
                  effect {
                    ... on DiscountPercentage {
                      percentage
                    }
                  }
                }
              }
            }
            usesPerOrderLimit
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;
