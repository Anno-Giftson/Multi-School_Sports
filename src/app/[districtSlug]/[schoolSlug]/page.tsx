import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";
import { SchoolCard } from "@/components/public/SchoolCard";
import { DraftBanner } from "@/components/public/DraftBanner";
import { ButtonLink } from "@/components/ui/Button";
import { getViewer } from "@/lib/auth/session";
import { loadSchoolPage } from "@/lib/tenant/load";
import { contactEmail, heroHeadline, heroSubhead, safeColor } from "@/lib/tenant/branding";

type Params = { params: Promise<{ districtSlug: string; schoolSlug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { districtSlug, schoolSlug } = await params;
  const page = await loadSchoolPage(districtSlug, schoolSlug);
  if (!page) return { title: "School not found" };

  const title = page.settings.display_name ?? page.school.name;
  const description =
    page.settings.about ?? `${title} athletics: teams, schedule, results, and staff.`;
  const canonical = `/${page.district.slug}/${page.school.slug}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, type: "website" },
  };
}

export default async function SchoolPublicPage({ params }: Params) {
  const { districtSlug, schoolSlug } = await params;
  const page = await loadSchoolPage(districtSlug, schoolSlug);
  if (!page) notFound();

  const viewer = await getViewer();
  const { district, school, settings } = page;
  const siteName = settings.display_name ?? school.name;
  const accent = safeColor(settings.primary_color, "#0f172a");
  const headline = heroHeadline(settings.hero, siteName);
  const subhead = heroSubhead(settings.hero);
  const email = contactEmail(settings.contact);
  const districtHome = `/${district.slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsOrganization",
    name: siteName,
    url: `/${district.slug}/${school.slug}`,
    sport: "High school athletics",
    parentOrganization: { "@type": "Organization", name: district.name },
    ...(email ? { email } : {}),
  };

  return (
    <div className="flex min-h-screen flex-col">
      {!page.published ? <DraftBanner /> : null}
      <SiteHeader
        siteName={siteName}
        accent={accent}
        homeHref={`/${district.slug}/${school.slug}`}
        nav={[
          { href: `/${district.slug}/${school.slug}`, label: "Home" },
          { href: districtHome, label: district.name },
        ]}
        loginHref={`/login?next=${encodeURIComponent(`/${district.slug}/${school.slug}/admin`)}`}
        signedIn={Boolean(viewer.userId)}
      />

      <main className="flex-1">
        <section className="px-6 py-16 text-white" style={{ backgroundColor: accent }}>
          <div className="mx-auto max-w-5xl">
            <p className="text-sm uppercase tracking-widest opacity-80">{district.name}</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{headline}</h1>
            {subhead ? <p className="mt-3 max-w-2xl text-base opacity-90">{subhead}</p> : null}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-6 py-12">
          {settings.about ? (
            <div className="max-w-3xl">
              <h2 className="text-xl font-semibold tracking-tight">About</h2>
              <p className="mt-3 whitespace-pre-line text-slate-700">{settings.about}</p>
            </div>
          ) : null}

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Teams and schedule</h2>
              <p className="mt-2 text-sm text-slate-600">
                Teams, schedules, and results appear here once the school publishes them.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Staff</h2>
              <p className="mt-2 text-sm text-slate-600">
                Athletic directors and coaches are listed once the school publishes its staff directory.
              </p>
            </div>
          </div>

          {page.siblings.length > 0 ? (
            <div className="mt-12">
              <h2 className="text-xl font-semibold tracking-tight">Other schools in {district.name}</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {page.siblings.map((sibling) => (
                  <li key={sibling.id}>
                    <SchoolCard school={sibling} href={`/${district.slug}/${sibling.slug}`} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-12 flex flex-wrap items-center gap-3">
            {email ? (
              <ButtonLink href={`mailto:${email}`} variant="secondary">
                Contact the athletics office
              </ButtonLink>
            ) : null}
            <Link href="/login" className="text-sm font-medium text-slate-900 underline underline-offset-4">
              School staff sign in
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter required={page.districtSettings?.required_footer ?? null} footer={page.districtSettings?.footer ?? null} />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
