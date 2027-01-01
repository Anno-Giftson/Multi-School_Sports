import type { Json } from "@/types/database";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** Tenant colors come from the database, so anything that is not a plain hex triplet is rejected. */
export function safeColor(value: string | null | undefined, fallback: string): string {
  return value && HEX_COLOR.test(value) ? value : fallback;
}

export function contrastText(background: string): "#ffffff" | "#0f172a" {
  const hex = safeColor(background, "#0f172a").slice(1);
  const red = Number.parseInt(hex.slice(0, 2), 16);
  const green = Number.parseInt(hex.slice(2, 4), 16);
  const blue = Number.parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  return luminance > 0.6 ? "#0f172a" : "#ffffff";
}

function textField(value: Json, key: string): string | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const field = value[key];
  return typeof field === "string" && field.trim().length > 0 ? field.trim() : null;
}

export function heroHeadline(hero: Json, fallback: string): string {
  return textField(hero, "headline") ?? fallback;
}

export function heroSubhead(hero: Json): string | null {
  return textField(hero, "subhead");
}

export function contactEmail(contact: Json): string | null {
  const email = textField(contact, "email");
  return email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null;
}
