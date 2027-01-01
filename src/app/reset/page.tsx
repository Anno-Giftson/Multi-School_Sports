import type { Metadata } from "next";
import Link from "next/link";
import { ResetRequestForm } from "./ResetRequestForm";

export const metadata: Metadata = {
  title: "Reset your password",
  robots: { index: false, follow: false },
};

export default function ResetPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-6 py-16">
      <div>
        <Link href="/login" className="text-sm font-medium text-slate-600 underline underline-offset-4">
          Back to sign in
        </Link>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Reset your password</h1>
        <p className="mt-1 text-sm text-slate-600">We will email you a link to choose a new password.</p>
      </div>
      <ResetRequestForm />
    </main>
  );
}
