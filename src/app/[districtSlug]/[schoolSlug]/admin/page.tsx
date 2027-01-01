import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ConsoleShell } from "@/components/app/ConsoleShell";
import { loginPath } from "@/lib/auth/navigation";
import { getViewer } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "School admin",
  robots: { index: false, follow: false },
};

const MODULES = [
  { title: "Public page", body: "Edit branding, hero, about, and contact details, then publish." },
  { title: "Teams and staff", body: "Create teams, assign coaches, and manage staff roles." },
  { title: "Schedule", body: "Add games, venues, and opponents; publish the season schedule." },
  { title: "Results", body: "Submit scores, confirm results, and track disputes." },
];

export default async function SchoolAdminPage({
  params,
}: {
  params: Promise<{ districtSlug: string; schoolSlug: string }>;
}) {
  const { districtSlug, schoolSlug } = await params;
  const viewer = await getViewer();
  if (!viewer.userId) redirect(loginPath(`/${districtSlug}/${schoolSlug}/admin`));

  const access = viewer.schools.find(
    (school) => school.districtSlug === districtSlug && school.schoolSlug === schoolSlug,
  );
  if (!access) notFound();

  return (
    <ConsoleShell
      title={`${schoolSlug} admin`}
      subtitle={`Signed in as ${access.roles.join(", ") || "member"}.`}
      email={viewer.email}
      homeHref={`/${districtSlug}/${schoolSlug}`}
      homeLabel="Public page"
    >
      <ul className="grid gap-3 sm:grid-cols-2">
        {MODULES.map((module) => (
          <li key={module.title} className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">{module.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{module.body}</p>
            <p className="mt-3 text-xs uppercase tracking-widest text-slate-400">Coming soon</p>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-slate-600">
        Your public page is at{" "}
        <Link
          href={`/${districtSlug}/${schoolSlug}`}
          className="font-medium text-slate-900 underline underline-offset-4"
        >
          /{districtSlug}/{schoolSlug}
        </Link>
        .
      </p>
    </ConsoleShell>
  );
}
