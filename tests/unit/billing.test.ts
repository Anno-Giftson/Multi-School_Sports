import { describe, expect, it } from "vitest";
import { accessBanner, isSchoolWritable, schoolAccess } from "@/lib/billing/status";
import type { SchoolStatus, SubscriptionStatus } from "@/types/database";

const subscriptionStatuses: SubscriptionStatus[] = [
  "trialing",
  "active",
  "past_due",
  "grace",
  "read_only",
  "canceled",
];

describe("isSchoolWritable", () => {
  it("matches the database helper for every subscription status", () => {
    const expected: Record<SubscriptionStatus, boolean> = {
      trialing: true,
      active: true,
      past_due: true,
      grace: true,
      read_only: false,
      canceled: false,
    };

    for (const status of subscriptionStatuses) {
      expect(isSchoolWritable("active", status)).toBe(expected[status]);
    }
  });

  it("fails closed when the school is not active", () => {
    const inactive: SchoolStatus[] = ["pending", "suspended", "archived"];
    for (const status of inactive) {
      expect(isSchoolWritable(status, "active")).toBe(false);
    }
  });

  it("fails closed without a subscription", () => {
    expect(isSchoolWritable("active", null)).toBe(false);
    expect(isSchoolWritable("active", undefined)).toBe(false);
  });
});

describe("schoolAccess", () => {
  it("reports the reason a school is blocked", () => {
    expect(schoolAccess("active", "read_only")).toEqual({ writable: false, reason: "read-only" });
    expect(schoolAccess("suspended", "active")).toEqual({ writable: false, reason: "school-inactive" });
    expect(schoolAccess("active", null)).toEqual({ writable: false, reason: "no-subscription" });
    expect(schoolAccess("active", "grace")).toEqual({ writable: true, reason: "grace" });
  });
});

describe("accessBanner", () => {
  it("stays quiet for healthy subscriptions", () => {
    expect(accessBanner(schoolAccess("active", "active"))).toBeNull();
  });

  it("explains the grace and read-only states", () => {
    expect(accessBanner(schoolAccess("active", "grace"))).toMatch(/grace period/i);
    expect(accessBanner(schoolAccess("active", "read_only"))).toMatch(/read-only/i);
    expect(accessBanner(schoolAccess("active", "past_due"))).toMatch(/past due/i);
    expect(accessBanner(schoolAccess("archived", "active"))).toMatch(/not active/i);
  });

  it("always explains a blocked state", () => {
    for (const status of subscriptionStatuses) {
      const access = schoolAccess("active", status);
      if (!access.writable) {
        expect(accessBanner(access)).toBeTruthy();
      }
    }
  });
});
