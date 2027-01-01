import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-widest text-slate-500">404</p>
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-sm text-slate-600">
        This page does not exist, or it is not published yet. If you followed a link from a school, the page may still
        be a draft.
      </p>
      <Link href="/" className="text-sm font-medium text-slate-900 underline underline-offset-4">
        Back to home
      </Link>
    </main>
  );
}
