import { describe, expect, it } from "vitest";
import { computeRecentLinearWeightedAverage, deriveBalanceForFd } from "./bankBalanceForecast";

describe("bankBalanceForecast utils", () => {
  it("computes recent-linear weighted average over the most recent 6 months", () => {
    const result = computeRecentLinearWeightedAverage([100, 120, 140, 160, 180, 200], 6);
    expect(result).toBeCloseTo(166.67, 2);
  });

  it("handles partial history by applying linear weights to available months", () => {
    const result = computeRecentLinearWeightedAverage([90, 110], 6);
    expect(result).toBeCloseTo(103.33, 2);
  });

  it("returns zero when history is empty", () => {
    expect(computeRecentLinearWeightedAverage([], 6)).toBe(0);
  });

  it("derives balance for fd as balance minus float", () => {
    expect(deriveBalanceForFd(1000, 250)).toBe(750);
    expect(deriveBalanceForFd(1000, 0)).toBe(1000);
    expect(deriveBalanceForFd(1000, 1500)).toBe(-500);
  });
});

