import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { getViewer } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "No workspace yet",
  robots: { index: false, follow: false },
};

export default async function NoAccessPage() {
  const viewer = await getViewer();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">No workspace yet</h1>
      <p className="text-sm text-slate-600">
        {viewer.email ? `${viewer.email} is signed in, but` : "This account"} has no active school or district
        membership. Ask your athletic director or district office to send an invitation.
      </p>
      <div className="flex gap-3">
        <form action="/auth/signout" method="post">
          <Button type="submit" variant="secondary">
            Sign out
          </Button>
        </form>
        <Link href="/" className="self-center text-sm font-medium text-slate-900 underline underline-offset-4">
          Back to home
        </Link>
      </div>
    </main>
  );
}
