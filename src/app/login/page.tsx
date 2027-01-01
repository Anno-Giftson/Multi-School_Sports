import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "./LoginForm";
import { safeNextPath } from "@/lib/auth/navigation";
import { destinationFor, getViewer } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to manage your school, district, or the platform.",
  robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = safeNextPath(next);

  const viewer = await getViewer();
  if (viewer.userId) redirect(target ?? destinationFor(viewer));

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-6 py-16">
      <div>
        <Link href="/" className="text-sm font-medium text-slate-600 underline underline-offset-4">
          District Sports
        </Link>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1 text-sm text-slate-600">Use the email address your school or district invited.</p>
      </div>

      <LoginForm next={target} />

      <p className="text-sm text-slate-600">
        Forgot your password?{" "}
        <Link href="/reset" className="font-medium text-slate-900 underline underline-offset-4">
          Reset it
        </Link>
      </p>
    </main>
  );
}
