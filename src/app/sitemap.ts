import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { listPublishedDistricts, listPublishedSchoolPaths } from "@/lib/tenant/load";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const home: MetadataRoute.Sitemap = [{ url: `${base}/`, changeFrequency: "weekly", priority: 1 }];

  try {
    const [districts, schools] = await Promise.all([listPublishedDistricts(), listPublishedSchoolPaths()]);
    return [
      ...home,
      ...districts.map((district) => ({
        url: `${base}/${district.slug}`,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
      ...districts.map((district) => ({
        url: `${base}/${district.slug}/schools`,
        changeFrequency: "monthly" as const,
        priority: 0.5,
      })),
      ...schools.map((school) => ({
        url: `${base}/${school.districtSlug}/${school.schoolSlug}`,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
    ];
  } catch {
    // A sitemap outage must never take the site down, and the build has no database.
    return home;
  }
}
