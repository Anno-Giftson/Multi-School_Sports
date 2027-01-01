/**
 * Client-side mirror of `public.school_is_writable(school_id)`.
 * The database helper is the enforcement point; this module drives banners and disabled states.
 */

import type { SchoolStatus, SubscriptionStatus } from "@/types/database";

export const WRITABLE_SUBSCRIPTION_STATUSES: readonly SubscriptionStatus[] = [
  "trialing",
  "active",
  "past_due",
  "grace",
];

export type SchoolAccess =
  | { writable: true; reason: "trialing" | "active" | "past_due" | "grace" }
  | {
      writable: false;
      reason: "no-subscription" | "school-inactive" | "read-only" | "canceled";
    };

export function schoolAccess(
  schoolStatus: SchoolStatus,
  subscriptionStatus: SubscriptionStatus | null | undefined,
): SchoolAccess {
  if (schoolStatus !== "active") {
    return { writable: false, reason: "school-inactive" };
  }
  if (!subscriptionStatus) {
    return { writable: false, reason: "no-subscription" };
  }
  if (subscriptionStatus === "read_only") {
    return { writable: false, reason: "read-only" };
  }
  if (subscriptionStatus === "canceled") {
    return { writable: false, reason: "canceled" };
  }
  return { writable: true, reason: subscriptionStatus };
}

export function isSchoolWritable(
  schoolStatus: SchoolStatus,
  subscriptionStatus: SubscriptionStatus | null | undefined,
): boolean {
  return schoolAccess(schoolStatus, subscriptionStatus).writable;
}

export function accessBanner(access: SchoolAccess): string | null {
  if (access.writable) {
    if (access.reason === "grace") {
      return "Payment is overdue. You are in the grace period; update billing before it ends to keep editing.";
    }
    if (access.reason === "past_due") {
      return "Payment is past due. Editing stays available, but update billing to avoid the grace period.";
    }
    if (access.reason === "trialing") {
      return "This school is on a trial. Add billing details before the trial ends.";
    }
    return null;
  }

  switch (access.reason) {
    case "read-only":
      return "This school is read-only. Public pages stay online, but editing is disabled until billing is restored.";
    case "canceled":
      return "This subscription is canceled. Public pages stay online, but editing is disabled.";
    case "school-inactive":
      return "This school is not active. Contact your district office.";
    case "no-subscription":
      return "No subscription is attached to this school yet. Contact your district office.";
  }
}
