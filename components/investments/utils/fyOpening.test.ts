import { describe, expect, it } from "vitest";
import {
  getOpeningScheduleStartDate,
  resolveNextFyOpening,
} from "../../../shared/investments/fyOpening.js";

describe("fyOpening helpers", () => {
  const financialYears = [
    { id: 1, name: "2025-2026", startDate: "01/04/2025", endDate: "31/03/2026", status: "Close" },
    { id: 2, name: "2026-2027", startDate: "01/04/2026", endDate: "31/03/2027", status: "Open" },
  ];

  it("maps an FY start date to that FY opening", () => {
    expect(resolveNextFyOpening(financialYears, "2026-04-01")).toEqual({
      openingBasis: "NEXT_FY_OPENING",
      resolvedFinancialYearId: 2,
      resolvedFinancialYearLabel: "2026-2027",
      snapshotFinancialYearId: 1,
      snapshotFinancialYearLabel: "2025-2026",
      snapshotDate: "2026-03-31",
      scheduleStartDate: "2026-04-01",
    });
  });

  it("starts future schedule generation from the opening FY start date", () => {
    expect(getOpeningScheduleStartDate("2026-04-01")).toBe("2026-04-01");
  });

  it("rejects dates that are not an FY start boundary", () => {
    expect(() => resolveNextFyOpening(financialYears, "2026-03-31")).toThrow(
      "openingBalanceDate must match a financial year start date",
    );
  });
});
