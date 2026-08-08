import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InterestSchedulePage } from "./InterestSchedulePage";
import type { FixedDeposit, InterestScheduleRow } from "./types";

const fd: FixedDeposit = {
  id: 10,
  fdNumber: "HDFC-001",
  investmentType: "BANKS",
  fundType: "LC",
  bankName: "HDFC Bank",
  bankBranch: "Main",
  startDate: "2025-04-01",
  endDate: "2026-03-31",
  principalAmount: 1000000,
  rateOfInterest: 9,
  interestType: "SIMPLE",
  frequency: "MONTHLY",
  status: "ACTIVE",
};

const scheduleRow = (calculationDate: string, index: number): InterestScheduleRow => ({
  id: index + 1,
  fdId: 10,
  calculationDate,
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
  dayNumber: index + 1,
  isPaymentDate: true,
});

describe("InterestSchedulePage", () => {
  const renderSchedule = () => {
    const schedules = [
      "2025-04-30",
      "2025-05-31",
      "2025-06-30",
      "2025-07-31",
      "2025-08-31",
      "2025-09-30",
    ].map(scheduleRow);

    return render(
      <InterestSchedulePage
        fd={fd}
        schedules={schedules}
        onUpdateSchedules={vi.fn()}
        onOpenClosure={vi.fn()}
        onBack={vi.fn()}
        tdsRules={[{ fy: "2025-2026", rate: 10, threshold: 40000, status: "Active" }]}
        fyList={[{ name: "2025-2026", startDate: "01/04/2025", endDate: "31/03/2026" }]}
      />,
    );
  };

  it("previews TDS and net interest when exiting the Interest Paid input", () => {
    renderSchedule();

    const paidInput = screen.getAllByPlaceholderText("0.00")[0];
    fireEvent.change(paidInput, { target: { value: "7500" } });
    fireEvent.blur(paidInput);

    expect(screen.getByDisplayValue("750")).toBeInTheDocument();
    expect(screen.getByText("₹6,750.00")).toBeInTheDocument();
  });

  it("skips calculated TDS in the tab flow so received and save follow interest paid", () => {
    renderSchedule();

    const paidRow1 = screen.getByLabelText("Interest Paid row 1");
    const receivedRow1 = screen.getByLabelText("Received row 1");
    const saveRow1 = screen.getByRole("button", { name: "Save row 1" });
    const paidRow2 = screen.getByLabelText("Interest Paid row 2");

    expect(screen.getByLabelText("TDS row 1")).toHaveAttribute("tabIndex", "-1");

    fireEvent.change(paidRow1, { target: { value: "7500" } });
    fireEvent.keyDown(paidRow1, { key: "Tab", code: "Tab" });
    expect(document.activeElement).toBe(receivedRow1);

    fireEvent.keyDown(receivedRow1, { key: "Tab", code: "Tab" });
    expect(document.activeElement).toBe(saveRow1);

    fireEvent.keyDown(saveRow1, { key: "Tab", code: "Tab" });
    expect(document.activeElement).toBe(paidRow2);
  });

  it("shows strong focus treatment on received and save controls", () => {
    renderSchedule();

    expect(screen.getByLabelText("Received row 1")).toHaveClass("focus-visible:shadow-lg");
    expect(screen.getByRole("button", { name: "Save row 1" })).toHaveClass("focus-visible:shadow-xl");
  });
});
