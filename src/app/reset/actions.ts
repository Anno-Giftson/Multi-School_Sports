"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/env";
import { newPasswordSchema, resetRequestSchema } from "@/lib/validation/auth";
import { destinationFor, getViewer } from "@/lib/auth/session";

export type ResetRequestState = { error: string | null; sent: boolean };
export type PasswordState = { error: string | null };


export async function requestResetAction(
  _prev: ResetRequestState,
  formData: FormData,
): Promise<ResetRequestState> {
  const parsed = resetRequestSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter your email address.", sent: false };
  }

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent("/reset/update")}`,
  });

  // Always report success: revealing which addresses exist would leak account membership.
  return { error: null, sent: true };
}

export async function updatePasswordAction(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const parsed = newPasswordSchema.safeParse({
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your new password." };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "Your reset link has expired. Request a new one." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "We could not update your password. Request a new link." };

  await supabase.rpc("accept_pending_memberships");
  const viewer = await getViewer();
  redirect(destinationFor(viewer));
}
