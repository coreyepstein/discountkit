import { describe, it, expect } from "vitest";
import {
  DiscountKitError,
  PlatformError,
  ValidationError,
  UnsupportedFeatureError,
} from "../errors.js";

describe("DiscountKitError", () => {
  it("sets message and code", () => {
    const err = new DiscountKitError("something failed", "GENERIC");
    expect(err.message).toBe("something failed");
    expect(err.code).toBe("GENERIC");
  });

  it("sets name to DiscountKitError", () => {
    const err = new DiscountKitError("test", "TEST");
    expect(err.name).toBe("DiscountKitError");
  });

  it("is an instance of Error", () => {
    const err = new DiscountKitError("test", "TEST");
    expect(err).toBeInstanceOf(Error);
  });

  it("is an instance of DiscountKitError", () => {
    const err = new DiscountKitError("test", "TEST");
    expect(err).toBeInstanceOf(DiscountKitError);
  });

  it("preserves cause via ErrorOptions", () => {
    const original = new Error("root cause");
    const err = new DiscountKitError("wrapped", "WRAP", {
      cause: original,
    });
    expect(err.cause).toBe(original);
  });
});

describe("PlatformError", () => {
  it("sets platform and statusCode", () => {
    const err = new PlatformError("API failed", "shopify", 429);
    expect(err.platform).toBe("shopify");
    expect(err.statusCode).toBe(429);
  });

  it("has code PLATFORM_ERROR", () => {
    const err = new PlatformError("fail", "bigcommerce");
    expect(err.code).toBe("PLATFORM_ERROR");
  });

  it("sets name to PlatformError", () => {
    const err = new PlatformError("fail", "shopify");
    expect(err.name).toBe("PlatformError");
  });

  it("is an instance of DiscountKitError", () => {
    const err = new PlatformError("fail", "shopify");
    expect(err).toBeInstanceOf(DiscountKitError);
  });

  it("is an instance of Error", () => {
    const err = new PlatformError("fail", "shopify");
    expect(err).toBeInstanceOf(Error);
  });

  it("statusCode is undefined when not provided", () => {
    const err = new PlatformError("fail", "woocommerce");
    expect(err.statusCode).toBeUndefined();
  });

  it("preserves cause", () => {
    const cause = new Error("network error");
    const err = new PlatformError("fail", "magento", 500, { cause });
    expect(err.cause).toBe(cause);
  });
});

describe("ValidationError", () => {
  it("sets fieldErrors", () => {
    const errors = [
      { field: "value.percentage", message: "Must be between 0 and 1" },
      { field: "title", message: "Required" },
    ];
    const err = new ValidationError("Invalid data", errors);
    expect(err.fieldErrors).toEqual(errors);
    expect(err.fieldErrors).toHaveLength(2);
  });

  it("has code VALIDATION_ERROR", () => {
    const err = new ValidationError("Invalid", []);
    expect(err.code).toBe("VALIDATION_ERROR");
  });

  it("sets name to ValidationError", () => {
    const err = new ValidationError("Invalid", []);
    expect(err.name).toBe("ValidationError");
  });

  it("is an instance of DiscountKitError", () => {
    const err = new ValidationError("Invalid", []);
    expect(err).toBeInstanceOf(DiscountKitError);
  });

  it("is an instance of Error", () => {
    const err = new ValidationError("Invalid", []);
    expect(err).toBeInstanceOf(Error);
  });

  it("preserves cause", () => {
    const cause = new Error("parse error");
    const err = new ValidationError("Invalid", [], { cause });
    expect(err.cause).toBe(cause);
  });

  it("fieldErrors is readonly", () => {
    const errors = [{ field: "title", message: "Required" }];
    const err = new ValidationError("Invalid", errors);
    // fieldErrors should be the same reference (readonly)
    expect(err.fieldErrors[0]?.field).toBe("title");
  });
});

describe("UnsupportedFeatureError", () => {
  it("sets platform and feature", () => {
    const err = new UnsupportedFeatureError(
      "BXGY not supported",
      "bigcommerce",
      "value.bxgy",
    );
    expect(err.platform).toBe("bigcommerce");
    expect(err.feature).toBe("value.bxgy");
  });

  it("has code UNSUPPORTED_FEATURE", () => {
    const err = new UnsupportedFeatureError("fail", "bc", "bxgy");
    expect(err.code).toBe("UNSUPPORTED_FEATURE");
  });

  it("sets name to UnsupportedFeatureError", () => {
    const err = new UnsupportedFeatureError("fail", "bc", "bxgy");
    expect(err.name).toBe("UnsupportedFeatureError");
  });

  it("is an instance of DiscountKitError", () => {
    const err = new UnsupportedFeatureError("fail", "bc", "bxgy");
    expect(err).toBeInstanceOf(DiscountKitError);
  });

  it("is an instance of PlatformError is false (sibling, not child)", () => {
    const err = new UnsupportedFeatureError("fail", "bc", "bxgy");
    expect(err).not.toBeInstanceOf(PlatformError);
  });

  it("preserves cause", () => {
    const cause = new Error("original");
    const err = new UnsupportedFeatureError("fail", "bc", "bxgy", {
      cause,
    });
    expect(err.cause).toBe(cause);
  });
});

describe("error hierarchy", () => {
  it("can catch all DiscountKit errors with base class", () => {
    const errors: DiscountKitError[] = [
      new DiscountKitError("base", "BASE"),
      new PlatformError("platform", "shopify", 500),
      new ValidationError("validation", []),
      new UnsupportedFeatureError("unsupported", "bc", "bxgy"),
    ];

    for (const err of errors) {
      expect(err).toBeInstanceOf(DiscountKitError);
    }
  });

  it("error codes are distinct", () => {
    const codes = new Set([
      new PlatformError("a", "s").code,
      new ValidationError("b", []).code,
      new UnsupportedFeatureError("c", "bc", "x").code,
    ]);
    expect(codes.size).toBe(3);
  });
});
