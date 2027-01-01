import { describe, expect, it } from "vitest";
import { contactEmail, contrastText, heroHeadline, heroSubhead, safeColor } from "@/lib/tenant/branding";

describe("safeColor", () => {
  it("keeps a valid hex color", () => {
    expect(safeColor("#166534", "#000000")).toBe("#166534");
  });

  it("falls back for a non-hex value", () => {
    expect(safeColor("red", "#000000")).toBe("#000000");
  });

  it("rejects a css injection attempt", () => {
    expect(safeColor("red;background:url(https://evil.example)", "#000000")).toBe("#000000");
  });

  it("falls back for null", () => {
    expect(safeColor(null, "#123456")).toBe("#123456");
  });
});

describe("contrastText", () => {
  it("uses light text on a dark background", () => {
    expect(contrastText("#052e16")).toBe("#ffffff");
  });

  it("uses dark text on a light background", () => {
    expect(contrastText("#fef3c7")).toBe("#0f172a");
  });
});

describe("hero helpers", () => {
  it("reads a headline", () => {
    expect(heroHeadline({ headline: "Home of the Falcons" }, "Fallback")).toBe("Home of the Falcons");
  });

  it("falls back when the headline is missing or blank", () => {
    expect(heroHeadline({}, "Fallback")).toBe("Fallback");
    expect(heroHeadline({ headline: "   " }, "Fallback")).toBe("Fallback");
    expect(heroHeadline(null, "Fallback")).toBe("Fallback");
    expect(heroHeadline([1, 2, 3], "Fallback")).toBe("Fallback");
  });

  it("reads a subhead only when present", () => {
    expect(heroSubhead({ subhead: "Every sport, one district" })).toBe("Every sport, one district");
    expect(heroSubhead({})).toBeNull();
  });
});

describe("contactEmail", () => {
  it("keeps a valid address", () => {
    expect(contactEmail({ email: "ad@northfield.test" })).toBe("ad@northfield.test");
  });

  it("drops an invalid address", () => {
    expect(contactEmail({ email: "not-an-email" })).toBeNull();
    expect(contactEmail({})).toBeNull();
  });
});
