import Link from "next/link";
import type { SchoolCard as SchoolCardData } from "@/lib/tenant/load";

export function SchoolCard({ school, href }: { school: SchoolCardData; href: string }) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm"
    >
      <span
        aria-hidden
        className="flex size-11 shrink-0 items-center justify-center rounded-lg text-base font-semibold text-white"
        style={{ backgroundColor: school.primaryColor ?? "#0f172a" }}
      >
        {school.displayName.slice(0, 1)}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium text-slate-900 group-hover:underline">{school.displayName}</span>
        <span className="block truncate text-sm text-slate-500">{school.name}</span>
      </span>
    </Link>
  );
}
