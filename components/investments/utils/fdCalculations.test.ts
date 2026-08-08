import { describe, expect, it } from "vitest";
import {
  calculateAutoMaturityAmount,
  calculateInclusiveDays,
  calculateTotalInterest,
  formatDateDDMMYYYY,
  formatIndianAmount,
  parseIndianAmount,
  toIsoDate,
} from "./fdCalculations";

describe("investment date formatting", () => {
  it("formats plain stored dates as DD-MMM-YYYY", () => {
    expect(formatDateDDMMYYYY("2025-03-01")).toBe("01-Mar-2025");
  });

  it("formats API timestamp dates without leaking time fragments", () => {
    expect(formatDateDDMMYYYY("2025-02-28T18:30:00.000Z")).toBe("01-Mar-2025");
    expect(formatDateDDMMYYYY("2027-06-29T18:30:00.000Z")).toBe("30-Jun-2027");
  });

  it("normalizes API timestamp dates for date picker inputs", () => {
    expect(toIsoDate("2025-02-28T18:30:00.000Z")).toBe("2025-03-01");
  });
});

describe("FD maturity calculations", () => {
  it("calculates inclusive days from start date to end date", () => {
    expect(calculateInclusiveDays("2025-04-01", "2026-03-31")).toBe(365);
    expect(calculateInclusiveDays("2025-04-01", "2025-04-01")).toBe(1);
    expect(calculateInclusiveDays("2025-04-02", "2025-04-01")).toBe(0);
  });

  it("calculates simple maturity amount using inclusive days", () => {
    expect(
      calculateAutoMaturityAmount({
        principalAmount: 100000,
        rateOfInterest: 7,
        startDate: "2025-04-01",
        endDate: "2026-03-31",
        interestType: "SIMPLE",
        frequency: "QUARTERLY",
      }),
    ).toBe(107000);
  });

  it("calculates cumulative maturity amount using selected frequency", () => {
    expect(
      calculateAutoMaturityAmount({
        principalAmount: 100000,
        rateOfInterest: 7,
        startDate: "2025-04-01",
        endDate: "2026-03-31",
        interestType: "CUMULATIVE",
        frequency: "QUARTERLY",
      }),
    ).toBe(107185.9);
  });

  it("derives total interest from maturity amount and principal", () => {
    expect(calculateTotalInterest(107185.91, 100000)).toBe(7185.91);
  });
});

describe("Indian amount formatting", () => {
  it("formats amounts with Indian separators and two decimals", () => {
    expect(formatIndianAmount(1234567.8)).toBe("12,34,567.80");
    expect(formatIndianAmount(0)).toBe("0.00");
  });

  it("parses comma formatted Indian amounts as numbers", () => {
    expect(parseIndianAmount("12,34,567.80")).toBe(1234567.8);
    expect(parseIndianAmount("₹12,34,567.80")).toBe(1234567.8);
  });
});
