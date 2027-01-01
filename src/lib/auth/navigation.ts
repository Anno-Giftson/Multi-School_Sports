/**
 * Guards for the `next` query parameter. Only same-origin absolute paths are allowed, so a crafted
 * login link cannot bounce a user to another host after authentication.
 */
export function safeNextPath(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith("/")) return null;
  if (value.startsWith("//")) return null;
  if (value.includes("\\")) return null;
  if (value.startsWith("/login") || value.startsWith("/auth/")) return null;
  return value;
}

export function loginPath(next?: string | null): string {
  const target = safeNextPath(next);
  return target ? `/login?next=${encodeURIComponent(target)}` : "/login";
}
