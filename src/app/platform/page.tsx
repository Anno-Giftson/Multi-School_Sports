import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ConsoleShell } from "@/components/app/ConsoleShell";
import { loginPath } from "@/lib/auth/navigation";
import { getViewer } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Platform console",
  robots: { index: false, follow: false },
};

const MODULES = [
  { title: "Districts", body: "Create districts, approve schools, and suspend tenants." },
  { title: "Plans and billing overrides", body: "Adjust plans, trials, and grace periods per school." },
  { title: "Audit", body: "Search platform-wide audit events by actor, tenant, and action." },
];

export default async function PlatformConsolePage() {
  const viewer = await getViewer();
  if (!viewer.userId) redirect(loginPath("/platform"));
  if (viewer.platformRoles.length === 0) notFound();

  return (
    <ConsoleShell
      title="Platform console"
      subtitle={`Signed in as ${viewer.platformRoles.join(", ")}.`}
      email={viewer.email}
      homeHref="/"
      homeLabel="Home"
    >
      <ul className="grid gap-3 sm:grid-cols-3">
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
