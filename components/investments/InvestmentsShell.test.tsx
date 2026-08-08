import React, { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InvestmentsShell } from "./InvestmentsShell";
import { FixedDeposit } from "./types";

const pendingFd: FixedDeposit = {
  id: 1,
  fdNumber: "FD-001",
  investmentType: "BANKS",
  fundType: "LC",
  bankName: "Federal Bank",
  bankBranch: "Main",
  startDate: "2026-04-01",
  endDate: "2027-03-31",
  principalAmount: 100000,
  rateOfInterest: 7,
  interestType: "SIMPLE",
  frequency: "QUARTERLY",
  status: "ACTIVE",
  approvalStatus: "PENDING_APPROVAL",
  makerBy: "Maker One",
  makerAt: "2026-04-27T10:00:00.000Z",
};

const renderShell = () =>
  render(
    <InvestmentsShell
      activeSubTab="Approve FDs"
      fds={[pendingFd]}
      institutions={[]}
      schedules={[]}
      financialReports={{ fdSummaryRows: [], fdInterestRows: [], fySummaryRows: [] }}
      fyList={[]}
      fundTypes={[]}
      locations={[]}
      currentUser="Checker One"
      users={[{ name: "Checker One", role: "Investment Checker" }]}
      onUpdateFds={vi.fn()}
      onUpdateInstitutions={vi.fn()}
      onUpdateSchedules={vi.fn()}
    />,
  );

const StatefulInvestmentsShell: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState("FD Master");

  return (
    <InvestmentsShell
      activeSubTab={activeSubTab}
      fds={[pendingFd]}
      institutions={[]}
      schedules={[]}
      financialReports={{ fdSummaryRows: [], fdInterestRows: [], fySummaryRows: [] }}
      fyList={[]}
      fundTypes={[]}
      locations={[]}
      currentUser="Checker One"
      users={[{ name: "Checker One", role: "Investment Checker" }]}
      onUpdateFds={vi.fn()}
      onUpdateInstitutions={vi.fn()}
      onUpdateSchedules={vi.fn()}
      onNavigateSubTab={setActiveSubTab}
    />
  );
};

const ViewOnlyInvestmentsShell: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState("FD Master");

  return (
    <InvestmentsShell
      activeSubTab={activeSubTab}
      fds={[pendingFd]}
      institutions={[]}
      schedules={[]}
      financialReports={{ fdSummaryRows: [], fdInterestRows: [], fySummaryRows: [] }}
      fyList={[]}
      fundTypes={[]}
      locations={[]}
      currentUser="Viewer One"
      currentUserRole="User"
      canApprove={false}
      canEdit={false}
      onUpdateFds={vi.fn()}
      onUpdateInstitutions={vi.fn()}
      onUpdateSchedules={vi.fn()}
      onNavigateSubTab={setActiveSubTab}
    />
  );
};


const Stateful26ASShell: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState("26AS");

  return (
    <InvestmentsShell
      activeSubTab={activeSubTab}
      fds={[]}
      institutions={[]}
      schedules={[]}
      financialReports={{ fdSummaryRows: [], fdInterestRows: [], fySummaryRows: [] }}
      fyList={[{ id: 7, name: "2025-2026", status: "Open" }]}
      fundTypes={[]}
      locations={[]}
      currentUser="Checker One"
      users={[{ name: "Checker One", role: "Investment Checker" }]}
      onUpdateFds={vi.fn()}
      onUpdateInstitutions={vi.fn()}
      onUpdateSchedules={vi.fn()}
      onNavigateSubTab={setActiveSubTab}
    />
  );
};

