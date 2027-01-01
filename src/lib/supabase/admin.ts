import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { publicEnv, serviceRoleKey } from "@/lib/env";

/**
 * Service-role client that bypasses RLS. Server-only.
 * Use it for webhooks, email workers, and privileged maintenance tasks, never for user requests.
 */
export function createAdminClient() {
  const env = publicEnv();

  return createSupabaseClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, serviceRoleKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
