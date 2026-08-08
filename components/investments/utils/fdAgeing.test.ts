import { describe, expect, it } from "vitest";
import { FixedDeposit } from "../types";
import { classifyFdAgeingBucket } from "./fdAgeing";

const baseFd = (endDate: string): FixedDeposit => ({
  id: 1,
  fdNumber: "FD-01",
  investmentType: "BANKS",
  fundType: "LC",
  bankName: "Federal Bank",
  bankBranch: "Main",
  startDate: "2026-01-01",
  endDate,
  principalAmount: 100000,
  rateOfInterest: 7,
  interestType: "SIMPLE",
  frequency: "QUARTERLY",
  status: "ACTIVE",
});

describe("classifyFdAgeingBucket", () => {
  it("classifies maturity within 3 months as cash equivalent", () => {
    const bucket = classifyFdAgeingBucket(baseFd("2026-07-28"), "2026-04-28");
    expect(bucket).toBe("CASH_EQUIVALENT");
  });

  it("classifies >3 months and <=1 year as short term", () => {
    expect(classifyFdAgeingBucket(baseFd("2026-07-29"), "2026-04-28")).toBe("SHORT_TERM");
    expect(classifyFdAgeingBucket(baseFd("2027-04-28"), "2026-04-28")).toBe("SHORT_TERM");
  });

  it("classifies >1 year as long term", () => {
    const bucket = classifyFdAgeingBucket(baseFd("2027-04-29"), "2026-04-28");
    expect(bucket).toBe("LONG_TERM");
  });

  it("supports dd/mm/yyyy source dates used in some persisted rows", () => {
    const bucket = classifyFdAgeingBucket(baseFd("30/06/2027"), "2026-04-28");
    expect(bucket).toBe("LONG_TERM");
  });

  it("excludes already matured FDs", () => {
    const bucket = classifyFdAgeingBucket(baseFd("2026-04-27"), "2026-04-28");
    expect(bucket).toBeNull();
  });
});
