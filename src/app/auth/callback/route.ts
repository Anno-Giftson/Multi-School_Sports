import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/navigation";

/**
 * Landing point for Supabase email links (invite, recovery, magic link). Both the PKCE `code` and
 * the `token_hash` styles are supported, so either email template works.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const next = safeNextPath(url.searchParams.get("next")) ?? "/";

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL("/login?error=link-invalid", url.origin));
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType });
    if (error) return NextResponse.redirect(new URL("/login?error=link-invalid", url.origin));
  } else {
    return NextResponse.redirect(new URL("/login", url.origin));
  }

  await supabase.rpc("accept_pending_memberships");
  return NextResponse.redirect(new URL(next, url.origin));
}