describe("InvestmentsShell", () => {
  it("routes FD Master to a landing page with investment workflow boxes", () => {
    render(
      <InvestmentsShell
        activeSubTab="FD Master"
        fds={[pendingFd]}
        institutions={[]}
        schedules={[]}
        financialReports={{ fdSummaryRows: [], fdInterestRows: [], fySummaryRows: [] }}
        fyList={[]}
        fundTypes={[]}
        locations={[]}
        currentUser="Checker One"
        users={[{ name: "Checker One", role: "Investment Checker" }]}
        onUpdateFds={vi.fn()}
        onUpdateInstitutions={vi.fn()}
        onUpdateSchedules={vi.fn()}
        onNavigateSubTab={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: /investment master/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add opening balances/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add new investment/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /approve investments/i })).toBeInTheDocument();
  });

  it("keeps approval hidden and mutation controls unavailable for view-only users", () => {
    render(<ViewOnlyInvestmentsShell />);

    expect(screen.queryByRole("button", { name: /approve investments/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /view opening balances/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /view active investments/i }));

    expect(screen.queryByRole("button", { name: /add investment/i })).not.toBeInTheDocument();
    expect(screen.queryByTitle("Edit")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Delete")).not.toBeInTheDocument();
    expect(screen.getByTitle("View details")).toBeInTheDocument();
  });

  it("allows edit users to access institution, opening balance, and new investment entry points", () => {
    const onNavigateSubTab = vi.fn();

    render(
      <InvestmentsShell
        activeSubTab="FD Master"
        fds={[pendingFd]}
        institutions={[]}
        schedules={[]}
        financialReports={{ fdSummaryRows: [], fdInterestRows: [], fySummaryRows: [] }}
        fyList={[]}
        fundTypes={[]}
        locations={[]}
        currentUser="Editor One"
        currentUserRole="User"
        canApprove={false}
        canEdit={true}
        onUpdateFds={vi.fn()}
        onUpdateInstitutions={vi.fn()}
        onUpdateSchedules={vi.fn()}
        onNavigateSubTab={onNavigateSubTab}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /add opening balances/i }));
    expect(onNavigateSubTab).toHaveBeenCalledWith("Opening Balances");

    fireEvent.click(screen.getByRole("button", { name: /add new investment/i }));
    expect(onNavigateSubTab).toHaveBeenCalledWith("Add New Investment");
  });

  it("opens FD Master landing workflows from their boxes", () => {
    render(<StatefulInvestmentsShell />);

    fireEvent.click(screen.getByRole("button", { name: /add opening balances/i }));
    expect(screen.getByRole("heading", { name: /opening balances/i })).toBeInTheDocument();

    cleanup();
    render(<StatefulInvestmentsShell />);
    fireEvent.click(screen.getByRole("button", { name: /approve investments/i }));
    expect(screen.getByRole("heading", { name: /approve investments/i })).toBeInTheDocument();

    cleanup();
    render(<StatefulInvestmentsShell />);
    fireEvent.click(screen.getByRole("button", { name: /add new investment/i }));
    expect(screen.getByRole("heading", { name: /^investments$/i })).toBeInTheDocument();
  });

  it("returns from Opening Balances to the FD Master landing page", () => {
    render(<StatefulInvestmentsShell />);

    fireEvent.click(screen.getByRole("button", { name: /add opening balances/i }));
    fireEvent.click(screen.getByRole("button", { name: /back to fd master/i }));

    expect(screen.getByRole("heading", { name: /investment master/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add opening balances/i })).toBeInTheDocument();
  });

  it("returns from New Fixed Deposit to the FD Master landing page", () => {
    render(<StatefulInvestmentsShell />);

    fireEvent.click(screen.getByRole("button", { name: /add new investment/i }));
    fireEvent.click(screen.getByRole("button", { name: /back to investment master/i }));

    expect(screen.getByRole("heading", { name: /investment master/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add new investment/i })).toBeInTheDocument();
  });

  it("returns from Approve FDs to the FD Master landing page", () => {
    render(<StatefulInvestmentsShell />);

    fireEvent.click(screen.getByRole("button", { name: /approve investments/i }));
    fireEvent.click(screen.getByRole("button", { name: /back to fd master/i }));

    expect(screen.getByRole("heading", { name: /investment master/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /approve investments/i })).toBeInTheDocument();
  });

  it("routes the Approve FDs subtab to the approval form", () => {
    renderShell();

    expect(screen.getByRole("heading", { name: /approve investments/i })).toBeInTheDocument();
    expect(screen.getByText("FD-001")).toBeInTheDocument();
  });

  it("routes the 26AS Import subtab to the import page", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [],
    } as Response);

    render(
      <InvestmentsShell
        activeSubTab="26AS Import"
        fds={[]}
        institutions={[]}
        schedules={[]}
        financialReports={{ fdSummaryRows: [], fdInterestRows: [], fySummaryRows: [] }}
        fyList={[{ id: 7, name: "2025-2026", status: "Open" }]}
        fundTypes={[]}
        locations={[]}
        currentUser="Checker One"
        users={[{ name: "Checker One", role: "Investment Checker" }]}
        onUpdateFds={vi.fn()}
        onUpdateInstitutions={vi.fn()}
        onUpdateSchedules={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: /26as import/i })).toBeInTheDocument();
    expect(screen.getByText("2025-2026")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /upload and import/i })).toBeInTheDocument();
  });

  it("returns from 26AS Import to the 26AS landing page", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [],
    } as Response);

    render(<Stateful26ASShell />);

    fireEvent.click(screen.getByRole("button", { name: /26as import/i }));
    fireEvent.click(screen.getByRole("button", { name: /back to 26as reco/i }));

    expect(screen.getByRole("heading", { name: /^26as$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /26as import/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /26as reconciliation/i })).toBeInTheDocument();
  });

  it("returns from 26AS Reconciliation to the 26AS landing page", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ panOptions: [], rows: [], totals: {} }),
    } as Response);

    render(<Stateful26ASShell />);

    fireEvent.click(screen.getByRole("button", { name: /26as reconciliation/i }));
    fireEvent.click(screen.getByRole("button", { name: /back to 26as reco/i }));

    expect(screen.getByRole("heading", { name: /^26as$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /26as import/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /26as reconciliation/i })).toBeInTheDocument();
  });

  it("routes the 26AS subtab to a landing page with import and reconciliation boxes", () => {
    const onNavigateSubTab = vi.fn();

    render(
      <InvestmentsShell
        activeSubTab="26AS"
        fds={[]}
        institutions={[]}
        schedules={[]}
        financialReports={{ fdSummaryRows: [], fdInterestRows: [], fySummaryRows: [] }}
        fyList={[]}
        fundTypes={[]}
        locations={[]}
        currentUser="Checker One"
        users={[{ name: "Checker One", role: "Investment Checker" }]}
        onUpdateFds={vi.fn()}
        onUpdateInstitutions={vi.fn()}
        onUpdateSchedules={vi.fn()}
        onNavigateSubTab={onNavigateSubTab}
      />,
    );

    expect(screen.getByRole("heading", { name: /^26as$/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /26as import/i }));
    expect(onNavigateSubTab).toHaveBeenCalledWith("26AS Import");

    fireEvent.click(screen.getByRole("button", { name: /26as reconciliation/i }));
    expect(onNavigateSubTab).toHaveBeenCalledWith("26AS Reconciliation");
  });

  it("routes the FD Ageing subtab to the ageing page", () => {
    render(
      <InvestmentsShell
        activeSubTab="FD Ageing"
        fds={[pendingFd]}
        institutions={[]}
        schedules={[]}
        financialReports={{ fdSummaryRows: [], fdInterestRows: [], fySummaryRows: [] }}
        fyList={[]}
        fundTypes={[]}
        locations={[]}
        currentUser="Checker One"
        users={[{ name: "Checker One", role: "Investment Checker" }]}
        onUpdateFds={vi.fn()}
        onUpdateInstitutions={vi.fn()}
        onUpdateSchedules={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: /fd ageing/i })).toBeInTheDocument();
    expect(screen.getAllByText(/cash \+ cash equivalent/i).length).toBeGreaterThan(0);
  });

  it("routes the Bank Balances subtab", () => {
    render(
      <InvestmentsShell
        activeSubTab="Bank Balances"
        fds={[]}
        institutions={[]}
        schedules={[]}
        financialReports={{ fdSummaryRows: [], fdInterestRows: [], fySummaryRows: [] }}
        fyList={[]}
        fundTypes={[]}
        locations={[]}
        currentUser="Checker One"
        users={[{ name: "Checker One", role: "Investment Checker" }]}
        onUpdateFds={vi.fn()}
        onUpdateInstitutions={vi.fn()}
        onUpdateSchedules={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: /bank balances/i })).toBeInTheDocument();
    expect(screen.getByText(/corpus funds \(lc\)/i)).toBeInTheDocument();
    expect(screen.getByText(/balance for fd/i)).toBeInTheDocument();
  });
});
