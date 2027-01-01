import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ui/Button";
import { destinationFor, getViewer } from "@/lib/auth/session";
import { listPublishedDistricts } from "@/lib/tenant/load";

export const metadata: Metadata = {
  title: "District Sports",
  description: "Public pages and operations for multi-school district athletics.",
  alternates: { canonical: "/" },
};

export default async function Home() {
  const viewer = await getViewer();
  if (viewer.userId) redirect(destinationFor(viewer));

  const districts = await listPublishedDistricts().catch(() => []);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center gap-8 px-6 py-16">
      <div>
        <p className="text-xs uppercase tracking-widest text-slate-500">District Sports</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Multi-school district athletics</h1>
        <p className="mt-3 max-w-xl text-slate-600">
          One place for district and school athletics pages, schedules, results, and the staff tools behind them.
        </p>
      </div>

      {districts.length > 0 ? (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-widest text-slate-500">Districts</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {districts.map((district) => (
              <li key={district.slug}>
                <Link
                  href={`/${district.slug}`}
                  className="block rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm"
                >
                  <span className="block font-medium text-slate-900">{district.siteName ?? district.name}</span>
                  <span className="block text-sm text-slate-500">/{district.slug}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
          No district pages have been published yet.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href="/login">Sign in</ButtonLink>
        <Link href="/reset" className="text-sm font-medium text-slate-700 underline underline-offset-4">
          Forgot your password?
        </Link>
      </div>
    </main>
  );
}
