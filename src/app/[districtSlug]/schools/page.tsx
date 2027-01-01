import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";
import { SchoolCard } from "@/components/public/SchoolCard";
import { DraftBanner } from "@/components/public/DraftBanner";
import { getViewer } from "@/lib/auth/session";
import { loadDistrictPage } from "@/lib/tenant/load";
import { safeColor } from "@/lib/tenant/branding";

type Params = { params: Promise<{ districtSlug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { districtSlug } = await params;
  const page = await loadDistrictPage(districtSlug);
  if (!page) return { title: "District not found" };

  const siteName = page.settings?.site_name ?? page.district.name;
  return {
    title: `Schools · ${siteName}`,
    description: `Every school in ${page.district.name}.`,
    alternates: { canonical: `/${page.district.slug}/schools` },
  };
}

export default async function DistrictSchoolsPage({ params }: Params) {
  const { districtSlug } = await params;
  const page = await loadDistrictPage(districtSlug);
  if (!page) notFound();

  const viewer = await getViewer();
  const settings = page.settings;
  const siteName = settings?.site_name ?? page.district.name;

  return (
    <div className="flex min-h-screen flex-col">
      {!page.published ? <DraftBanner /> : null}
      <SiteHeader
        siteName={siteName}
        accent={safeColor(settings?.primary_color, "#1d4ed8")}
        homeHref={`/${page.district.slug}`}
        nav={[
          { href: `/${page.district.slug}`, label: "Home" },
          { href: `/${page.district.slug}/schools`, label: "Schools" },
        ]}
        loginHref="/login"
        signedIn={Boolean(viewer.userId)}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <h1 className="text-2xl font-semibold tracking-tight">Schools in {page.district.name}</h1>
        <p className="mt-1 text-sm text-slate-600">Choose a school to see its teams, schedule, and staff.</p>

        {page.schools.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
            No school pages have been published yet.
          </p>
        ) : (
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {page.schools.map((school) => (
              <li key={school.id}>
                <SchoolCard school={school} href={`/${page.district.slug}/${school.slug}`} />
              </li>
            ))}
          </ul>
        )}
      </main>

      <SiteFooter required={settings?.required_footer ?? null} footer={settings?.footer ?? null} />
    </div>
  );
}
