import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getServiceKey() {
  const direct = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (direct) return direct;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    return typeof keys.default === "string" ? keys.default : null;
  } catch {
    return null;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = getServiceKey();
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("[process-due-account-deletions] Required Supabase server configuration is missing.");
    return json({ error: "Account deletion service is temporarily unavailable." }, 503);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const { data: claims, error: claimError } = await admin.rpc("claim_due_account_deletions");
    if (claimError) throw claimError;

    const claimed = (claims ?? []) as Array<{ id: string; user_id: string; source: string }>;
    const readyUserIds: string[] = [];
    let storageFailures = 0;

    for (const claim of claimed) {
      try {
        const { data: imageRows, error: imageQueryError } = await admin
          .from("chat_messages")
          .select("image_path")
          .eq("sender_id", claim.user_id)
          .not("image_path", "is", null);
        if (imageQueryError) throw imageQueryError;

        const paths = [...new Set(
          (imageRows ?? [])
            .map((row: { image_path: string | null }) => row.image_path)
            .filter((path: string | null): path is string => Boolean(path)),
        )];

        for (let index = 0; index < paths.length; index += 100) {
          const { error: storageError } = await admin.storage
            .from("chat-images")
            .remove(paths.slice(index, index + 100));
          if (storageError) throw storageError;
        }

        readyUserIds.push(claim.user_id);
      } catch (error) {
        storageFailures += 1;
        console.error("[process-due-account-deletions] Storage cleanup failed; deletion claim will be retried.", error);
        const { error: releaseError } = await admin.rpc("release_account_deletion_claim", {
          p_user_id: claim.user_id,
        });
        if (releaseError) {
          console.error("[process-due-account-deletions] Could not release failed claim for retry.", releaseError);
        }
      }
    }

    let completed = 0;
    if (readyUserIds.length) {
      const { data, error } = await admin.rpc("complete_due_account_deletions", {
        p_user_ids: readyUserIds,
      });
      if (error) {
        for (const userId of readyUserIds) {
          await admin.rpc("release_account_deletion_claim", { p_user_id: userId });
        }
        throw error;
      }
      completed = Number(data ?? 0);
    }

    return json({
      ok: true,
      claimed: claimed.length,
      storage_ready: readyUserIds.length,
      storage_failures: storageFailures,
      completed,
    });
  } catch (error) {
    console.error("[process-due-account-deletions] Worker run failed.", error);
    return json({ error: "Due account deletions could not be processed. They remain recoverable for retry." }, 500);
  }
});
