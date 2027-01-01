/**
 * Where a signed-in user belongs after login. Pure so the redirect matrix can be unit tested
 * without a database.
 */

export type DestinationAccess = {
  platformRoles: readonly string[];
  districts: readonly { districtSlug: string }[];
  schools: readonly { districtSlug: string; schoolSlug: string }[];
};

export const SELECT_SCHOOL_PATH = "/select-school";
export const NO_ACCESS_PATH = "/no-access";

/**
 * Priority is deliberate: platform staff land on the platform console, district staff on their
 * district console, and a user with several schools is asked to choose. Only a single school
 * membership may skip the picker.
 */
export function loginDestination(access: DestinationAccess): string {
  if (access.platformRoles.length > 0) return "/platform";

  const districts = unique(access.districts.map((d) => d.districtSlug));
  if (districts.length === 1) return `/${districts[0]}/district`;
  if (districts.length > 1) return SELECT_SCHOOL_PATH;

  const schools = dedupeSchools(access.schools);
  if (schools.length === 1) return `/${schools[0]?.districtSlug}/${schools[0]?.schoolSlug}/admin`;
  if (schools.length > 1) return SELECT_SCHOOL_PATH;

  return NO_ACCESS_PATH;
}

export function schoolAdminPath(districtSlug: string, schoolSlug: string): string {
  return `/${districtSlug}/${schoolSlug}/admin`;
}

export function districtConsolePath(districtSlug: string): string {
  return `/${districtSlug}/district`;
}

export function schoolPublicPath(districtSlug: string, schoolSlug: string): string {
  return `/${districtSlug}/${schoolSlug}`;
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function dedupeSchools(schools: DestinationAccess["schools"]): { districtSlug: string; schoolSlug: string }[] {
  const seen = new Map<string, { districtSlug: string; schoolSlug: string }>();
  for (const school of schools) {
    seen.set(`${school.districtSlug}/${school.schoolSlug}`, {
      districtSlug: school.districtSlug,
      schoolSlug: school.schoolSlug,
    });
  }
  return [...seen.values()];
}
