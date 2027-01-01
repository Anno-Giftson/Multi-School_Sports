import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ConsoleShell } from "@/components/app/ConsoleShell";
import { NO_ACCESS_PATH, districtConsolePath, schoolAdminPath } from "@/lib/auth/destination";
import { getViewer } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Choose a workspace",
  robots: { index: false, follow: false },
};

export default async function SelectSchoolPage() {
  const viewer = await getViewer();
  if (!viewer.userId) redirect("/login?next=%2Fselect-school");

  const hasOptions = viewer.platformRoles.length > 0 || viewer.districts.length > 0 || viewer.schools.length > 0;
  if (!hasOptions) redirect(NO_ACCESS_PATH);

  return (
    <ConsoleShell
      title="Choose a workspace"
      subtitle="Your account has more than one workspace. Pick where you want to work."
      email={viewer.email}
      homeHref="/"
      homeLabel="Home"
    >
      <ul className="grid gap-3">
        {viewer.platformRoles.length > 0 ? (
          <li>
            <Link
              href="/platform"
              className="block rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-sm"
            >
              <span className="block font-medium text-slate-900">Platform console</span>
              <span className="block text-sm text-slate-600">{viewer.platformRoles.join(", ")}</span>
            </Link>
          </li>
        ) : null}

        {viewer.districts.map((district) => (
          <li key={district.districtId}>
            <Link
              href={districtConsolePath(district.districtSlug)}
              className="block rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-sm"
            >
              <span className="block font-medium text-slate-900">District · {district.districtSlug}</span>
              <span className="block text-sm text-slate-600">{district.roles.join(", ")}</span>
            </Link>
          </li>
        ))}

        {viewer.schools.map((school) => (
          <li key={school.membershipId}>
            <Link
              href={schoolAdminPath(school.districtSlug, school.schoolSlug)}
              className="block rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-sm"
            >
              <span className="block font-medium text-slate-900">School · {school.schoolSlug}</span>
              <span className="block text-sm text-slate-600">
                {school.districtSlug} · {school.roles.join(", ") || "member"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </ConsoleShell>
  );
}
