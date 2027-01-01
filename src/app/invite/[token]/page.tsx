import type { Metadata } from "next";
import { AcceptInviteForm } from "./AcceptInviteForm";

export const metadata: Metadata = {
  title: "Accept your invitation",
  robots: { index: false, follow: false },
};

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-6 py-16">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Accept your invitation</h1>
        <p className="mt-1 text-sm text-slate-600">
          Choose a password to finish joining. Your school or district membership activates as soon as you do.
        </p>
      </div>
      <AcceptInviteForm token={token} />
    </main>
  );
}
