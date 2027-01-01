import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import { canPreviewDraft, getViewer, type Viewer } from "@/lib/auth/session";
import type { DistrictPublicSettingsRow, DistrictsRow, SchoolPublicSettingsRow, SchoolsRow } from "@/types/database";

export type SchoolCard = {
  id: string;
  slug: string;
  name: string;
  displayName: string;
  logoUrl: string | null;
  primaryColor: string | null;
};

export type DistrictPage = {
  district: DistrictsRow;
  settings: DistrictPublicSettingsRow | null;
  published: boolean;
  canPreview: boolean;
  schools: SchoolCard[];
};

export type SchoolPage = {
  district: DistrictsRow;
  districtSettings: DistrictPublicSettingsRow | null;
  school: SchoolsRow;
  settings: SchoolPublicSettingsRow;
  published: boolean;
  canPreview: boolean;
  siblings: SchoolCard[];
};

/**
 * Public reads use a cookie-less anon client, and switch to the session client only when the
 * visitor is signed in and might be allowed to see a draft. Tenant visibility is decided here, not
 * in components, so every public route applies the same rules.
 */
async function tenantClient(viewer: Viewer) {
  return viewer.userId ? await createClient() : createPublicClient();
}

export async function loadDistrictPage(slug: string): Promise<DistrictPage | null> {
  const viewer = await getViewer();
  const db = await tenantClient(viewer);

  const { data: district } = await db.from("districts").select("*").eq("slug", slug).maybeSingle();
  if (!district) return null;

  const canPreview = canPreviewDraft(viewer, { districtId: district.id });
  if (district.status !== "active" && !canPreview) return null;

  const { data: settings } = await db
    .from("district_public_settings")
    .select("*")
    .eq("district_id", district.id)
    .maybeSingle();

  const published = Boolean(settings?.published);
  if (!published && !canPreview) return null;

  const { data: schools } = await db
    .from("schools")
    .select("id, slug, name, status, logo_url")
    .eq("district_id", district.id)
    .order("name");

  const visible = (schools ?? []).filter((school) => school.status === "active" || canPreview);
  const pages = await loadPublishedPages(
    db,
    visible.map((school) => school.id),
  );

  const cards: SchoolCard[] = [];
  for (const school of visible) {
    const page = pages.get(school.id);
    if (!page && !canPreview) continue;
    cards.push({
      id: school.id,
      slug: school.slug,
      name: school.name,
      displayName: page?.display_name ?? school.name,
      logoUrl: page?.logo_url ?? school.logo_url,
      primaryColor: page?.primary_color ?? null,
    });
  }

  return { district, settings: settings ?? null, published, canPreview, schools: cards };
}

export async function loadSchoolPage(districtSlug: string, schoolSlug: string): Promise<SchoolPage | null> {
  const viewer = await getViewer();
  const db = await tenantClient(viewer);

  const { data: district } = await db.from("districts").select("*").eq("slug", districtSlug).maybeSingle();
  if (!district) return null;

  const { data: school } = await db
    .from("schools")
    .select("*")
    .eq("district_id", district.id)
    .eq("slug", schoolSlug)
    .maybeSingle();
  if (!school) return null;

  const canPreview = canPreviewDraft(viewer, { districtId: district.id, schoolId: school.id });
  if (district.status !== "active" && !canPreview) return null;
  if (school.status !== "active" && !canPreview) return null;

  const [settingsResult, districtSettingsResult] = await Promise.all([
    db.from("school_public_settings").select("*").eq("school_id", school.id).maybeSingle(),
    db.from("district_public_settings").select("*").eq("district_id", district.id).maybeSingle(),
  ]);

  const settings = settingsResult.data;
  const published = settings?.status === "published";
  if (!settings || (!published && !canPreview)) return null;

  const { data: siblings } = await db
    .from("schools")
    .select("id, slug, name, status, logo_url")
    .eq("district_id", district.id)
    .eq("status", "active")
    .neq("id", school.id)
    .order("name");

  const siblingPages = await loadPublishedPages(
    db,
    (siblings ?? []).map((row) => row.id),
  );

  const siblingCards: SchoolCard[] = (siblings ?? []).flatMap((row) => {
    const page = siblingPages.get(row.id);
    if (!page) return [];
    return [
      {
        id: row.id,
        slug: row.slug,
        name: row.name,
        displayName: page.display_name ?? row.name,
        logoUrl: page.logo_url ?? row.logo_url,
        primaryColor: page.primary_color,
      },
    ];
  });

  return {
    district,
    districtSettings: districtSettingsResult.data ?? null,
    school,
    settings,
    published,
    canPreview,
    siblings: siblingCards,
  };
}

async function loadPublishedPages(
  db: Awaited<ReturnType<typeof tenantClient>>,
  schoolIds: string[],
): Promise<Map<string, SchoolPublicSettingsRow>> {
  if (schoolIds.length === 0) return new Map();

  const { data } = await db
    .from("school_public_settings")
    .select("*")
    .in("school_id", schoolIds)
    .eq("status", "published");

  return new Map((data ?? []).map((row) => [row.school_id, row]));
}

export async function listPublishedDistricts(): Promise<{ slug: string; name: string; siteName: string | null }[]> {
  const db = createPublicClient();
  const { data: districts } = await db.from("districts").select("id, slug, name").eq("status", "active").order("name");
  if (!districts?.length) return [];

  const { data: settings } = await db
    .from("district_public_settings")
    .select("district_id, site_name, published")
    .in(
      "district_id",
      districts.map((row) => row.id),
    )
    .eq("published", true);

  const siteNameByDistrict = new Map((settings ?? []).map((row) => [row.district_id, row.site_name]));
  return districts.flatMap((district) => {
    if (!siteNameByDistrict.has(district.id)) return [];
    return [{ slug: district.slug, name: district.name, siteName: siteNameByDistrict.get(district.id) ?? null }];
  });
}

export async function listPublishedSchoolPaths(): Promise<{ districtSlug: string; schoolSlug: string }[]> {
  const db = createPublicClient();
  const { data: schools } = await db.from("schools").select("id, slug, district_id").eq("status", "active");
  if (!schools?.length) return [];

  const { data: pages } = await db
    .from("school_public_settings")
    .select("school_id")
    .in(
      "school_id",
      schools.map((row) => row.id),
    )
    .eq("status", "published");
  const published = new Set((pages ?? []).map((row) => row.school_id));

  const { data: districts } = await db
    .from("districts")
    .select("id, slug")
    .in(
      "id",
      [...new Set(schools.map((row) => row.district_id))],
    )
    .eq("status", "active");
  const districtSlugById = new Map((districts ?? []).map((row) => [row.id, row.slug]));

  return schools.flatMap((school) => {
    const districtSlug = districtSlugById.get(school.district_id);
    if (!districtSlug || !published.has(school.id)) return [];
    return [{ districtSlug, schoolSlug: school.slug }];
  });
}
