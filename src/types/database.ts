/**
 * Hand-maintained database types for the Phase 1 schema.
 * Regenerate with `supabase gen types typescript --local > src/types/database.ts` once the
 * Supabase CLI is available, and delete this comment.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row, Generated extends keyof Row> = {
  Row: Row;
  Insert: Omit<Row, Generated> & Partial<Pick<Row, Generated>>;
  Update: Partial<Row>;
  Relationships: [];
};

export type PlatformRole = "PLATFORM_OWNER" | "PLATFORM_SUPPORT";
export type DistrictRole = "DISTRICT_ADMIN" | "DISTRICT_OPS" | "DISTRICT_FINANCE";
export type SchoolRole = "SCHOOL_AD" | "COACH" | "NURSE" | "SUPERVISOR" | "VOLUNTEER" | "STUDENT" | "PARENT";
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "grace" | "read_only" | "canceled";
export type SchoolStatus = "pending" | "active" | "suspended" | "archived";
export type DistrictStatus = "active" | "suspended" | "archived";
export type MembershipStatus = "invited" | "active" | "disabled";
export type PublicPageStatus = "draft" | "published" | "hidden";

export type PlatformSettingsRow = {
  id: boolean;
  platform_name: string;
  support_email: string;
  default_trial_days: number;
  default_grace_days: number;
  score_confirmation_hours: number;
  created_at: string;
  updated_at: string;
}

export type PlatformMembershipsRow = {
  id: string;
  user_id: string;
  role: PlatformRole;
  status: "active" | "disabled";
  created_at: string;
  updated_at: string;
}

export type DistrictsRow = {
  id: string;
  slug: string;
  name: string;
  status: DistrictStatus;
  branding: Json;
  created_at: string;
  updated_at: string;
}

export type DistrictMembershipsRow = {
  id: string;
  district_id: string;
  user_id: string;
  role: DistrictRole;
  status: MembershipStatus;
  created_at: string;
  updated_at: string;
}

export type SchoolsRow = {
  id: string;
  district_id: string;
  slug: string;
  name: string;
  status: SchoolStatus;
  logo_url: string | null;
  branding: Json;
  created_at: string;
  updated_at: string;
}

export type ProfilesRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export type SchoolMembershipsRow = {
  id: string;
  district_id: string;
  school_id: string;
  user_id: string;
  status: MembershipStatus;
  created_at: string;
  updated_at: string;
}

export type SchoolMemberRolesRow = {
  id: string;
  district_id: string;
  school_id: string;
  membership_id: string;
  role: SchoolRole;
  created_at: string;
}

export type AuditEventsRow = {
  id: string;
  actor_user_id: string | null;
  actor_role: string | null;
  district_id: string | null;
  school_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  before: Json | null;
  after: Json | null;
  reason: string | null;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
}

export type DistrictPublicSettingsRow = {
  district_id: string;
  site_name: string | null;
  logo_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  hero: Json;
  footer: string | null;
  required_footer: string | null;
  contact: Json;
  social: Json;
  school_directory_visible: boolean;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export type SchoolPublicSettingsRow = {
  school_id: string;
  district_id: string;
  display_name: string | null;
  logo_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  hero: Json;
  about: string | null;
  contact: Json;
  social: Json;
  sections: Json;
  status: PublicPageStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export type SettingLockKey =
  | "display_name"
  | "logo_url"
  | "primary_color"
  | "secondary_color"
  | "hero"
  | "about"
  | "contact"
  | "social"
  | "sections";

export type SettingLocksRow = {
  id: string;
  district_id: string;
  key: SettingLockKey;
  locked: boolean;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export type PlansRow = {
  id: string;
  code: string;
  name: string;
  price_cents: number;
  currency: string;
  interval: "month" | "year";
  trial_days: number;
  grace_days: number;
  features: Json;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export type SchoolSubscriptionsRow = {
  id: string;
  school_id: string;
  district_id: string;
  plan_id: string | null;
  status: SubscriptionStatus;
  trial_ends_at: string | null;
  current_period_end: string | null;
  grace_ends_at: string | null;
  provider: "manual" | "razorpay" | "stripe" | null;
  provider_customer_id: string | null;
  provider_subscription_id: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
  updated_at: string;
}

export type EntitlementsRow = {
  id: string;
  school_id: string;
  district_id: string;
  key: string;
  value: Json;
  source: "plan" | "override" | "manual";
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export type BillingEventsRow = {
  id: string;
  school_id: string | null;
  provider: string;
  provider_event_id: string;
  event_type: string;
  payload: Json;
  processed_at: string | null;
  created_at: string;
}

export type Database = {
  public: {
    Tables: {
      platform_settings: Table<PlatformSettingsRow, "created_at" | "updated_at">;
      platform_memberships: Table<PlatformMembershipsRow, "id" | "status" | "created_at" | "updated_at">;
      districts: Table<DistrictsRow, "id" | "status" | "branding" | "created_at" | "updated_at">;
      district_memberships: Table<DistrictMembershipsRow, "id" | "status" | "created_at" | "updated_at">;
      schools: Table<SchoolsRow, "id" | "status" | "logo_url" | "branding" | "created_at" | "updated_at">;
      profiles: Table<ProfilesRow, "created_at" | "updated_at">;
      school_memberships: Table<SchoolMembershipsRow, "id" | "status" | "created_at" | "updated_at">;
      school_member_roles: Table<SchoolMemberRolesRow, "id" | "created_at">;
      audit_events: Table<AuditEventsRow, "id" | "created_at">;
      district_public_settings: Table<DistrictPublicSettingsRow, "created_at" | "updated_at">;
      school_public_settings: Table<
        SchoolPublicSettingsRow,
        "status" | "published_at" | "created_at" | "updated_at"
      >;
      setting_locks: Table<SettingLocksRow, "id" | "locked" | "updated_by" | "created_at" | "updated_at">;
      plans: Table<PlansRow, "id" | "active" | "created_at" | "updated_at">;
      school_subscriptions: Table<SchoolSubscriptionsRow, "id" | "created_at" | "updated_at">;
      entitlements: Table<EntitlementsRow, "id" | "created_at" | "updated_at">;
      billing_events: Table<BillingEventsRow, "id" | "processed_at" | "created_at">;
    };
    Views: Record<string, never>;
    Functions: {
      accept_pending_memberships: { Args: Record<string, never>; Returns: number };
      current_user_id: { Args: Record<string, never>; Returns: string };
      is_platform_owner: { Args: Record<string, never>; Returns: boolean };
      is_platform_support: { Args: Record<string, never>; Returns: boolean };
      is_platform_staff: { Args: Record<string, never>; Returns: boolean };
      is_district_member: { Args: { p_district_id: string }; Returns: boolean };
      has_district_role: { Args: { p_district_id: string; p_roles: string[] }; Returns: boolean };
      is_district_admin: { Args: { p_district_id: string }; Returns: boolean };
      is_district_school_member: { Args: { p_district_id: string }; Returns: boolean };
      is_school_member: { Args: { p_school_id: string }; Returns: boolean };
      has_school_role: { Args: { p_school_id: string; p_roles: string[] }; Returns: boolean };
      is_school_admin: { Args: { p_school_id: string }; Returns: boolean };
      owns_membership: { Args: { p_membership_id: string }; Returns: boolean };
      school_is_writable: { Args: { p_school_id: string }; Returns: boolean };
      can_view_profile: { Args: { p_user_id: string }; Returns: boolean };
      log_audit_event: {
        Args: {
          p_action: string;
          p_entity_type: string;
          p_entity_id?: string | null;
          p_district_id?: string | null;
          p_school_id?: string | null;
          p_before?: Json | null;
          p_after?: Json | null;
          p_reason?: string | null;
        };
        Returns: string;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
