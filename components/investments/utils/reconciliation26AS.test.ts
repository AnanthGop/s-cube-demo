import { describe, expect, it } from "vitest";
import { build26ASReconciliation } from "../../../shared/investments/reconciliation26AS.js";

const baseFd = {
  id: 1,
  fdNumber: "FD-001",
  investmentType: "BANKS",
  fundType: "Local",
  bankName: "Federal Bank",
  bankBranch: "Main",
  bankTAN: "CHNT00969D",
  startDate: "2026-04-01",
  endDate: "2027-03-31",
  principalAmount: 100000,
  rateOfInterest: 7,
  interestType: "SIMPLE",
  frequency: "QUARTERLY",
  status: "ACTIVE",
};

describe("build26ASReconciliation", () => {
  it("excludes OPENING rows from FD Register totals", () => {
    const result = build26ASReconciliation({
      fds: [baseFd],
      institutions: [],
      schedules: [
        {
          id: 1,
          fdId: 1,
          calculationDate: "2026-04-01",
          interestEarned: 999,
          tdsAmount: 99,
          rowKind: "OPENING",
        },
        {
          id: 2,
          fdId: 1,
          calculationDate: "2026-06-30",
          interestEarned: 1000,
          interestPaid: 1000,
          tdsAmount: 100,
          rowKind: "PERIODIC",
        },
      ],
      as26Headers: [],
      startIso: "2026-04-01",
      endIso: "2027-03-31",
    });

    expect(result.rows[0]).toMatchObject({
      tan: "CHNT00969D",
      fdInterest: 1000,
      fdTds: 100,
      status: "MISSING_IN_26AS",
    });
  });

  it("uses only interest paid/credited and ignores calculated unpaid interest", () => {
    const result = build26ASReconciliation({
      fds: [baseFd],
      institutions: [],
      schedules: [
        {
          id: 1,
          fdId: 1,
          calculationDate: "2026-06-30",
          interestEarned: 1000,
          interestPaid: 0,
          tdsAmount: 0,
          rowKind: "PERIODIC",
        },
        {
          id: 2,
          fdId: 1,
          calculationDate: "2026-09-30",
          interestEarned: 1200,
          interestPaid: 1200,
          tdsAmount: 120,
          rowKind: "PERIODIC",
        },
      ],
      as26Headers: [
        {
          id: 1,
          importBatchId: 8,
          taxpayerPan: "ABCDE1234F",
          deductorName: "Federal Bank",
          deductorTan: "CHNT00969D",
          totalAmountPaidCredited: 1200,
          totalTaxDeducted: 120,
          totalTdsDeposited: 120,
        },
      ],
      startIso: "2026-04-01",
      endIso: "2027-03-31",
    });

    expect(result.rows[0]).toMatchObject({
      fdInterest: 1200,
      fdTds: 120,
      as26Interest: 1200,
      as26Tds: 120,
      status: "MATCHED",
    });
  });

  it("groups FD Register by bank TAN with institution TAN fallback", () => {
    const result = build26ASReconciliation({
      fds: [
        { ...baseFd, id: 1, bankTAN: "", institutionId: 10 },
        { ...baseFd, id: 2, fdNumber: "FD-002", bankTAN: "CHNT00969D" },
      ],
      institutions: [{ id: 10, institutionName: "Federal Bank", branchName: "Main", institutionType: "BANKS", tanNumber: "CHNT00969D" }],
      schedules: [
        { id: 1, fdId: 1, calculationDate: "2026-06-30", interestEarned: 700, interestPaid: 700, tdsAmount: 70, rowKind: "PERIODIC" },
        { id: 2, fdId: 2, calculationDate: "2026-06-30", interestEarned: 300, interestPaid: 300, tdsAmount: 30, rowKind: "PERIODIC" },
      ],
      as26Headers: [{ id: 1, importBatchId: 8, taxpayerPan: "ABCDE1234F", deductorName: "Federal Bank", deductorTan: "CHNT00969D", totalAmountPaidCredited: 1000, totalTaxDeducted: 100, totalTdsDeposited: 100 }],
      startIso: "2026-04-01",
      endIso: "2027-03-31",
    });

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      fdInterest: 1000,
      fdTds: 100,
      as26Interest: 1000,
      as26Tds: 100,
      status: "MATCHED",
    });
  });

  it("uses the latest completed 26AS batch per PAN", () => {
    const result = build26ASReconciliation({
      fds: [baseFd],
      institutions: [],
      schedules: [{ id: 1, fdId: 1, calculationDate: "2026-06-30", interestEarned: 1200, interestPaid: 1200, tdsAmount: 120, rowKind: "PERIODIC" }],
      as26Headers: [
        { id: 3, importBatchId: 3, importedAt: "2026-04-03T00:00:00Z", importStatus: "FAILED", taxpayerPan: "ABCDE1234F", deductorName: "Federal Bank", deductorTan: "CHNT00969D", totalAmountPaidCredited: 9999, totalTaxDeducted: 999, totalTdsDeposited: 999 },
        { id: 1, importBatchId: 1, importedAt: "2026-04-01T00:00:00Z", importStatus: "COMPLETED", taxpayerPan: "ABCDE1234F", deductorName: "Federal Bank", deductorTan: "CHNT00969D", totalAmountPaidCredited: 1000, totalTaxDeducted: 100, totalTdsDeposited: 100 },
        { id: 2, importBatchId: 2, importedAt: "2026-04-02T00:00:00Z", importStatus: "COMPLETED", taxpayerPan: "ABCDE1234F", deductorName: "Federal Bank", deductorTan: "CHNT00969D", totalAmountPaidCredited: 1200, totalTaxDeducted: 120, totalTdsDeposited: 120 },
      ],
      taxpayerPan: "ABCDE1234F",
      startIso: "2026-04-01",
      endIso: "2027-03-31",
    });

    expect(result.rows[0]).toMatchObject({
      latestImportBatchId: 2,
      status: "MATCHED",
    });
  });

  it("returns difference and missing statuses", () => {
    const result = build26ASReconciliation({
      fds: [
        baseFd,
        { ...baseFd, id: 2, fdNumber: "FD-002", bankName: "No Tan Bank", bankTAN: "" },
      ],
      institutions: [],
      schedules: [
        { id: 1, fdId: 1, calculationDate: "2026-06-30", interestEarned: 1000, interestPaid: 1000, tdsAmount: 100, rowKind: "PERIODIC" },
        { id: 2, fdId: 2, calculationDate: "2026-06-30", interestEarned: 500, interestPaid: 500, tdsAmount: 50, rowKind: "PERIODIC" },
      ],
      as26Headers: [
        { id: 1, importBatchId: 1, taxpayerPan: "ABCDE1234F", deductorName: "Federal Bank", deductorTan: "CHNT00969D", totalAmountPaidCredited: 900, totalTaxDeducted: 90, totalTdsDeposited: 90 },
        { id: 2, importBatchId: 1, taxpayerPan: "ABCDE1234F", deductorName: "Only 26AS Bank", deductorTan: "AAAAA1111A", totalAmountPaidCredited: 250, totalTaxDeducted: 25, totalTdsDeposited: 25 },
      ],
      startIso: "2026-04-01",
      endIso: "2027-03-31",
    });

    expect(result.rows.map((row) => row.status)).toEqual([
      "MISSING_IN_FD_REGISTER",
      "DIFFERENCE",
      "MISSING_TAN",
    ]);
  });
});
