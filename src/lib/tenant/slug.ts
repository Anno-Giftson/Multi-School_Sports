/**
 * Slug rules for district and school routes. The database check constraint
 * `slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 63` is the authority; this module mirrors
 * it so the UI can normalize input and reject bad values before a round trip.
 */

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_SLUG_LENGTH = 63;

/** Route segments that must never be claimed by a tenant. */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "admin",
  "api",
  "apply",
  "district",
  "invite",
  "login",
  "logout",
  "news",
  "platform",
  "reset",
  "results",
  "schedule",
  "schools",
  "select-school",
  "staff",
  "standings",
  "teams",
  "_next",
  "robots.txt",
  "sitemap.xml",
  "favicon.ico",
  "manifest.webmanifest",
]);

export function normalizeSlug(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, "");
}

export function isValidSlug(slug: string): boolean {
  return slug.length <= MAX_SLUG_LENGTH && SLUG_PATTERN.test(slug);
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug);
}

export type SlugProblem = "empty" | "too-long" | "invalid-characters" | "reserved";

export function slugProblem(slug: string): SlugProblem | null {
  if (slug.length === 0) return "empty";
  if (slug.length > MAX_SLUG_LENGTH) return "too-long";
  if (!isValidSlug(slug)) return "invalid-characters";
  if (isReservedSlug(slug)) return "reserved";
  return null;
}

export function assertUsableSlug(slug: string): void {
  const problem = slugProblem(slug);
  if (problem) {
    throw new Error(`Slug "${slug}" is not usable: ${problem}`);
  }
}
