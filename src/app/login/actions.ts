"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signInSchema } from "@/lib/validation/auth";
import { safeNextPath } from "@/lib/auth/navigation";
import { destinationFor, getViewer } from "@/lib/auth/session";

export type AuthFormState = { error: string | null };


export async function signInAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your email and password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  // Deliberately vague: never reveal whether the account exists.
  if (error) return { error: "Email or password is incorrect." };

  await supabase.rpc("accept_pending_memberships");

  const viewer = await getViewer();
  redirect(safeNextPath(parsed.data.next) ?? destinationFor(viewer));
}
