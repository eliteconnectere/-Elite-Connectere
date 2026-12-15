// Server-only Background Worker access helpers shared by server functions.
import type { Entitlements } from "@/server/billing.server";

export type WorkerAccess = { ent: Entitlements; allowed: boolean; enabled: boolean };

/** Throws unless the owner has an eligible paid-plan or Company entitlement. Never trusts a client flag. */
export function assertBackgroundWorkerAllowed(ent: Pick<Entitlements, "backgroundWorker">) {
  if (ent.backgroundWorker !== true) {
    throw new Error("Background Worker is an optional add-on. Select it during subscription checkout to send while the app is closed.");
  }
}

export async function loadWorkerAccess(userId: string, email: string | undefined): Promise<WorkerAccess> {
  const [{ supabaseAdmin }, billing] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/server/billing.server"),
  ]);
  const ent = await billing.entitlementsFor(await billing.ensureBilling(userId), email);
  const db = supabaseAdmin as any;
  const { data, error } = await db
    .from("workspace_worker_settings").select("enabled").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  const allowed = ent.backgroundWorker === true;
  if (!allowed && data?.enabled === true) {
    // Expired trial access must not leave a previously enabled worker running.
    const now = new Date().toISOString();
    const { error: disableError } = await db.from("workspace_worker_settings").upsert({
      user_id: userId,
      enabled: false,
      live_status: "disabled",
      live_message: "The first 5 days of your free trial have ended. Subscribe or add Background Worker access to resume cloud campaigns.",
      updated_at: now,
      last_seen_at: now,
    }, { onConflict: "user_id" });
    if (disableError) throw disableError;
    const { error: pauseError } = await db.from("workspace_campaigns")
      .update({
        status: "paused",
        paused_at: now,
        last_error: "Background Worker trial access has ended. Subscribe or add the worker entitlement to resume.",
        updated_at: now,
      })
      .eq("user_id", userId).eq("status", "running").not("started_at", "is", null);
    if (pauseError) throw pauseError;
  }
  return { ent, allowed, enabled: allowed && data?.enabled === true };
}
