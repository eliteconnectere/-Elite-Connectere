import { describe, expect, it } from "vitest";
import { upgradeOptions } from "@/features/premium/Premium";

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
