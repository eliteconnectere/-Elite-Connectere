// Server-only Paystack integration. Secret key never leaves the server.
import { PLANS, PLAN_DAYS, PROMO_DAYS, type PlanId } from "@/server/billing.server";
const WORKER_ADDON_FEES: Record<PlanId, number> = { starter: 500, standard: 1000, premium: 1500, promaxx: 2000 };

const API = "https://api.paystack.co";

function secret(): string {
  const key = process.env["PAYSTACK_SECRET_KEY"];
  if (!key) throw new Error("Payments are temporarily unavailable. Please try again later.");
  if (!/^sk_(live|test)_/.test(key.trim()))
    throw new Error("Paystack secret key is invalid — it must start with sk_live_ or sk_test_.");
  return key.trim();
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Price uses the same registered_at anchor as entitlementsFor() so the UI and Paystack cannot disagree about promo expiry. */
export function workerAddonPriceKobo(plan: PlanId): number {
  return WORKER_ADDON_FEES[plan] * 100;
}

export function priceKobo(plan: PlanId, registeredAt: string, includeWorker = false): number {
  const promoActive = new Date(registeredAt).getTime() + PROMO_DAYS * 86_400_000 > Date.now();
  const p = PLANS[plan];
  return ((promoActive ? p.promo : p.normal) + (includeWorker ? WORKER_ADDON_FEES[plan] : 0)) * 100;
}

export async function initialize(opts: {
  userId: string;
  email: string;
  plan: PlanId;
  amountKobo: number;
  backgroundWorker: boolean;
  purchaseType?: "subscription" | "worker_addon";
  callbackUrl: string;
}) {
  const reference = `ec_${opts.userId.slice(0, 8)}_${crypto.randomUUID().replace(/-/g, "")}`;
  const db = (await admin()) as any;
  const { error } = await db.from("payments").insert({
    reference,
    user_id: opts.userId,
    plan: opts.plan,
    amount_kobo: opts.amountKobo,
    background_worker: opts.backgroundWorker,
    payment_type: opts.purchaseType ?? "subscription",
  });
  if (error) throw error;

  const res = await fetch(`${API}/transaction/initialize`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: opts.email,
      amount: opts.amountKobo,
      currency: "NGN",
      reference,
      callback_url: opts.callbackUrl,
      metadata: { user_id: opts.userId, plan: opts.plan, background_worker: opts.backgroundWorker, purchase_type: opts.purchaseType ?? "subscription" },
    }),
  });
  const body = (await res.json().catch(() => null)) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string };
  } | null;
  if (!res.ok || !body?.status || !body.data?.authorization_url) {
    console.error(`Paystack initialize failed [${res.status}]`, body);
    throw new Error(`Paystack could not start checkout: ${body?.message ?? res.status}`);
  }
  return { authorizationUrl: body.data.authorization_url, reference };
}

/**
 * Verifies with Paystack and activates the plan exactly once per reference.
 * Safe to call repeatedly (callback page + webhook).
 */
export async function verifyAndActivate(reference: string, expectUserId?: string) {
  const db = (await admin()) as any;
  const { data: pay } = await db.from("payments").select("*").eq("reference", reference).maybeSingle();
  if (!pay) return { ok: false as const, reason: "unknown_reference" };
  if (expectUserId && pay.user_id !== expectUserId) return { ok: false as const, reason: "forbidden" };
  if (pay.status === "success") return { ok: true as const, plan: pay.plan, already: true, purchaseType: pay.payment_type ?? "subscription" };

  const res = await fetch(`${API}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret()}` },
  });
  const body = (await res.json().catch(() => null)) as {
    data?: { status?: string; amount?: number; currency?: string };
  } | null;
  const d = body?.data;
  if (!res.ok || d?.status !== "success") {
    return { ok: false as const, reason: d?.status ?? `verify_${res.status}` };
  }
  if (d.amount !== pay.amount_kobo || d.currency !== "NGN") {
    console.error("Paystack amount mismatch", reference, d.amount, pay.amount_kobo);
    return { ok: false as const, reason: "amount_mismatch" };
  }

  // Claim the reference atomically so duplicate webhooks cannot re-activate.
  const now = new Date();
  const { data: claimed } = await db
    .from("payments")
    .update({ status: "success", activated_at: now.toISOString() })
    .eq("reference", reference)
    .neq("status", "success")
    .select("reference");
  if (!claimed || claimed.length === 0) return { ok: true as const, plan: pay.plan, already: true };

  const purchaseType = pay.payment_type === "worker_addon" ? "worker_addon" : "subscription";
  if (purchaseType === "worker_addon") {
    const { data: billing, error: billingReadError } = await db.from("user_billing")
      .select("plan, subscribed_until").eq("user_id", pay.user_id).maybeSingle();
    if (billingReadError) throw billingReadError;
    if (!billing?.subscribed_until || new Date(billing.subscribed_until).getTime() <= now.getTime()) {
      throw new Error("The existing subscription is no longer active. Contact support to reconcile this add-on payment.");
    }
    const { error } = await db.from("user_billing")
      .update({ background_worker_enabled: true })
      .eq("user_id", pay.user_id);
    if (error) throw error;
    return { ok: true as const, plan: billing.plan, already: false, purchaseType };
  }

  const until = new Date(now.getTime() + PLAN_DAYS * 86_400_000).toISOString();
  const { error } = await db
    .from("user_billing")
    .update({ plan: pay.plan, plan_started_at: now.toISOString(), subscribed_until: until, background_worker_enabled: pay.background_worker === true })
    .eq("user_id", pay.user_id);
  if (error) throw error;
  if (pay.background_worker !== true) {
    const { error: workerOffError } = await db.from("workspace_worker_settings")
      .update({ enabled: false, live_status: "disabled", live_message: "Background Worker add-on is not active.", updated_at: now.toISOString() })
      .eq("user_id", pay.user_id);
    if (workerOffError) console.error("Could not disable Background Worker after checkout without the add-on.", workerOffError);
  }
  return { ok: true as const, plan: pay.plan, already: false, purchaseType: "subscription" as const };
}

export async function verifySignature(raw: string, signature: string | null): Promise<boolean> {
  if (!signature) return false;
  const { createHmac, timingSafeEqual } = await import("crypto");
  const expected = createHmac("sha512", secret()).update(raw).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
