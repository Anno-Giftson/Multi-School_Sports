"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { newPasswordSchema } from "@/lib/validation/auth";
import { destinationFor, getViewer } from "@/lib/auth/session";

export type InviteState = { error: string | null };


export async function acceptInviteAction(_prev: InviteState, formData: FormData): Promise<InviteState> {
  const token = String(formData.get("token") ?? "").trim();
  if (!token) return { error: "This invite link is missing its token." };

  const parsed = newPasswordSchema.safeParse({
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your new password." };

  const supabase = await createClient();
  const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: token, type: "invite" });
  if (otpError) {
    return { error: "This invitation has expired or was already used. Ask for a new one." };
  }

  const { error: passwordError } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (passwordError) return { error: "We could not set your password. Try again." };

  await supabase.rpc("accept_pending_memberships");
  redirect(destinationFor(await getViewer()));
}
