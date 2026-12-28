import { describe, expect, it } from "vitest";
import {
  DISTRICT_ROLES,
  PLATFORM_ROLES,
  SCHOOL_ROLES,
  can,
  canAny,
  capabilitiesOf,
  isDistrictRole,
  isPlatformRole,
  isSchoolRole,
} from "@/lib/permissions/roles";

describe("role catalog", () => {
  it("contains exactly the documented roles", () => {
    expect([...PLATFORM_ROLES]).toEqual(["PLATFORM_OWNER", "PLATFORM_SUPPORT"]);
    expect([...DISTRICT_ROLES]).toEqual(["DISTRICT_ADMIN", "DISTRICT_OPS", "DISTRICT_FINANCE"]);
    expect([...SCHOOL_ROLES]).toEqual([
      "SCHOOL_AD",
      "COACH",
      "NURSE",
      "SUPERVISOR",
      "VOLUNTEER",
      "STUDENT",
      "PARENT",
    ]);
  });

  it("classifies roles by scope", () => {
    expect(isPlatformRole("PLATFORM_SUPPORT")).toBe(true);
    expect(isDistrictRole("DISTRICT_OPS")).toBe(true);
    expect(isSchoolRole("COACH")).toBe(true);
    expect(isSchoolRole("DISTRICT_ADMIN")).toBe(false);
  });
});

describe("district capability boundaries", () => {
  it("district admins never get private school data by default", () => {
    expect(can("DISTRICT_ADMIN", "district.private_school_data")).toBe(false);
    expect(can("DISTRICT_ADMIN", "student.medical")).toBe(false);
    expect(can("DISTRICT_ADMIN", "school.teams")).toBe(false);
  });

  it("district ops cannot see billing or approve schools", () => {
    expect(can("DISTRICT_OPS", "district.billing_view")).toBe(false);
    expect(can("DISTRICT_OPS", "district.school_approval")).toBe(false);
    expect(can("DISTRICT_OPS", "district.conflict_resolution")).toBe(true);
  });

  it("district finance sees billing only", () => {
    expect(capabilitiesOf("DISTRICT_FINANCE")).toEqual(["district.billing_view"]);
  });
});

describe("platform capability boundaries", () => {
  it("support cannot change billing", () => {
    expect(can("PLATFORM_SUPPORT", "platform.billing_override")).toBe(false);
    expect(can("PLATFORM_OWNER", "platform.billing_override")).toBe(true);
  });

  it("support does not read private school data", () => {
    expect(can("PLATFORM_SUPPORT", "student.medical")).toBe(false);
    expect(can("PLATFORM_SUPPORT", "district.private_school_data")).toBe(false);
  });
});

describe("school capability boundaries", () => {
  it("school ADs manage their school but not the district", () => {
    expect(can("SCHOOL_AD", "school.staff")).toBe(true);
    expect(can("SCHOOL_AD", "score.submit")).toBe(true);
    expect(can("SCHOOL_AD", "district.school_approval")).toBe(false);
    expect(can("SCHOOL_AD", "district.conflict_resolution")).toBe(false);
  });

  it("coaches cannot manage staff, billing, or resolve conflicts", () => {
    expect(can("COACH", "school.teams")).toBe(true);
    expect(can("COACH", "school.staff")).toBe(false);
    expect(can("COACH", "school.billing")).toBe(false);
    expect(can("COACH", "district.conflict_resolution")).toBe(false);
  });

  it("parents and students see only their own records", () => {
    expect(can("PARENT", "child.records")).toBe(true);
    expect(can("PARENT", "school.teams")).toBe(false);
    expect(can("STUDENT", "student.own_record")).toBe(true);
    expect(can("STUDENT", "child.records")).toBe(false);
  });

  it("nurses get medical access only", () => {
    expect(capabilitiesOf("NURSE")).toEqual(["student.medical"]);
  });

  it("multi-role checks use any-of semantics", () => {
    expect(canAny(["COACH", "SCHOOL_AD"], "school.staff")).toBe(true);
    expect(canAny(["COACH", "PARENT"], "school.staff")).toBe(false);
  });
});
