import { describe, expect, it } from "vitest";
import { loginPath, safeNextPath } from "@/lib/auth/navigation";

describe("safeNextPath", () => {
  it("accepts an internal path", () => {
    expect(safeNextPath("/riverside/northfield/admin")).toBe("/riverside/northfield/admin");
  });

  it("rejects absolute URLs", () => {
    expect(safeNextPath("https://evil.example/steal")).toBeNull();
  });

  it("rejects protocol-relative URLs", () => {
    expect(safeNextPath("//evil.example/steal")).toBeNull();
  });

  it("rejects backslash tricks", () => {
    expect(safeNextPath("/\\evil.example")).toBeNull();
  });

  it("rejects loops back into the auth flow", () => {
    expect(safeNextPath("/login?next=/login")).toBeNull();
    expect(safeNextPath("/auth/callback?code=abc")).toBeNull();
  });

  it("rejects empty input", () => {
    expect(safeNextPath(null)).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
    expect(safeNextPath("")).toBeNull();
  });
});

describe("loginPath", () => {
  it("carries a safe next target", () => {
    expect(loginPath("/riverside/northfield/admin")).toBe("/login?next=%2Friverside%2Fnorthfield%2Fadmin");
  });

  it("drops an unsafe next target", () => {
    expect(loginPath("https://evil.example")).toBe("/login");
  });

  it("works without a target", () => {
    expect(loginPath()).toBe("/login");
  });
});
