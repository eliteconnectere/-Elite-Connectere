import { describe, expect, it } from "vitest";
import { upgradeOptions } from "@/features/premium/Premium";
import { backgroundWorkerAllowed } from "@/server/billing.server";

describe("Plan-specific upgrade options", () => {
  it("does not offer paid upgrades to Company owners or invited Company Admins", () => {
    expect(upgradeOptions("company")).toEqual([]);
    expect(upgradeOptions("company", ["premium", "promaxx"])).toEqual([]);
  });

  it("can offer Starter again when a sending allowance is exhausted", () => {
    expect(upgradeOptions("starter", ["starter", "standard", "premium"], true))
      .toEqual(["starter", "standard", "premium"]);
  });

  it("filters a feature prompt to only the plans that unlock it", () => {
    expect(upgradeOptions("free", ["promaxx"])).toEqual(["promaxx"]);
  });
});

describe("Background Worker entitlements", () => {
  it("includes free-trial users during the first five days without requiring a paid add-on", () => {
    expect(backgroundWorkerAllowed({ plan: "free", company: false, earlyAccessActive: true })).toBe(true);
  });

  it("locks trial-included Background Worker after day five", () => {
    expect(backgroundWorkerAllowed({ plan: "free", company: false, earlyAccessActive: false })).toBe(false);
  });

  it("preserves Company access and existing paid add-on access", () => {
    expect(backgroundWorkerAllowed({ plan: "company", company: true })).toBe(true);
    expect(backgroundWorkerAllowed({ plan: "starter", company: false, workerAddon: true })).toBe(true);
  });
});
