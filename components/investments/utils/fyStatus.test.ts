import { describe, expect, it } from "vitest";
import { resolveFinancialYearStatus } from "./fyStatus";

describe("resolveFinancialYearStatus", () => {
  it("returns OPEN for Open status", () => {
    expect(resolveFinancialYearStatus({ status: "Open" })).toBe("OPEN");
  });

  it("returns CLOSE for Close status", () => {
    expect(resolveFinancialYearStatus({ status: "Close" })).toBe("CLOSE");
  });

  it("normalizes case-insensitive values", () => {
    expect(resolveFinancialYearStatus({ status: "OPEN" })).toBe("OPEN");
    expect(resolveFinancialYearStatus({ status: "closed" })).toBe("CLOSE");
  });

  it("defaults to OPEN for missing or empty status", () => {
    expect(resolveFinancialYearStatus({})).toBe("OPEN");
    expect(resolveFinancialYearStatus({ status: "" })).toBe("OPEN");
  });
});

