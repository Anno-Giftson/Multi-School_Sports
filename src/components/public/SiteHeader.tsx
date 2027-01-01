import Link from "next/link";
import { contrastText, safeColor } from "@/lib/tenant/branding";

type NavItem = { href: string; label: string };

export function SiteHeader({
  siteName,
  accent,
  homeHref,
  nav,
  loginHref,
  signedIn,
}: {
  siteName: string;
  accent: string | null;
  homeHref: string;
  nav: NavItem[];
  loginHref: string;
  signedIn: boolean;
}) {
  const background = safeColor(accent, "#0f172a");
  const text = contrastText(background);

  return (
    <header style={{ backgroundColor: background, color: text }}>
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        <Link href={homeHref} className="text-lg font-semibold tracking-tight">
          {siteName}
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-md px-3 py-2 opacity-90 hover:opacity-100">
              {item.label}
            </Link>
          ))}
          {signedIn ? (
            <form action="/auth/signout" method="post">
              <button type="submit" className="rounded-md px-3 py-2 opacity-90 hover:opacity-100">
                Sign out
              </button>
            </form>
          ) : (
            <Link href={loginHref} className="rounded-md px-3 py-2 font-medium underline underline-offset-4">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
