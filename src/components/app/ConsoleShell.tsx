import Link from "next/link";
import { Button } from "@/components/ui/Button";

export function ConsoleShell({
  title,
  subtitle,
  email,
  homeHref,
  homeLabel,
  children,
}: {
  title: string;
  subtitle: string;
  email: string | null;
  homeHref: string;
  homeLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-slate-500">District Sports</p>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h1>
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-600">
            {email ? <span className="hidden sm:inline">{email}</span> : null}
            <Link href={homeHref} className="font-medium text-slate-900 underline underline-offset-4">
              {homeLabel}
            </Link>
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="secondary">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        <p className="text-sm text-slate-600">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </main>
    </div>
  );
}
