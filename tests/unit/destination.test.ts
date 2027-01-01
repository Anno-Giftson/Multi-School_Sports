import { describe, expect, it } from "vitest";
import { NO_ACCESS_PATH, SELECT_SCHOOL_PATH, loginDestination } from "@/lib/auth/destination";

const none = { platformRoles: [], districts: [], schools: [] };

describe("loginDestination", () => {
  it("sends platform staff to the platform console", () => {
    expect(loginDestination({ ...none, platformRoles: ["PLATFORM_OWNER"] })).toBe("/platform");
  });

  it("prefers the platform console over district and school memberships", () => {
    const destination = loginDestination({
      platformRoles: ["PLATFORM_SUPPORT"],
      districts: [{ districtSlug: "riverside" }],
      schools: [{ districtSlug: "riverside", schoolSlug: "northfield" }],
    });
    expect(destination).toBe("/platform");
  });

  it("sends a single district membership to the district console", () => {
    expect(loginDestination({ ...none, districts: [{ districtSlug: "riverside" }] })).toBe("/riverside/district");
  });

  it("sends a user with two districts to the picker", () => {
    const destination = loginDestination({
      ...none,
      districts: [{ districtSlug: "riverside" }, { districtSlug: "lakeside" }],
    });
    expect(destination).toBe(SELECT_SCHOOL_PATH);
  });

  it("sends a single school membership straight to the school admin", () => {
    const destination = loginDestination({
      ...none,
      schools: [{ districtSlug: "riverside", schoolSlug: "northfield" }],
    });
    expect(destination).toBe("/riverside/northfield/admin");
  });

  it("sends a user with two schools to the picker", () => {
    const destination = loginDestination({
      ...none,
      schools: [
        { districtSlug: "riverside", schoolSlug: "northfield" },
        { districtSlug: "riverside", schoolSlug: "southfield" },
      ],
    });
    expect(destination).toBe(SELECT_SCHOOL_PATH);
  });

  it("treats duplicate memberships at the same school as one school", () => {
    const destination = loginDestination({
      ...none,
      schools: [
        { districtSlug: "riverside", schoolSlug: "northfield" },
        { districtSlug: "riverside", schoolSlug: "northfield" },
      ],
    });
    expect(destination).toBe("/riverside/northfield/admin");
  });

  it("prefers the district console when a user has both a district and a school", () => {
    const destination = loginDestination({
      ...none,
      districts: [{ districtSlug: "riverside" }],
      schools: [{ districtSlug: "riverside", schoolSlug: "northfield" }],
    });
    expect(destination).toBe("/riverside/district");
  });

  it("falls back to the no-access page for a user without memberships", () => {
    expect(loginDestination(none)).toBe(NO_ACCESS_PATH);
  });
});
