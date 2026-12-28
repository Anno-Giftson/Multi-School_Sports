/**
 * UI-side mirror of the capability matrix in the build plan.
 *
 * This module decides what to render. It is not a security boundary: every write is still
 * authorized by RLS and the security-definer helpers in supabase/migrations.
 */

export const PLATFORM_ROLES = ["PLATFORM_OWNER", "PLATFORM_SUPPORT"] as const;
export const DISTRICT_ROLES = ["DISTRICT_ADMIN", "DISTRICT_OPS", "DISTRICT_FINANCE"] as const;
export const SCHOOL_ROLES = [
  "SCHOOL_AD",
  "COACH",
  "NURSE",
  "SUPERVISOR",
  "VOLUNTEER",
  "STUDENT",
  "PARENT",
] as const;

export type PlatformRole = (typeof PLATFORM_ROLES)[number];
export type DistrictRole = (typeof DISTRICT_ROLES)[number];
export type SchoolRole = (typeof SCHOOL_ROLES)[number];
export type Role = PlatformRole | DistrictRole | SchoolRole;

export type Capability =
  | "platform.settings"
  | "platform.billing_override"
  | "district.settings"
  | "district.school_approval"
  | "district.sport_catalog"
  | "district.standings_rules"
  | "district.conflict_resolution"
  | "district.billing_view"
  | "district.audit"
  | "district.private_school_data"
  | "school.branding"
  | "school.staff"
  | "school.teams"
  | "school.schedule"
  | "school.venues"
  | "school.billing"
  | "school.audit"
  | "score.submit"
  | "score.dispute"
  | "student.medical"
  | "student.own_record"
  | "child.records";

const SCHOOL_AD_CAPABILITIES: Capability[] = [
  "school.branding",
  "school.staff",
  "school.teams",
  "school.schedule",
  "school.venues",
  "school.billing",
  "school.audit",
  "score.submit",
  "score.dispute",
  "student.medical",
];

const CAPABILITIES: Record<Role, readonly Capability[]> = {
  PLATFORM_OWNER: [
    "platform.settings",
    "platform.billing_override",
    "district.settings",
    "district.school_approval",
    "district.sport_catalog",
    "district.standings_rules",
    "district.conflict_resolution",
    "district.billing_view",
    "district.audit",
  ],
  // Support helps, but does not change billing and does not read private school data.
  PLATFORM_SUPPORT: ["district.settings", "district.school_approval", "district.conflict_resolution", "district.audit"],
  DISTRICT_ADMIN: [
    "district.settings",
    "district.school_approval",
    "district.sport_catalog",
    "district.standings_rules",
    "district.conflict_resolution",
    "district.billing_view",
    "district.audit",
  ],
  DISTRICT_OPS: ["district.conflict_resolution", "district.sport_catalog"],
  DISTRICT_FINANCE: ["district.billing_view"],
  SCHOOL_AD: SCHOOL_AD_CAPABILITIES,
  COACH: ["school.teams", "school.schedule", "score.submit", "student.medical"],
  NURSE: ["student.medical"],
  SUPERVISOR: ["school.schedule", "school.venues"],
  VOLUNTEER: ["school.schedule"],
  STUDENT: ["student.own_record"],
  PARENT: ["child.records"],
};

export function capabilitiesOf(role: Role): readonly Capability[] {
  return CAPABILITIES[role];
}

export function can(role: Role, capability: Capability): boolean {
  return CAPABILITIES[role].includes(capability);
}

export function canAny(roles: readonly Role[], capability: Capability): boolean {
  return roles.some((role) => can(role, capability));
}

export function isPlatformRole(role: string): role is PlatformRole {
  return (PLATFORM_ROLES as readonly string[]).includes(role);
}

export function isDistrictRole(role: string): role is DistrictRole {
  return (DISTRICT_ROLES as readonly string[]).includes(role);
}

export function isSchoolRole(role: string): role is SchoolRole {
  return (SCHOOL_ROLES as readonly string[]).includes(role);
}

/** The capability check used by every district console route. */
export function isDistrictConsoleRole(role: Role): boolean {
  return isDistrictRole(role);
}
