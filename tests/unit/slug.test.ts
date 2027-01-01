import { describe, expect, it } from "vitest";
import {
  MAX_SLUG_LENGTH,
  assertUsableSlug,
  isReservedSlug,
  isValidSlug,
  normalizeSlug,
  slugProblem,
} from "@/lib/tenant/slug";
import { slugSchema } from "@/lib/validation/common";

describe("normalizeSlug", () => {
  it("lowercases and hyphenates human names", () => {
    expect(normalizeSlug("Northfield High School")).toBe("northfield-high-school");
    expect(normalizeSlug("  Southfield   Prep  ")).toBe("southfield-prep");
  });

  it("strips punctuation and apostrophes", () => {
    expect(normalizeSlug("St. Mary's Academy")).toBe("st-marys-academy");
    expect(normalizeSlug("O'Neill Prep")).toBe("oneill-prep");
  });

  it("folds accents", () => {
    expect(normalizeSlug("École Secondaire")).toBe("ecole-secondaire");
  });

  it("collapses separator runs and trims hyphens", () => {
    expect(normalizeSlug("---A__B---C---")).toBe("a-b-c");
  });

  it("truncates to the maximum length without a trailing hyphen", () => {
    const slug = normalizeSlug("a".repeat(70));
    expect(slug.length).toBe(MAX_SLUG_LENGTH);
    expect(normalizeSlug(`${"a".repeat(62)}-tail`).endsWith("-")).toBe(false);
  });

  it("produces slugs that pass validation", () => {
    for (const name of ["Riverside", "Northfield High", "St. Mary's"]) {
      expect(isValidSlug(normalizeSlug(name))).toBe(true);
    }
  });
});

describe("isValidSlug", () => {
  it("accepts the documented pattern", () => {
    expect(isValidSlug("northfield")).toBe(true);
    expect(isValidSlug("northfield-high-2")).toBe(true);
    expect(isValidSlug("a")).toBe(true);
  });

  it("rejects malformed slugs", () => {
    for (const bad of ["", "-leading", "trailing-", "double--hyphen", "UPPER", "space here", "under_score", "a".repeat(64)]) {
      expect(isValidSlug(bad)).toBe(false);
    }
  });
});

describe("reserved slugs", () => {
  it("blocks platform route segments", () => {
    for (const reserved of ["admin", "api", "district", "platform", "login", "apply", "standings", "sitemap.xml"]) {
      expect(isReservedSlug(reserved)).toBe(true);
    }
  });

  it("allows ordinary school names", () => {
    expect(isReservedSlug("northfield")).toBe(false);
  });
});

describe("slugProblem", () => {
  it("reports the first problem", () => {
    expect(slugProblem("")).toBe("empty");
    expect(slugProblem("a".repeat(64))).toBe("too-long");
    expect(slugProblem("Bad Slug")).toBe("invalid-characters");
    expect(slugProblem("admin")).toBe("reserved");
    expect(slugProblem("northfield")).toBeNull();
  });
});

describe("assertUsableSlug", () => {
  it("throws with the reason", () => {
    expect(() => assertUsableSlug("admin")).toThrow(/reserved/);
    expect(() => assertUsableSlug("northfield")).not.toThrow();
  });
});

describe("slugSchema", () => {
  it("accepts valid slugs", () => {
    expect(slugSchema.parse("northfield-high")).toBe("northfield-high");
  });

  it("rejects reserved and malformed slugs", () => {
    expect(slugSchema.safeParse("admin").success).toBe(false);
    expect(slugSchema.safeParse("North Field").success).toBe(false);
    expect(slugSchema.safeParse("").success).toBe(false);
  });
});
