import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type PlanId = "starter" | "standard" | "premium" | "promaxx";

export const startCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { plan: PlanId; includeWorker?: boolean; purchaseType?: "subscription" | "worker_addon" }) => {
    if (!["starter", "standard", "premium", "promaxx"].includes(input?.plan)) {
      throw new Error("Unknown plan.");
    }
    if (input?.includeWorker !== undefined && typeof input.includeWorker !== "boolean") throw new Error("Invalid Background Worker selection.");
    const purchaseType = input?.purchaseType ?? "subscription";
    if (purchaseType !== "subscription" && purchaseType !== "worker_addon") throw new Error("Invalid purchase type.");
    return { plan: input.plan, includeWorker: input.includeWorker === true, purchaseType };
  })
  .handler(async ({ data, context }) => {
    const { ensureBilling } = await import("@/server/billing.server");
    const { initialize, priceKobo, workerAddonPriceKobo } = await import("@/server/paystack.server");
    const email = (context.claims as { email?: string } | undefined)?.email;
    if (!email) throw new Error("Your account needs an email address to pay.");
    const billing = await ensureBilling(context.userId);
    if (data.purchaseType === "worker_addon") {
      const { entitlementsFor } = await import("@/server/billing.server");
      const entitlement = await entitlementsFor(billing, email);
      if (entitlement.plan === "free" || entitlement.plan === "company") throw new Error("An active paid subscription is required to purchase this add-on.");
      if (entitlement.backgroundWorker) throw new Error("Background Worker is already included in your account.");
      if (data.plan !== entitlement.plan) throw new Error("Your subscription changed. Refresh the page and try again.");
    }

    const request = getRequest();
    const url = new URL(request!.url);
    const sandboxHost = url.hostname === "localhost" ? request!.headers.get("x-forwarded-host") : null;
    const callbackUrl = new URL("/billing/return", sandboxHost ? `https://${sandboxHost}` : url.origin).toString();

    return initialize({
      userId: context.userId,
      email,
      plan: data.plan,
      amountKobo: data.purchaseType === "worker_addon"
        ? workerAddonPriceKobo(data.plan)
        : priceKobo(data.plan, billing.registered_at, data.includeWorker),
      backgroundWorker: data.purchaseType === "worker_addon" || data.includeWorker,
      purchaseType: data.purchaseType,
      callbackUrl,
    });
  });

export const verifyCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { reference: string }) => {
    if (typeof input?.reference !== "string" || !/^[\w-]{6,100}$/.test(input.reference)) {
      throw new Error("Invalid payment reference.");
    }
    return input;
  })
  .handler(async ({ data, context }) => {
    const { verifyAndActivate } = await import("@/server/paystack.server");
    return verifyAndActivate(data.reference, context.userId);
  });


/**
 * Recover a customer's successful checkout when the Paystack browser redirect
 * or webhook was missed. Only the authenticated account's recent payment rows
 * are considered; Paystack remains the authority for every pending payment.
 * We process newest-first and stop after the first verified success so stale
 * duplicate checkout attempts cannot overwrite the plan from a newer payment.
 */
export const reconcilePendingPayments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Record<string, never>) => input)
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const { data: rows, error } = await db
      .from("payments")
      .select("reference, plan, status, payment_type, activated_at, created_at")
      .eq("user_id", context.userId)
      .in("status", ["pending", "success"])
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(10);
    if (error) throw error;

    const activated: Array<{ reference: string; plan: string; purchaseType: "subscription" | "worker_addon" }> = [];
    for (const row of rows ?? []) {
      if (row.status === "success") {
        if (row.activated_at && new Date(row.activated_at).getTime() >= Date.now() - 24 * 60 * 60 * 1000) {
          activated.push({ reference: row.reference, plan: row.plan, purchaseType: row.payment_type === "worker_addon" ? "worker_addon" : "subscription" });
          break;
        }
        continue;
      }
      const result = await (await import("@/server/paystack.server"))
        .verifyAndActivate(row.reference, context.userId);
      if (result.ok) {
        activated.push({ reference: row.reference, plan: result.plan, purchaseType: result.purchaseType === "worker_addon" ? "worker_addon" : "subscription" });
        break;
      }
    }
    return { activated };
  });
