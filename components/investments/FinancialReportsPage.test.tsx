import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FinancialReportsPage } from "./FinancialReportsPage";
import { formatCurrency } from "./utils/fdCalculations";

describe("FinancialReportsPage - FY status alignment", () => {
  it("shows CLOSE in header badge when selected FY status is Close", () => {
    render(
      <FinancialReportsPage
        fds={[]}
        schedules={[]}
        fyList={[{ id: 1, name: "2024-2025", status: "Close" }]}
      />,
    );

    expect(screen.getByText("CLOSE")).toBeInTheDocument();
  });

  it("shows OPEN in header badge when selected FY status is missing", () => {
    render(
      <FinancialReportsPage
        fds={[]}
        schedules={[]}
        fyList={[{ id: 1, name: "2024-2025" }]}
      />,
    );

    expect(screen.getByText("OPEN")).toBeInTheDocument();
  });

  it("shows FY summary row status from FY master status", () => {
    render(
      <FinancialReportsPage
        fds={[]}
        schedules={[]}
        fyList={[{ id: 1, name: "2024-2025", status: "Close" }]}
      />,
    );

    fireEvent.change(screen.getByDisplayValue("Investment Summary (by Investment)"), {
      target: { value: "FY_SUMMARY" },
    });

    expect(screen.getAllByText("CLOSE").length).toBeGreaterThan(0);
  });

  it("renders grouped summary table layout for FD summary report", () => {
    render(
      <FinancialReportsPage
        fds={[
          {
            id: 1,
            fdNumber: "FD-001",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "ABC Bank",
            bankBranch: "Main",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2024-04-01",
            endDate: "2025-03-31",
            principalAmount: 100000,
            rateOfInterest: 7.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
        ]}
        schedules={[]}
        fyList={[{ id: 1, name: "2024-2025", status: "Open" }]}
      />,
    );

    fireEvent.change(screen.getByDisplayValue("Investment Summary (by Investment)"), {
      target: { value: "FD_SUMMARY" },
    });

    expect(screen.getByText("Opening Balance")).toBeInTheDocument();
    expect(screen.getAllByText("Interest Received").length).toBeGreaterThan(0);
    expect(screen.getByText("Total Interest")).toBeInTheDocument();
    expect(screen.getByText("Closing Balance")).toBeInTheDocument();
    expect(screen.getByText("Add Accrual")).toBeInTheDocument();
    expect(screen.getByText("TOTAL")).toBeInTheDocument();
  });

  it("shows Fund Type next to FD Number in investment summary reports", () => {
    render(
      <FinancialReportsPage
        fds={[
          {
            id: 1,
            fdNumber: "FD-FC-001",
            investmentType: "BANKS",
            fundType: "FC",
            bankName: "ABC Bank",
            bankBranch: "Main",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2024-04-01",
            endDate: "2025-03-31",
            principalAmount: 100000,
            rateOfInterest: 7.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
        ]}
        schedules={[]}
        fyList={[{ id: 1, name: "2024-2025", status: "Open" }]}
      />,
    );

    expect(screen.getAllByText("Fund Type").length).toBeGreaterThanOrEqual(2);
    const row = screen.getByText("FD-FC-001").closest("tr");
    expect(row).not.toBeNull();
    const cells = within(row as HTMLTableRowElement).getAllByRole("cell");
    expect(cells[0]).toHaveTextContent("FD-FC-001");
    expect(cells[1]).toHaveTextContent("FC");
  });

  it("filters investment summary rows and totals by selected Fund Type", () => {
    render(
      <FinancialReportsPage
        fds={[
          {
            id: 1,
            fdNumber: "LC-FD-001",
            investmentType: "BANKS",
            fundType: "LC",
            bankName: "ABC Bank",
            bankBranch: "Main",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2024-04-01",
            endDate: "2025-03-31",
            principalAmount: 100000,
            rateOfInterest: 7.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
          {
            id: 2,
            fdNumber: "FC-FD-001",
            investmentType: "BANKS",
            fundType: "FC",
            bankName: "XYZ Bank",
            bankBranch: "Main",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2024-04-01",
            endDate: "2025-03-31",
            principalAmount: 50000,
            rateOfInterest: 6.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
        ]}
        schedules={[]}
        reportData={{
          fdSummaryRows: [
            {
              id: "1:1",
              financialYearId: "1",
              yearLabel: "2024-2025",
              fdId: 1,
              fdNumber: "LC-FD-001",
              bankName: "ABC Bank",
              institutionId: null,
              principal: 100000,
              openingPrincipal: 100000,
              openingAccruedInterest: 0,
              openingTds: 0,
              openingNetInterest: 0,
              rate: 7.5,
              fundType: "LC",
              startDate: "2024-04-01",
              endDate: "2025-03-31",
              status: "ACTIVE",
              gross: 0,
              paid: 1000,
              tds: 100,
              net: 900,
              accruedInterest: 0,
              tdsOnAccruedInterest: 0,
              netAccruedInterest: 0,
              locked: false,
            },
            {
              id: "1:2",
              financialYearId: "1",
              yearLabel: "2024-2025",
              fdId: 2,
              fdNumber: "FC-FD-001",
              bankName: "XYZ Bank",
              institutionId: null,
              principal: 50000,
              openingPrincipal: 50000,
              openingAccruedInterest: 0,
              openingTds: 0,
              openingNetInterest: 0,
              rate: 6.5,
              fundType: "FC",
              startDate: "2024-04-01",
              endDate: "2025-03-31",
              status: "ACTIVE",
              gross: 0,
              paid: 2000,
              tds: 200,
              net: 1800,
              accruedInterest: 0,
              tdsOnAccruedInterest: 0,
              netAccruedInterest: 0,
              locked: false,
            },
          ],
          fdInterestRows: [],
          fySummaryRows: [],
        }}
        fyList={[{ id: 1, name: "2024-2025", status: "Open" }]}
      />,
    );

    fireEvent.change(screen.getByLabelText("Fund Type"), {
      target: { value: "FC" },
    });

    expect(screen.queryByText("LC-FD-001")).not.toBeInTheDocument();
    expect(screen.getByText("FC-FD-001")).toBeInTheDocument();

    const totalRow = screen.getByText("TOTAL").closest("tr");
    expect(totalRow).not.toBeNull();
    const totalScope = within(totalRow as HTMLTableRowElement);
    expect(totalScope.getAllByText(formatCurrency(2000)).length).toBeGreaterThan(0);
    expect(totalScope.queryByText(formatCurrency(3000))).not.toBeInTheDocument();
  });

  it("uses the same control height for Fund Type and Financial Year selectors", () => {
    render(
      <FinancialReportsPage
        fds={[]}
        schedules={[]}
        fyList={[{ id: 1, name: "2024-2025", status: "Open" }]}
      />,
    );

    expect(screen.getByLabelText("Fund Type")).toHaveClass("h-[42px]");
    expect(screen.getByLabelText("Financial Year")).toHaveClass("h-[42px]");
  });

  it("shows opening snapshot values in FD summary without counting carry-forward as current-year income", () => {
    render(
      <FinancialReportsPage
        fds={[
          {
            id: 1,
            fdNumber: "FD-001",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "ABC Bank",
            bankBranch: "Main",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2024-08-01",
            endDate: "2027-03-31",
            principalAmount: 100000,
            rateOfInterest: 7.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
        ]}
        schedules={[
          {
            id: 1,
            fdId: 1,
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
        ]}
        reportData={{
          fdSummaryRows: [
            {
              id: "2:1",
              financialYearId: "2",
              yearLabel: "2026-2027",
              fdId: 1,
              fdNumber: "FD-001",
              bankName: "ABC Bank",
              institutionId: null,
              principal: 100000,
              openingPrincipal: 100000,
              openingAccruedInterest: 7890,
              openingTds: 789,
              openingNetInterest: 7101,
              rate: 7.5,
              fundType: "Corpus",
              startDate: "2024-08-01",
              endDate: "2027-03-31",
              status: "ACTIVE",
              gross: 0,
              paid: 0,
              tds: 0,
              net: 0,
              accruedInterest: 0,
              tdsOnAccruedInterest: 0,
              netAccruedInterest: 0,
              locked: false,
            },
          ],
          fdInterestRows: [],
          fySummaryRows: [],
        }}
        fyList={[{ id: 2, name: "2026-2027", status: "Open" }]}
      />,
    );

    const row = screen.getByText("FD-001").closest("tr");
    expect(row).not.toBeNull();
    const rowScope = within(row as HTMLTableRowElement);

    expect(rowScope.getAllByText(formatCurrency(7890)).length).toBeGreaterThan(0);
    expect(rowScope.getAllByText(formatCurrency(0)).length).toBeGreaterThan(0);
  });

  it("uses cumulative receipts till prior month-end as opening balance for the selected FY", () => {
    render(
      <FinancialReportsPage
        fds={[
          {
            id: 1,
            fdNumber: "FD-001",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "ABC Bank",
            bankBranch: "Main",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2025-04-01",
            endDate: "2027-03-31",
            principalAmount: 100000,
            rateOfInterest: 7.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
        ]}
        schedules={[
          {
            id: 1,
            fdId: 1,
            calculationDate: "2026-01-31",
            beginningBalance: 100000,
            dailyInterest: 0,
            endingBalance: 100000,
            interestEarned: 1000,
            interestPaid: 1000,
            tdsAmount: 100,
            netInterest: 900,
            paymentReceived: true,
            interestType: "SIMPLE",
            rowKind: "PERIODIC",
            dayNumber: 1,
            isPaymentDate: true,
          },
          {
            id: 2,
            fdId: 1,
            calculationDate: "2026-03-31",
            beginningBalance: 100000,
            dailyInterest: 0,
            endingBalance: 100000,
            interestEarned: 1500,
            interestPaid: 1500,
            tdsAmount: 150,
            netInterest: 1350,
            paymentReceived: true,
            interestType: "SIMPLE",
            rowKind: "PERIODIC",
            dayNumber: 2,
            isPaymentDate: true,
          },
          {
            id: 3,
            fdId: 1,
            calculationDate: "2026-04-30",
            beginningBalance: 100000,
            dailyInterest: 0,
            endingBalance: 100000,
            interestEarned: 2000,
            interestPaid: 2000,
            tdsAmount: 200,
            netInterest: 1800,
            paymentReceived: true,
            interestType: "SIMPLE",
            rowKind: "PERIODIC",
            dayNumber: 3,
            isPaymentDate: true,
          },
        ]}
        fyList={[{ id: 2, name: "2026-2027", status: "Open" }]}
      />,
    );

    const row = screen.getByText("FD-001").closest("tr");
    expect(row).not.toBeNull();
    const rowScope = within(row as HTMLTableRowElement);
    expect(rowScope.getAllByText(formatCurrency(2500)).length).toBeGreaterThanOrEqual(2);
    expect(rowScope.queryByText(formatCurrency(100000))).not.toBeInTheDocument();
  });

  it("shows saved manual accrual values in the FD summary report", () => {
    render(
      <FinancialReportsPage
        fds={[
          {
            id: 1,
            fdNumber: "FD-001",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "ABC Bank",
            bankBranch: "Main",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2024-04-01",
            endDate: "2027-03-31",
            principalAmount: 100000,
            rateOfInterest: 7.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
        ]}
        schedules={[]}
        reportData={{
          fdSummaryRows: [
            {
              id: "1:1",
              financialYearId: "1",
              yearLabel: "2024-2025",
              fdId: 1,
              fdNumber: "FD-001",
              bankName: "ABC Bank",
              institutionId: null,
              principal: 100000,
              openingPrincipal: 100000,
              openingAccruedInterest: 0,
              openingTds: 0,
              openingNetInterest: 0,
              rate: 7.5,
              fundType: "Corpus",
              startDate: "2024-04-01",
              endDate: "2027-03-31",
              status: "ACTIVE",
              gross: 0,
              paid: 0,
              tds: 0,
              net: 0,
              accruedInterest: 1234,
              tdsOnAccruedInterest: 123.4,
              netAccruedInterest: 1110.6,
              locked: false,
            },
          ],
          fdInterestRows: [],
          fySummaryRows: [],
        }}
        fyList={[{ id: 1, name: "2024-2025", status: "Open" }]}
      />,
    );

    const row = screen.getByText("FD-001").closest("tr");
    expect(row).not.toBeNull();
    const rowScope = within(row as HTMLTableRowElement);
    expect(rowScope.getAllByText(formatCurrency(1234)).length).toBeGreaterThan(0);
    expect(rowScope.getAllByText(formatCurrency(123.4)).length).toBeGreaterThan(0);
    expect(rowScope.getAllByText(formatCurrency(1110.6)).length).toBeGreaterThan(0);
  });

  it("shows only FDs whose tenure overlaps the selected FY in FD summary", () => {
    render(
      <FinancialReportsPage
        fds={[
          {
            id: 1,
            fdNumber: "HDFC-FD-001",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "HDFC",
            bankBranch: "Main",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2025-03-01",
            endDate: "2027-06-30",
            principalAmount: 100000,
            rateOfInterest: 7.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
          {
            id: 2,
            fdNumber: "SBI-FD-100",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "SBI",
            bankBranch: "Main",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2023-04-01",
            endDate: "2024-03-31",
            principalAmount: 50000,
            rateOfInterest: 6.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
        ]}
        schedules={[]}
        fyList={[
          { id: 1, name: "2023-2024", status: "Open" },
          { id: 2, name: "2025-2026", status: "Open" },
        ]}
      />,
    );

    expect(screen.queryByText("HDFC-FD-001")).not.toBeInTheDocument();
    expect(screen.getByText("SBI-FD-100")).toBeInTheDocument();
  });

  it("shows the Institution selector when report is FD Summary by Institution", () => {
    render(
      <FinancialReportsPage
        fds={[]}
        schedules={[]}
        fyList={[{ id: 1, name: "2024-2025", status: "Open" }]}
        institutions={[
          {
            id: 10,
            institutionType: "BANKS",
            institutionName: "HDFC Bank",
            branchName: "Main",
          },
          {
            id: 20,
            institutionType: "BANKS",
            institutionName: "SBI Bank",
            branchName: "Town",
          },
        ]}
      />,
    );

    expect(screen.getByRole("option", { name: "Investment Summary" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Investment Interest Ledger" })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Investment Summary (by Investment)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Investment Summary by Institution" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "FY Summary" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "FY Summary (by Year)" })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /FD/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Institution")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Report"), {
      target: { value: "FD_SUMMARY_BY_INSTITUTION" },
    });

    expect(screen.getByLabelText("Institution")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "All Institutions" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "HDFC Bank - Main" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "SBI Bank - Town" })).toBeInTheDocument();
  });

  it("filters FD summary rows and totals when report is FD Summary by Institution", () => {
    render(
      <FinancialReportsPage
        fds={[
          {
            id: 1,
            fdNumber: "HDFC-FD-001",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "HDFC",
            bankBranch: "Main",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2024-04-01",
            endDate: "2025-03-31",
            principalAmount: 100000,
            rateOfInterest: 7.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
            institutionId: 10,
          },
          {
            id: 2,
            fdNumber: "SBI-FD-100",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "SBI",
            bankBranch: "Town",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2024-04-01",
            endDate: "2025-03-31",
            principalAmount: 50000,
            rateOfInterest: 6.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
            institutionId: 20,
          },
        ]}
        schedules={[]}
        reportData={{
          fdSummaryRows: [
            {
              id: "1:1",
              financialYearId: "1",
              yearLabel: "2024-2025",
              fdId: 1,
              fdNumber: "HDFC-FD-001",
              bankName: "HDFC",
              institutionId: 10,
              principal: 100000,
              openingPrincipal: 0,
              openingAccruedInterest: 0,
              openingTds: 0,
              openingNetInterest: 0,
              rate: 7.5,
              fundType: "Corpus",
              startDate: "2024-04-01",
              endDate: "2025-03-31",
              status: "ACTIVE",
              gross: 0,
              paid: 0,
              tds: 0,
              net: 0,
              accruedInterest: 1000,
              tdsOnAccruedInterest: 100,
              netAccruedInterest: 900,
              locked: false,
            },
            {
              id: "1:2",
              financialYearId: "1",
              yearLabel: "2024-2025",
              fdId: 2,
              fdNumber: "SBI-FD-100",
              bankName: "SBI",
              institutionId: 20,
              principal: 50000,
              openingPrincipal: 0,
              openingAccruedInterest: 0,
              openingTds: 0,
              openingNetInterest: 0,
              rate: 6.5,
              fundType: "Corpus",
              startDate: "2024-04-01",
              endDate: "2025-03-31",
              status: "ACTIVE",
              gross: 0,
              paid: 0,
              tds: 0,
              net: 0,
              accruedInterest: 2000,
              tdsOnAccruedInterest: 200,
              netAccruedInterest: 1800,
              locked: false,
            },
          ],
          fdInterestRows: [],
          fySummaryRows: [],
        }}
        fyList={[{ id: 1, name: "2024-2025", status: "Open" }]}
        institutions={[
          { id: 10, institutionType: "BANKS", institutionName: "HDFC Bank", branchName: "Main" },
          { id: 20, institutionType: "BANKS", institutionName: "SBI Bank", branchName: "Town" },
        ]}
      />,
    );

    fireEvent.change(screen.getByLabelText("Report"), {
      target: { value: "FD_SUMMARY_BY_INSTITUTION" },
    });
    fireEvent.change(screen.getByLabelText("Institution"), {
      target: { value: "10" },
    });

    expect(screen.getByText("HDFC-FD-001")).toBeInTheDocument();
    expect(screen.queryByText("SBI-FD-100")).not.toBeInTheDocument();

    const totalRow = screen.getByText("TOTAL").closest("tr");
    expect(totalRow).not.toBeNull();
    const totalScope = within(totalRow as HTMLTableRowElement);
    expect(totalScope.getAllByText(formatCurrency(1000)).length).toBeGreaterThan(0);
    expect(totalScope.queryByText(formatCurrency(3000))).not.toBeInTheDocument();
  });

  it("opens Add Accrual modal, auto-calculates TDS, and saves accrual payload", async () => {
    const onSaveAccrual = vi.fn().mockResolvedValue(undefined);

    render(
      <FinancialReportsPage
        fds={[
          {
            id: 1,
            fdNumber: "FD-001",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "ABC Bank",
            bankBranch: "Main",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2024-04-01",
            endDate: "2027-03-31",
            principalAmount: 100000,
            rateOfInterest: 7.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
        ]}
        schedules={[]}
        fyList={[{ id: 1, name: "2024-2025", status: "Open" }]}
        onSaveAccrual={onSaveAccrual}
      />,
    );

    fireEvent.click(screen.getByText("Add Accrual"));
    expect(screen.getByText("Add Accrued Interest - FD-001")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Accrued Interest"), { target: { value: "5000" } });
    expect(screen.getByLabelText("TDS On Accrued Interest")).toHaveValue(500);

    fireEvent.click(screen.getByText("Save"));

    expect(onSaveAccrual).toHaveBeenCalledWith({
      fdId: 1,
      financialYearId: "1",
      accruedInterest: 5000,
      tdsOnAccruedInterest: 500,
      netAccruedInterest: 4500,
    });
  });

  it("disables Add Accrual for a closed financial year", () => {
    render(
      <FinancialReportsPage
        fds={[
          {
            id: 1,
            fdNumber: "FD-001",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "ABC Bank",
            bankBranch: "Main",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2024-04-01",
            endDate: "2027-03-31",
            principalAmount: 100000,
            rateOfInterest: 7.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
        ]}
        schedules={[]}
        fyList={[{ id: 1, name: "2024-2025", status: "Close" }]}
      />,
    );

    expect(screen.getByText("Add Accrual")).toBeDisabled();
  });

  it("disables accrual and zeroes closing balances when an FD closes inside a DD/MM/YYYY financial year", () => {
    render(
      <FinancialReportsPage
        fds={[
          {
            id: 1,
            fdNumber: "HDFC-001",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "HDFC",
            bankBranch: "Main",
            bankTAN: "",
            status: "CLOSED",
            closureDate: "2026-02-15",
            startDate: "2025-04-01",
            endDate: "2026-03-31",
            principalAmount: 1000000,
            rateOfInterest: 7.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
          {
            id: 2,
            fdNumber: "HDFC-002",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "HDFC",
            bankBranch: "Main",
            bankTAN: "",
            status: "ACTIVE",
            startDate: "2025-04-01",
            endDate: "2027-03-31",
            principalAmount: 500000,
            rateOfInterest: 7.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
        ]}
        schedules={[]}
        reportData={{
          fdSummaryRows: [
            {
              id: "1:1",
              financialYearId: "1",
              yearLabel: "2025-2026",
              fdId: 1,
              fdNumber: "HDFC-001",
              bankName: "HDFC",
              institutionId: null,
              principal: 1000000,
              openingPrincipal: 1000000,
              openingAccruedInterest: 0,
              openingTds: 0,
              openingNetInterest: 0,
              rate: 7.5,
              fundType: "Corpus",
              startDate: "2025-04-01",
              endDate: "2026-03-31",
              status: "CLOSED",
              closureDate: "2026-02-15",
              gross: 0,
              paid: 0,
              tds: 0,
              net: 0,
              accruedInterest: 10000,
              tdsOnAccruedInterest: 1000,
              netAccruedInterest: 9000,
              locked: false,
            },
            {
              id: "1:2",
              financialYearId: "1",
              yearLabel: "2025-2026",
              fdId: 2,
              fdNumber: "HDFC-002",
              bankName: "HDFC",
              institutionId: null,
              principal: 500000,
              openingPrincipal: 500000,
              openingAccruedInterest: 0,
              openingTds: 0,
              openingNetInterest: 0,
              rate: 7.5,
              fundType: "Corpus",
              startDate: "2025-04-01",
              endDate: "2027-03-31",
              status: "ACTIVE",
              gross: 0,
              paid: 0,
              tds: 0,
              net: 0,
              accruedInterest: 5000,
              tdsOnAccruedInterest: 500,
              netAccruedInterest: 4500,
              locked: false,
            },
          ],
          fdInterestRows: [],
          fySummaryRows: [],
        }}
        fyList={[{ id: 1, name: "2025-2026", startDate: "01/04/2025", endDate: "31/03/2026", status: "Open" }]}
      />,
    );

    const closedRow = screen.getByText("HDFC-001").closest("tr");
    const activeRow = screen.getByText("HDFC-002").closest("tr");
    expect(closedRow).not.toBeNull();
    expect(activeRow).not.toBeNull();

    expect(within(closedRow as HTMLTableRowElement).getByRole("button", { name: "Add Accrual" })).toBeDisabled();
    expect(within(activeRow as HTMLTableRowElement).getByRole("button", { name: "Add Accrual" })).not.toBeDisabled();

    const closedCells = within(closedRow as HTMLTableRowElement).getAllByRole("cell");
    expect(closedCells[13]).toHaveTextContent(formatCurrency(0));
    expect(closedCells[14]).toHaveTextContent(formatCurrency(0));

    const activeCells = within(activeRow as HTMLTableRowElement).getAllByRole("cell");
    expect(activeCells[13]).toHaveTextContent(formatCurrency(500000));
    expect(activeCells[14]).toHaveTextContent(formatCurrency(4500));

    const totalCells = within(screen.getByText("TOTAL").closest("tr") as HTMLTableRowElement).getAllByRole("cell");
    expect(totalCells[13]).toHaveTextContent(formatCurrency(500000));
    expect(totalCells[14]).toHaveTextContent(formatCurrency(4500));
  });

  it("zeroes closing balances for an FD closed before the selected FY if such a row is supplied", () => {
    render(
      <FinancialReportsPage
        fds={[
          {
            id: 1,
            fdNumber: "OLD-FD",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "HDFC",
            bankBranch: "Main",
            bankTAN: "",
            status: "CLOSED",
            closureDate: "2025-03-31",
            startDate: "2024-04-01",
            endDate: "2025-03-31",
            principalAmount: 100000,
            rateOfInterest: 7.5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
          },
        ]}
        schedules={[]}
        reportData={{
          fdSummaryRows: [
            {
              id: "2:1",
              financialYearId: "2",
              yearLabel: "2025-2026",
              fdId: 1,
              fdNumber: "OLD-FD",
              bankName: "HDFC",
              institutionId: null,
              principal: 100000,
              openingPrincipal: 100000,
              openingAccruedInterest: 0,
              openingTds: 0,
              openingNetInterest: 0,
              rate: 7.5,
              fundType: "Corpus",
              startDate: "2024-04-01",
              endDate: "2025-03-31",
              status: "CLOSED",
              closureDate: "2025-03-31",
              gross: 0,
              paid: 0,
              tds: 0,
              net: 0,
              accruedInterest: 1000,
              tdsOnAccruedInterest: 100,
              netAccruedInterest: 900,
              locked: false,
            },
          ],
          fdInterestRows: [],
          fySummaryRows: [],
        }}
        fyList={[{ id: 2, name: "2025-2026", startDate: "01/04/2025", endDate: "31/03/2026", status: "Open" }]}
      />,
    );

    const row = screen.getByText("OLD-FD").closest("tr");
    expect(row).not.toBeNull();
    const cells = within(row as HTMLTableRowElement).getAllByRole("cell");
    expect(cells[13]).toHaveTextContent(formatCurrency(0));
    expect(cells[14]).toHaveTextContent(formatCurrency(0));
    expect(within(row as HTMLTableRowElement).getByRole("button", { name: "Add Accrual" })).toBeDisabled();
  });
});
