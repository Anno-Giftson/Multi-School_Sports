import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ConsoleShell } from "@/components/app/ConsoleShell";
import { loginPath } from "@/lib/auth/navigation";
import { getViewer } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "District console",
  robots: { index: false, follow: false },
};

const MODULES = [
  { title: "Schools", body: "Approve schools, review onboarding, and archive tenants." },
  { title: "Sports and seasons", body: "Maintain the sport catalog, divisions, and standings rules." },
  { title: "Conflicts", body: "Resolve scheduling conflicts across schools in the district." },
  { title: "Billing", body: "See plan status and grace periods for every school." },
];

export default async function DistrictConsolePage({ params }: { params: Promise<{ districtSlug: string }> }) {
  const { districtSlug } = await params;
  const viewer = await getViewer();
  if (!viewer.userId) redirect(loginPath(`/${districtSlug}/district`));

  const access = viewer.districts.find((district) => district.districtSlug === districtSlug);
  if (!access) notFound();

  return (
    <ConsoleShell
      title={`District console · ${districtSlug}`}
      subtitle={`Signed in as ${access.roles.join(", ")}.`}
      email={viewer.email}
      homeHref={`/${districtSlug}`}
      homeLabel="Public site"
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
    </ConsoleShell>
  );
}
