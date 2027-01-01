import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { DistrictRole, PlatformRole, SchoolRole } from "@/types/database";
import { loginDestination } from "@/lib/auth/destination";

export type SchoolAccess = {
  membershipId: string;
  schoolId: string;
  schoolSlug: string;
  districtId: string;
  districtSlug: string;
  roles: SchoolRole[];
};

export type DistrictAccess = {
  districtId: string;
  districtSlug: string;
  roles: DistrictRole[];
};

export type Viewer = {
  userId: string | null;
  email: string | null;
  fullName: string | null;
  platformRoles: PlatformRole[];
  districts: DistrictAccess[];
  schools: SchoolAccess[];
};

export function emptyViewer(): Viewer {
  return { userId: null, email: null, fullName: null, platformRoles: [], districts: [], schools: [] };
}

/**
 * The single source of truth for "who is asking". Memberships come from the database on every
 * request, so removing a membership revokes access immediately instead of waiting for a token to
 * expire. Cached per request so a page and its metadata share one set of queries.
 */
export const getViewer = cache(async (): Promise<Viewer> => {
  let supabase: Awaited<ReturnType<typeof createClient>>;
  try {
    supabase = await createClient();
  } catch {
    return emptyViewer();
  }

  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return emptyViewer();

  const [platformResult, districtResult, schoolResult, profileResult] = await Promise.all([
    supabase.from("platform_memberships").select("role, status").eq("user_id", user.id).eq("status", "active"),
    supabase.from("district_memberships").select("district_id, role, status").eq("user_id", user.id).eq("status", "active"),
    supabase.from("school_memberships").select("id, school_id, district_id, status").eq("user_id", user.id).eq("status", "active"),
    supabase.from("profiles").select("full_name, email").eq("id", user.id).maybeSingle(),
  ]);

  const memberships = schoolResult.data ?? [];
  const membershipIds = memberships.map((row) => row.id);

  const rolesResult = membershipIds.length
    ? await supabase.from("school_member_roles").select("membership_id, role").in("membership_id", membershipIds)
    : { data: [] as { membership_id: string; role: SchoolRole }[] };

  const schoolIds = [...new Set(memberships.map((row) => row.school_id))];
  const districtIds = [
    ...new Set([
      ...(districtResult.data ?? []).map((row) => row.district_id),
      ...memberships.map((row) => row.district_id),
    ]),
  ];

  const [schoolsResult, districtsResult] = await Promise.all([
    schoolIds.length
      ? supabase.from("schools").select("id, slug, district_id").in("id", schoolIds)
      : Promise.resolve({ data: [] as { id: string; slug: string; district_id: string }[] }),
    districtIds.length
      ? supabase.from("districts").select("id, slug").in("id", districtIds)
      : Promise.resolve({ data: [] as { id: string; slug: string }[] }),
  ]);

  const schoolById = new Map((schoolsResult.data ?? []).map((row) => [row.id, row]));
  const districtSlugById = new Map((districtsResult.data ?? []).map((row) => [row.id, row.slug]));
  const rolesByMembership = new Map<string, SchoolRole[]>();
  for (const row of rolesResult.data ?? []) {
    const list = rolesByMembership.get(row.membership_id) ?? [];
    list.push(row.role);
    rolesByMembership.set(row.membership_id, list);
  }

  const schools: SchoolAccess[] = [];
  for (const membership of memberships) {
    const school = schoolById.get(membership.school_id);
    const districtSlug = districtSlugById.get(membership.district_id);
    if (!school || !districtSlug) continue;
    schools.push({
      membershipId: membership.id,
      schoolId: school.id,
      schoolSlug: school.slug,
      districtId: membership.district_id,
      districtSlug,
      roles: rolesByMembership.get(membership.id) ?? [],
    });
  }

  const districts: DistrictAccess[] = [];
  for (const row of districtResult.data ?? []) {
    const slug = districtSlugById.get(row.district_id);
    if (!slug) continue;
    const existing = districts.find((entry) => entry.districtId === row.district_id);
    if (existing) {
      existing.roles.push(row.role);
    } else {
      districts.push({ districtId: row.district_id, districtSlug: slug, roles: [row.role] });
    }
  }

  return {
    userId: user.id,
    email: profileResult.data?.email ?? user.email ?? null,
    fullName: profileResult.data?.full_name ?? null,
    platformRoles: (platformResult.data ?? []).map((row) => row.role),
    districts,
    schools,
  };
});

export function isPlatformStaff(viewer: Viewer): boolean {
  return viewer.platformRoles.length > 0;
}

export function isSchoolAdmin(viewer: Viewer, schoolId: string): boolean {
  return viewer.schools.some((school) => school.schoolId === schoolId && school.roles.includes("SCHOOL_AD"));
}

export function isDistrictMember(viewer: Viewer, districtId: string): boolean {
  return viewer.districts.some((district) => district.districtId === districtId);
}

/**
 * Draft pages are visible to the people who can edit them: school admins, district staff, and
 * platform staff. Everyone else gets a 404, never a "this is private" hint.
 */
export function canPreviewDraft(viewer: Viewer, tenant: { schoolId?: string; districtId: string }): boolean {
  if (isPlatformStaff(viewer)) return true;
  if (isDistrictMember(viewer, tenant.districtId)) return true;
  if (!tenant.schoolId) return false;
  return viewer.schools.some((school) => school.schoolId === tenant.schoolId && school.roles.includes("SCHOOL_AD"));
}

export function destinationFor(viewer: Viewer): string {
  return loginDestination({
    platformRoles: viewer.platformRoles,
    districts: viewer.districts,
    schools: viewer.schools,
  });
}
