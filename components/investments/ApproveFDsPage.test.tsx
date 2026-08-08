import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApproveFDsPage } from "./ApproveFDsPage";
import { FixedDeposit, InterestScheduleRow } from "./types";

const pendingFd: FixedDeposit = {
  id: 10,
  fdNumber: "FD-010",
  investmentType: "BANKS",
  fundType: "LC",
  bankName: "Federal Bank",
  bankBranch: "Main",
  bankTAN: "CHNT00969D",
  startDate: "2026-04-01",
  endDate: "2027-03-31",
  principalAmount: 100000,
  rateOfInterest: 8,
  interestType: "SIMPLE",
  frequency: "QUARTERLY",
  status: "ACTIVE",
  approvalStatus: "PENDING_APPROVAL",
  makerBy: "Maker One",
  makerAt: "2026-04-27T10:00:00.000Z",
};

describe("ApproveFDsPage", () => {
  const pendingSet = (count: number): FixedDeposit[] =>
    Array.from({ length: count }, (_, index) => ({
      ...pendingFd,
      id: index + 1,
      fdNumber: `FD-${String(index + 1).padStart(3, "0")}`,
      bankName: index % 2 === 0 ? "Federal Bank" : "HDFC Bank",
    }));

  it("shows a back button when FD Master navigation is provided", () => {
    const onBackToFDMaster = vi.fn();

    render(
      <ApproveFDsPage
        fds={[pendingFd]}
        schedules={[]}
        currentUser="Checker One"
        currentUserRole="Investment Checker"
        onUpdateFds={vi.fn()}
        onUpdateSchedules={vi.fn()}
        onBackToFDMaster={onBackToFDMaster}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /back to fd master/i }));

    expect(screen.getByRole("heading", { name: /approve investments/i })).toBeInTheDocument();
    expect(onBackToFDMaster).toHaveBeenCalledTimes(1);
  });

  it("lists pending approval FDs with maker details", () => {
    render(
      <ApproveFDsPage
        fds={[pendingFd, { ...pendingFd, id: 11, fdNumber: "FD-011", approvalStatus: "APPROVED" }]}
        schedules={[]}
        currentUser="Checker One"
        currentUserRole="Investment Checker"
        onUpdateFds={vi.fn()}
        onUpdateSchedules={vi.fn()}
      />,
    );

    expect(screen.getByText("FD-010")).toBeInTheDocument();
    expect(screen.getByText("Maker One")).toBeInTheDocument();
    expect(screen.queryByText("FD-011")).not.toBeInTheDocument();
  });

  it("shows central table controls and filters pending rows by search", () => {
    render(
      <ApproveFDsPage
        fds={[pendingFd, { ...pendingFd, id: 12, fdNumber: "FD-012", bankName: "HDFC Bank" }]}
        schedules={[]}
        currentUser="Checker One"
        currentUserRole="Investment Checker"
        onUpdateFds={vi.fn()}
        onUpdateSchedules={vi.fn()}
      />,
    );

    expect(screen.getByPlaceholderText(/search fd number, bank, maker, terms/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /download to excel/i })).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/search fd number, bank, maker, terms/i), {
      target: { value: "HDFC" },
    });

    expect(screen.getByText("FD-012")).toBeInTheDocument();
    expect(screen.queryByText("FD-010")).not.toBeInTheDocument();
  });

  it("paginates pending rows using footer controls", () => {
    render(
      <ApproveFDsPage
        fds={pendingSet(12)}
        schedules={[]}
        currentUser="Checker One"
        currentUserRole="Investment Checker"
        onUpdateFds={vi.fn()}
        onUpdateSchedules={vi.fn()}
      />,
    );

    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.queryByText("FD-011")).not.toBeInTheDocument();

    const pager = screen.getByText("Page 1 of 2").parentElement;
    const buttons = pager?.querySelectorAll("button");
    fireEvent.click(buttons?.[1] as HTMLButtonElement);

    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    expect(screen.getByText("FD-011")).toBeInTheDocument();
  });

  it("blocks maker self approval", () => {
    render(
      <ApproveFDsPage
        fds={[pendingFd]}
        schedules={[]}
        currentUser="Maker One"
        currentUserRole="Investment Checker"
        onUpdateFds={vi.fn()}
        onUpdateSchedules={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /approve fd-010/i })).toBeDisabled();
    expect(screen.getByText(/maker cannot approve own fd/i)).toBeInTheDocument();
  });

  it("allows a checker to approve and creates a fresh schedule", () => {
    const onUpdateFds = vi.fn();
    const onUpdateSchedules = vi.fn();
    const existingSchedules: InterestScheduleRow[] = [
      {
        id: 1,
        fdId: 10,
        calculationDate: "2026-06-30",
        beginningBalance: 1,
        dailyInterest: 1,
        endingBalance: 1,
        interestEarned: 1,
        interestPaid: null,
        tdsAmount: null,
        netInterest: null,
        paymentReceived: false,
        interestType: "SIMPLE",
        rowKind: "PERIODIC",
        dayNumber: 1,
        isPaymentDate: true,
      },
    ];

    render(
      <ApproveFDsPage
        fds={[pendingFd]}
        schedules={existingSchedules}
        currentUser="Checker One"
        currentUserRole="Checker"
        onUpdateFds={onUpdateFds}
        onUpdateSchedules={onUpdateSchedules}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /approve fd-010/i }));

    expect(onUpdateFds.mock.calls[0][0][0]).toMatchObject({
      id: 10,
      approvalStatus: "APPROVED",
      checkerBy: "Checker One",
    });
    const nextSchedules = onUpdateSchedules.mock.calls[0][0];
    expect(nextSchedules).not.toContainEqual(existingSchedules[0]);
    expect(nextSchedules.length).toBeGreaterThan(1);
    expect(nextSchedules.every((row: InterestScheduleRow) => row.fdId === 10)).toBe(true);
  });

  it("blocks approval when the active company role cannot approve", () => {
    const onUpdateFds = vi.fn();
    const onUpdateSchedules = vi.fn();

    render(
      <ApproveFDsPage
        fds={[pendingFd]}
        schedules={[]}
        currentUser="Current User"
        currentUserRole=""
        onUpdateFds={onUpdateFds}
        onUpdateSchedules={onUpdateSchedules}
      />,
    );

    expect(screen.getByText(/current user role cannot approve/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /approve fd-010/i }));

    expect(onUpdateFds).not.toHaveBeenCalled();
    expect(onUpdateSchedules).not.toHaveBeenCalled();
  });

  it("allows a checker to reject with remarks without creating a schedule", () => {
    const onUpdateFds = vi.fn();
    const onUpdateSchedules = vi.fn();
    render(
      <ApproveFDsPage
        fds={[pendingFd]}
        schedules={[]}
        currentUser="Checker One"
        currentUserRole="Investment Checker"
        onUpdateFds={onUpdateFds}
        onUpdateSchedules={onUpdateSchedules}
      />,
    );

    fireEvent.change(screen.getByLabelText(/remarks for fd-010/i), { target: { value: "Incorrect rate" } });
    fireEvent.click(screen.getByRole("button", { name: /reject fd-010/i }));

    expect(onUpdateFds.mock.calls[0][0][0]).toMatchObject({
      approvalStatus: "REJECTED",
      checkerBy: "Checker One",
      checkerRemarks: "Incorrect rate",
    });
    expect(onUpdateSchedules).not.toHaveBeenCalled();
  });
});
