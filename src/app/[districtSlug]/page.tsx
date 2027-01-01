import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";
import { SchoolCard } from "@/components/public/SchoolCard";
import { DraftBanner } from "@/components/public/DraftBanner";
import { ButtonLink } from "@/components/ui/Button";
import { getViewer } from "@/lib/auth/session";
import { loadDistrictPage } from "@/lib/tenant/load";
import { contactEmail, heroHeadline, heroSubhead, safeColor } from "@/lib/tenant/branding";

type Params = { params: Promise<{ districtSlug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { districtSlug } = await params;
  const page = await loadDistrictPage(districtSlug);
  if (!page) return { title: "District not found" };

  const siteName = page.settings?.site_name ?? page.district.name;
  const description = heroSubhead(page.settings?.hero ?? null) ?? `${siteName} athletics: schools, teams, and schedules.`;
  return {
    title: siteName,
    description,
    alternates: { canonical: `/${page.district.slug}` },
    openGraph: { title: siteName, description, url: `/${page.district.slug}`, type: "website" },
  };
}

export default async function DistrictPage({ params }: Params) {
  const { districtSlug } = await params;
  const page = await loadDistrictPage(districtSlug);
  if (!page) notFound();

  const viewer = await getViewer();
  const settings = page.settings;
  const siteName = settings?.site_name ?? page.district.name;
  const accent = safeColor(settings?.primary_color, "#1d4ed8");
  const headline = heroHeadline(settings?.hero ?? null, page.district.name);
  const subhead = heroSubhead(settings?.hero ?? null);
  const email = contactEmail(settings?.contact ?? null);

  return (
    <div className="flex min-h-screen flex-col">
      {!page.published ? <DraftBanner /> : null}
      <SiteHeader
        siteName={siteName}
        accent={accent}
        homeHref={`/${page.district.slug}`}
        nav={[
          { href: `/${page.district.slug}`, label: "Home" },
          { href: `/${page.district.slug}/schools`, label: "Schools" },
        ]}
        loginHref="/login"
        signedIn={Boolean(viewer.userId)}
      />

      <main className="flex-1">
        <section className="px-6 py-16 text-white" style={{ backgroundColor: accent }}>
          <div className="mx-auto max-w-5xl">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{headline}</h1>
            {subhead ? <p className="mt-3 max-w-2xl text-base opacity-90">{subhead}</p> : null}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-6 py-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Schools</h2>
              <p className="mt-1 text-sm text-slate-600">
                {page.schools.length === 1 ? "1 school in this district." : `${page.schools.length} schools in this district.`}
              </p>
            </div>
            {email ? (
              <ButtonLink href={`mailto:${email}`} variant="secondary">
                Contact the district
              </ButtonLink>
            ) : null}
          </div>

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

          <p className="mt-10 text-sm text-slate-600">
            Looking for your team schedule?{" "}
            <Link href="/login" className="font-medium text-slate-900 underline underline-offset-4">
              Sign in
            </Link>{" "}
            to manage your school.
          </p>
        </section>
      </main>

      <SiteFooter required={settings?.required_footer ?? null} footer={settings?.footer ?? null} />
    </div>
  );
}
