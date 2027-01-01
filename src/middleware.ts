import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const PROTECTED_PATTERNS = [
  /^\/select-school(\/|$)/,
  /^\/platform(\/|$)/,
  /^\/reset\/update(\/|$)/,
  /^\/[^/]+\/district(\/|$)/,
  /^\/[^/]+\/[^/]+\/admin(\/|$)/,
];

export async function middleware(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const { pathname } = request.nextUrl;

  if (user || !PROTECTED_PATTERNS.some((pattern) => pattern.test(pathname))) {
    return response;
  }

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = new URLSearchParams({ next: pathname }).toString();
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
