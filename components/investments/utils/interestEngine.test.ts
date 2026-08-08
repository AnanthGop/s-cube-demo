import { describe, expect, it } from "vitest";
import { applyTdsToSchedule, sumInterestInWindow } from "./interestEngine";
import type { InterestScheduleRow } from "../types";

const baseScheduleRow = (patch: Partial<InterestScheduleRow>): InterestScheduleRow => ({
  id: 1,
  fdId: 10,
  calculationDate: "2025-04-30",
  beginningBalance: 1000000,
  dailyInterest: 7500,
  endingBalance: 1000000,
  interestEarned: 7500,
  interestPaid: null,
  tdsAmount: null,
  netInterest: null,
  paymentReceived: false,
  interestType: "SIMPLE",
  rowKind: "PERIODIC",
  dayNumber: 1,
  isPaymentDate: true,
  ...patch,
});

describe("sumInterestInWindow", () => {
  it("ignores OPENING carry-forward rows in current-year interest totals", () => {
    const totals = sumInterestInWindow(
      [
        {
          id: 1,
          fdId: 10,
          calculationDate: "2026-04-01",
          beginningBalance: 100000,
          dailyInterest: 0,
          endingBalance: 100000,
          interestEarned: 7890,
          interestPaid: 0,
          tdsAmount: 789,
          netInterest: 7101,
          paymentReceived: false,
          interestType: "SIMPLE",
          rowKind: "OPENING",
          dayNumber: 0,
          isPaymentDate: false,
        },
        {
          id: 2,
          fdId: 10,
          calculationDate: "2026-06-30",
          beginningBalance: 100000,
          dailyInterest: 0,
          endingBalance: 100000,
          interestEarned: 2500,
          interestPaid: 2500,
          tdsAmount: 250,
          netInterest: 2250,
          paymentReceived: false,
          interestType: "SIMPLE",
          rowKind: "PERIODIC",
          dayNumber: 1,
          isPaymentDate: true,
        },
      ],
      "2026-04-01",
      "2027-03-31",
    );

    expect(totals).toEqual({
      gross: 2500,
      tds: 250,
      net: 2250,
      paid: 2500,
    });
  });
});

describe("applyTdsToSchedule", () => {
  const tdsRules = [
    {
      fy: "2025-2026",
      rate: 10,
      threshold: 40000,
      status: "Active",
    },
  ];

  it("uses Financial Year Master dates and gross FY interest to decide TDS applicability", () => {
    const paymentDates = [
      "2025-04-30",
      "2025-05-31",
      "2025-06-30",
      "2025-07-31",
      "2025-08-31",
      "2025-09-30",
      "2025-10-31",
      "2025-11-30",
      "2025-12-31",
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
    ];
    const rows = paymentDates.map((calculationDate, index) =>
      baseScheduleRow({
        id: index + 1,
        calculationDate,
        dayNumber: index + 1,
        interestPaid: index === 0 ? 7500 : null,
      }),
    );

    const updated = applyTdsToSchedule(rows, tdsRules, [
      {
        name: "2025-2026",
        startDate: "01/04/2025",
        endDate: "31/03/2026",
      },
    ]);

    expect(updated[0]).toMatchObject({
      interestPaid: 7500,
      tdsAmount: 750,
      netInterest: 6750,
    });
    expect(updated[1]).toMatchObject({
      interestPaid: null,
      tdsAmount: null,
      netInterest: null,
    });
  });

  it("supports ISO Financial Year Master dates", () => {
    const updated = applyTdsToSchedule(
      [
        baseScheduleRow({ id: 1, calculationDate: "2025-04-30", interestEarned: 30000, interestPaid: 30000 }),
        baseScheduleRow({ id: 2, calculationDate: "2025-05-31", interestEarned: 15000, interestPaid: null }),
      ],
      tdsRules,
      [
        {
          fyLabel: "2025-2026",
          startDate: "2025-04-01",
          endDate: "2026-03-31",
        },
      ],
    );

    expect(updated[0]).toMatchObject({
      tdsAmount: 3000,
      netInterest: 27000,
    });
    expect(updated[1]).toMatchObject({
      tdsAmount: null,
      netInterest: null,
    });
  });

  it("leaves paid rows untaxed when FY gross interest does not cross the rule threshold", () => {
    const updated = applyTdsToSchedule(
      [
        baseScheduleRow({ id: 1, calculationDate: "2025-04-30", interestEarned: 7500, interestPaid: 7500 }),
        baseScheduleRow({ id: 2, calculationDate: "2025-05-31", interestEarned: 7500, interestPaid: null }),
      ],
      tdsRules,
      [
        {
          name: "2025-2026",
          startDate: "01/04/2025",
          endDate: "31/03/2026",
        },
      ],
    );

    expect(updated[0]).toMatchObject({
      tdsAmount: 0,
      netInterest: 7500,
    });
    expect(updated[1]).toMatchObject({
      tdsAmount: null,
      netInterest: null,
    });
  });
});
