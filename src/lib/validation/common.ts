import { z } from "zod";
import { MAX_SLUG_LENGTH, SLUG_PATTERN, isReservedSlug } from "@/lib/tenant/slug";

export const uuidSchema = z.string().uuid();

export const slugSchema = z
  .string()
  .min(1)
  .max(MAX_SLUG_LENGTH)
  .regex(SLUG_PATTERN, "Use lowercase letters, numbers, and single hyphens.")
  .refine((value) => !isReservedSlug(value), "This slug is reserved by the platform.");

export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a six-digit hex color.");

export const emailSchema = z.string().trim().toLowerCase().email();

export const publicPageStatusSchema = z.enum(["draft", "published", "hidden"]);

export const membershipRoleSchema = z.enum([
  "SCHOOL_AD",
  "COACH",
  "NURSE",
  "SUPERVISOR",
  "VOLUNTEER",
  "STUDENT",
  "PARENT",
]);
