import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FDMasterPage } from "./FDMasterPage";
import { FixedDeposit } from "./types";
import { apiUrl } from "../../shared/apiBase";

const xlsxMock = vi.hoisted(() => ({
  aoaToSheet: vi.fn((rows: any[]) => ({ rows })),
  bookAppendSheet: vi.fn(),
  bookNew: vi.fn(() => ({ Sheets: {}, SheetNames: [] })),
  jsonToSheet: vi.fn((rows: any[]) => ({ rows })),
  read: vi.fn(() => ({ Sheets: { Sheet1: {} }, SheetNames: ["Sheet1"] })),
  sheetToJson: vi.fn(() => []),
  writeFile: vi.fn(),
}));

vi.mock("xlsx", () => ({
  utils: {
    book_append_sheet: xlsxMock.bookAppendSheet,
    book_new: xlsxMock.bookNew,
    json_to_sheet: xlsxMock.jsonToSheet,
    sheet_to_json: xlsxMock.sheetToJson,
    aoa_to_sheet: xlsxMock.aoaToSheet,
  },
  read: xlsxMock.read,
  writeFile: xlsxMock.writeFile,
  SSF: {
    parse_date_code: vi.fn(),
  },
}));

const fyList = [
  { id: 1, name: "2025-2026", startDate: "2025-04-01", endDate: "2026-03-31", status: "Close" },
  { id: 2, name: "2026-2027", startDate: "2026-04-01", endDate: "2027-03-31", status: "Open" },
];

const fundTypes = [{ id: 1, name: "FCRA", code: "FC" }];

const fixedDeposits: FixedDeposit[] = [
  {
    id: 1,
    fdNumber: "",
    investmentType: "BANKS",
    fundType: "LC",
    bankName: "Federal Bank",
    bankBranch: "Chennai Main",
    bankTAN: "CHNT00969D",
    startDate: "2025-02-28T18:30:00.000Z",
    endDate: "2027-06-29T18:30:00.000Z",
    principalAmount: 500000,
    rateOfInterest: 5,
    interestType: "SIMPLE",
    frequency: "QUARTERLY",
    status: "IN_PROGRESS",
  },
  {
    id: 2,
    fdNumber: "FD-002",
    investmentType: "BANKS",
    fundType: "FCRA",
    bankName: "HDFC Bank",
    bankBranch: "Mumbai Main",
    bankTAN: "MUMH00001A",
    startDate: "2025-04-01",
    endDate: "2026-03-31",
    principalAmount: 750000,
    rateOfInterest: 6,
    interestType: "SIMPLE",
    frequency: "QUARTERLY",
    status: "ACTIVE",
  },
];

describe("FDMasterPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    xlsxMock.aoaToSheet.mockClear();
    xlsxMock.sheetToJson.mockReset();
    xlsxMock.sheetToJson.mockReturnValue([]);
  });

  it("shows a back button in create mode when FD Master navigation is provided", () => {
    const onBackToFDMaster = vi.fn();

    render(
      <FDMasterPage
        data={[]}
        institutions={[]}
        fundTypes={fundTypes}
        fyList={fyList}
        startInCreateMode
        onBackToFDMaster={onBackToFDMaster}
        onUpdate={vi.fn()}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /back to fd master/i }));

    expect(onBackToFDMaster).toHaveBeenCalledTimes(1);
  });

  it("shows fixed deposit start and end dates in DD-MMM-YYYY format", () => {
    render(
      <FDMasterPage
        data={fixedDeposits}
        institutions={[]}
        fundTypes={[]}
        fyList={[]}
        onUpdate={vi.fn()}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    expect(screen.getByText("01-Mar-2025")).toBeInTheDocument();
    expect(screen.getByText("30-Jun-2027")).toBeInTheDocument();
    expect(screen.queryByText(/T18:30:00\.000Z/)).not.toBeInTheDocument();
  });

  it("shows all fixed deposits by default and filters the same table from status cards", () => {
    render(
      <FDMasterPage
        data={fixedDeposits}
        institutions={[]}
        fundTypes={[]}
        fyList={[]}
        onUpdate={vi.fn()}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    expect(screen.getByText("Federal Bank")).toBeInTheDocument();
    expect(screen.getByText("HDFC Bank")).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/Showing\s*1\s*to\s*2\s*of\s*2\s*fixed deposits/i);

    expect(screen.queryByRole("button", { name: /in progress/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /active\s+1/i }));

    expect(screen.queryByText("Federal Bank")).not.toBeInTheDocument();
    expect(screen.getByText("HDFC Bank")).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/Showing\s*1\s*to\s*1\s*of\s*1\s*fixed deposits/i);
  });

  it("downloads the currently visible table contents to Excel", () => {
    xlsxMock.jsonToSheet.mockClear();
    xlsxMock.writeFile.mockClear();

    render(
      <FDMasterPage
        data={fixedDeposits}
        institutions={[]}
        fundTypes={[]}
        fyList={[]}
        onUpdate={vi.fn()}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /active\s+1/i }));
    fireEvent.click(screen.getByRole("button", { name: /download table/i }));

    expect(xlsxMock.writeFile).toHaveBeenCalledWith(expect.anything(), "investment-fixed-deposits.xlsx");
    const exportedRows = xlsxMock.jsonToSheet.mock.calls[0][0];
    expect(exportedRows).toHaveLength(1);
    expect(exportedRows[0]).toMatchObject({
      "FD Number": "FD-002",
      "Bank / Issuer": "HDFC Bank",
      Status: "Active",
    });
    expect(within(screen.getByRole("table")).queryByText("Federal Bank")).not.toBeInTheDocument();
  });

  it("uses the FD Number Pending card instead of an In Progress card", () => {
    render(
      <FDMasterPage
        data={fixedDeposits}
        institutions={[]}
        fundTypes={[]}
        fyList={[]}
        onUpdate={vi.fn()}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: /in progress/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /fd number pending\s+1/i }));

    expect(screen.getByText("Federal Bank")).toBeInTheDocument();
    expect(screen.queryByText("HDFC Bank")).not.toBeInTheDocument();
    expect(document.body).toHaveTextContent(/Showing\s*1\s*to\s*1\s*of\s*1\s*fixed deposits/i);
  });

  it("uses consistent table typography and a wider table surface", () => {
    render(
      <FDMasterPage
        data={fixedDeposits}
        institutions={[]}
        fundTypes={[]}
        fyList={[]}
        onUpdate={vi.fn()}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    const table = screen.getByRole("table");
    expect(table).toHaveClass("min-w-[1460px]");
    expect(table.closest("[data-testid='fd-table-shell']")).toHaveClass("px-3");

    expect(screen.getByText("Federal Bank").closest("td")).toHaveClass("text-[13px]", "font-medium");
    expect(screen.getByText("01-Mar-2025").closest("td")).toHaveClass("text-[13px]", "font-medium");
    expect(screen.getByText("₹5,00,000.00").closest("td")).toHaveClass("text-[13px]", "font-medium");
  });

  it("submits edited FDs for approval with maker details", () => {
    const onUpdate = vi.fn();
    render(
      <FDMasterPage
        data={fixedDeposits}
        institutions={[]}
        fundTypes={[]}
        fyList={[]}
        currentUser="Maker One"
        onUpdate={onUpdate}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    fireEvent.click(screen.getAllByTitle("Edit")[1]);
    fireEvent.change(screen.getByLabelText(/bank \/ issuer name/i), { target: { value: "ICICI Bank" } });
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

    expect(onUpdate.mock.calls[0][0][1]).toMatchObject({
      bankName: "ICICI Bank",
      approvalStatus: "PENDING_APPROVAL",
      makerBy: "Maker One",
      checkerBy: undefined,
      checkerAt: undefined,
      checkerRemarks: undefined,
    });
    expect(onUpdate.mock.calls[0][0][1].makerAt).toEqual(expect.any(String));
  });

  it("disables the schedule action until checker approval", () => {
    const onViewSchedule = vi.fn();
    render(
      <FDMasterPage
        data={[{ ...fixedDeposits[1], approvalStatus: "PENDING_APPROVAL" }]}
        institutions={[]}
        fundTypes={[]}
        fyList={[]}
        onUpdate={vi.fn()}
        onViewDetails={vi.fn()}
        onViewSchedule={onViewSchedule}
        onViewClosure={vi.fn()}
      />,
    );

    const scheduleButton = screen.getByRole("button", { name: /interest schedule/i });
    expect(scheduleButton).toBeDisabled();
    fireEvent.click(scheduleButton);
    expect(onViewSchedule).not.toHaveBeenCalled();
  });

  it("submits quick FD number changes for approval", () => {
    const onUpdate = vi.fn();
    render(
      <FDMasterPage
        data={fixedDeposits}
        institutions={[]}
        fundTypes={[]}
        fyList={[]}
        currentUser="Maker One"
        onUpdate={onUpdate}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /set fd/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter fd number/i), { target: { value: "FD-001" } });
    fireEvent.click(screen.getByRole("button", { name: /^save fd number$/i }));

    expect(onUpdate.mock.calls[0][0][0]).toMatchObject({
      fdNumber: "FD-001",
      approvalStatus: "PENDING_APPROVAL",
      makerBy: "Maker One",
      checkerBy: undefined,
      checkerAt: undefined,
      checkerRemarks: undefined,
    });
  });

  it("blocks a manual end date earlier than the start date", () => {
    const onUpdate = vi.fn();
    render(
      <FDMasterPage
        data={[]}
        institutions={[]}
        fundTypes={[]}
        fyList={fyList}
        onUpdate={onUpdate}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /add fixed deposit/i }));
    fireEvent.click(screen.getByLabelText("Start Date"));
    fireEvent.click(screen.getByRole("button", { name: /today/i }));
    fireEvent.click(screen.getByLabelText("End Date"));
    fireEvent.click(screen.getByRole("button", { name: "<" }));
    fireEvent.click(screen.getByRole("button", { name: "1" }));

    expect(screen.getByRole("dialog", { name: "Validation" })).toBeInTheDocument();
    expect(screen.getByText("End date cannot be earlier than start date.")).toBeInTheDocument();
    expect(screen.getByLabelText("End Date")).toHaveTextContent("Select date");
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    fireEvent.change(screen.getByLabelText(/principal amount/i), { target: { value: "100000" } });
    fireEvent.click(screen.getByRole("button", { name: /create fixed deposit/i }));

    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("confirms matching manual start and end dates before accepting the end date", () => {
    const onUpdate = vi.fn();
    render(
      <FDMasterPage
        data={[]}
        institutions={[]}
        fundTypes={[]}
        fyList={fyList}
        currentUser="Maker One"
        onUpdate={onUpdate}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /add fixed deposit/i }));
    fireEvent.change(screen.getByLabelText(/bank \/ issuer name/i), { target: { value: "Federal Bank" } });
    fireEvent.change(screen.getByLabelText(/principal amount/i), { target: { value: "100000" } });

    fireEvent.click(screen.getByLabelText("Start Date"));
    fireEvent.click(screen.getByRole("button", { name: /today/i }));
    fireEvent.click(screen.getByLabelText("End Date"));
    fireEvent.click(screen.getByRole("button", { name: /today/i }));

    const sameDateDialog = screen.getByRole("dialog", { name: "Confirm End Date" });
    expect(sameDateDialog).toBeInTheDocument();
    expect(screen.getByText("End date is same as start date. Click OK to proceed or Cancel to go back to calendar.")).toBeInTheDocument();
    expect(screen.getByLabelText("End Date")).toHaveTextContent("Select date");
    expect(screen.getByRole("button", { name: /today/i })).toBeInTheDocument();
    fireEvent.click(within(sameDateDialog).getByRole("button", { name: /cancel/i }));

    fireEvent.click(screen.getByRole("button", { name: /today/i }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Confirm End Date" })).getByRole("button", { name: "OK" }));
    fireEvent.click(screen.getByRole("button", { name: /create fixed deposit/i }));

    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0][0]).toMatchObject({
      bankName: "Federal Bank",
      principalAmount: 100000,
      approvalStatus: "PENDING_APPROVAL",
      makerBy: "Maker One",
    });
  });

  it("auto-calculates days, maturity amount and total interest while allowing maturity override", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-05T04:00:00.000Z"));
    const onUpdate = vi.fn();

    render(
      <FDMasterPage
        data={[]}
        institutions={[]}
        fundTypes={fundTypes}
        fyList={fyList}
        currentUser="Maker One"
        onUpdate={onUpdate}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /add fixed deposit/i }));
    fireEvent.change(screen.getByLabelText(/fd number/i), { target: { value: "FD-123" } });
    fireEvent.change(screen.getByLabelText(/bank \/ issuer name/i), { target: { value: "Federal Bank" } });
    fireEvent.click(screen.getByLabelText("Start Date"));
    fireEvent.click(screen.getByRole("button", { name: /today/i }));
    fireEvent.click(screen.getByLabelText("End Date"));
    fireEvent.click(screen.getByRole("button", { name: ">" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.change(screen.getByLabelText(/principal amount/i), { target: { value: "100000" } });
    fireEvent.blur(screen.getByLabelText(/principal amount/i));
    fireEvent.change(screen.getByLabelText(/rate of interest/i), { target: { value: "12" } });

    expect(screen.getByLabelText("No. of Days")).toHaveValue("31");
    expect(screen.getByLabelText("Principal Amount")).toHaveValue("1,00,000.00");
    expect(screen.getByLabelText("Maturity Amount")).toHaveValue("1,01,019.18");
    expect(screen.getByLabelText("Total Interest")).toHaveValue("1,019.18");

    fireEvent.change(screen.getByLabelText("Maturity Amount"), { target: { value: "1,05,000" } });
    fireEvent.blur(screen.getByLabelText("Maturity Amount"));

    expect(screen.getByLabelText("Maturity Amount")).toHaveValue("1,05,000.00");
    expect(screen.getByLabelText("Total Interest")).toHaveValue("5,000.00");

    fireEvent.click(screen.getByRole("button", { name: /create fixed deposit/i }));

    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0][0]).toMatchObject({
      principalAmount: 100000,
      maturityValue: 105000,
      approvalStatus: "PENDING_APPROVAL",
    });
  });

  it("uploads multiple FD attachments and saves their persisted references", async () => {
    const onUpdate = vi.fn();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      if (String(url).endsWith("/investments/attachments") && init?.method === "POST") {
        return {
          ok: true,
          json: async () => [
            { id: 11, fileName: "fd-copy.pdf", fileSize: 1200, mimeType: "application/pdf", downloadUrl: "/api/investments/attachments/11/download" },
            { id: 12, fileName: "receipt.jpg", fileSize: 800, mimeType: "image/jpeg", downloadUrl: "/api/investments/attachments/12/download" },
          ],
        } as Response;
      }
      if (String(url).endsWith("/investments/attachments/12") && init?.method === "DELETE") {
        return { ok: true, json: async () => ({ deleted: true }) } as Response;
      }
      throw new Error(`Unexpected fetch ${String(url)}`);
    });

    render(
      <FDMasterPage
        data={[]}
        institutions={[]}
        fundTypes={fundTypes}
        fyList={fyList}
        currentUser="Maker One"
        onUpdate={onUpdate}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /add fixed deposit/i }));
    fireEvent.change(screen.getByLabelText(/fd number/i), { target: { value: "FD-ATT-001" } });
    fireEvent.change(screen.getByLabelText(/bank \/ issuer name/i), { target: { value: "Federal Bank" } });
    fireEvent.click(screen.getByLabelText("Start Date"));
    fireEvent.click(screen.getByRole("button", { name: /today/i }));
    fireEvent.click(screen.getByLabelText("End Date"));
    fireEvent.click(screen.getByRole("button", { name: ">" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.change(screen.getByLabelText(/principal amount/i), { target: { value: "100000" } });
    fireEvent.change(screen.getByLabelText(/rate of interest/i), { target: { value: "7" } });

    fireEvent.change(screen.getByLabelText(/upload fd attachments/i), {
      target: {
        files: [
          new File(["fd"], "fd-copy.pdf", { type: "application/pdf" }),
          new File(["receipt"], "receipt.jpg", { type: "image/jpeg" }),
        ],
      },
    });

    expect(await screen.findByText("fd-copy.pdf")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /download fd-copy.pdf/i })).toHaveAttribute(
      "href",
      apiUrl("/investments/attachments/11/download"),
    );
    fireEvent.click(screen.getByRole("button", { name: /delete receipt.jpg/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      apiUrl("/investments/attachments/12"),
      { method: "DELETE" },
    ));

    fireEvent.click(screen.getByRole("button", { name: /create fixed deposit/i }));

    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0][0]).toMatchObject({
      fdNumber: "FD-ATT-001",
      attachmentIds: [11],
    });
  });

  it("downloads an opening upload template with days, maturity and total interest in the requested order", () => {
    render(
      <FDMasterPage
        data={[]}
        institutions={[]}
        fundTypes={fundTypes}
        fyList={fyList}
        onUpdate={vi.fn()}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /upload opening balances/i }));
    fireEvent.click(screen.getByRole("button", { name: /download template/i }));

    const headerRow = xlsxMock.aoaToSheet.mock.calls[0][0][0];
    expect(headerRow).toEqual([
      "investmentType",
      "fundType",
      "bankName",
      "bankBranch",
      "bankTAN",
      "startDate",
      "endDate",
      "noOfDays",
      "openingBalanceDate",
      "openingPrincipal",
      "rateOfInterest",
      "maturityAmount",
      "totalInterest",
      "interestType",
      "frequency",
      "status",
      "fdNumber",
      "institutionId",
      "openingAccruedInterest",
      "openingTds",
    ]);
  });

  it("shows all uploaded rows in an editable review form and marks same-date Excel rows invalid", async () => {
    xlsxMock.sheetToJson.mockReturnValue([
      {
        investmentType: "BANKS",
        fundType: "LC",
        bankName: "Federal Bank",
        bankBranch: "Main",
        startDate: "2025-04-01",
        endDate: "2027-03-31",
        openingBalanceDate: "2026-04-01",
        openingPrincipal: 100000,
        rateOfInterest: 7,
        maturityAmount: 114000,
        interestType: "SIMPLE",
        frequency: "QUARTERLY",
      },
      {
        investmentType: "BANKS",
        fundType: "LC",
        bankName: "HDFC Bank",
        bankBranch: "Main",
        startDate: "2025-04-01",
        endDate: "2025-04-01",
        openingBalanceDate: "2026-04-01",
        openingPrincipal: 200000,
        rateOfInterest: 6,
        maturityAmount: 212000,
        interestType: "SIMPLE",
        frequency: "QUARTERLY",
      },
    ]);

    render(
      <FDMasterPage
        data={[]}
        institutions={[]}
        fundTypes={[]}
        fyList={fyList}
        onUpdate={vi.fn()}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /upload opening balances/i }));
    fireEvent.change(screen.getByLabelText(/select file/i), {
      target: { files: [new File(["mock"], "fd-upload.xlsx")] },
    });

    expect(await screen.findByText("Upload Review")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Federal Bank")).toBeInTheDocument();
    expect(screen.getByDisplayValue("HDFC Bank")).toBeInTheDocument();
    expect(screen.getByLabelText("Row 2 No. of Days")).toHaveValue("730");
    expect(screen.getByLabelText("Row 2 Maturity Amount")).toHaveValue("1,14,000.00");
    expect(screen.getByLabelText("Row 2 Total Interest")).toHaveValue("14,000.00");
    expect(screen.getAllByText(/startDate and endDate cannot be the same for Excel upload/).length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Include row 2")).toBeChecked();
    expect(screen.getByLabelText("Include row 3")).not.toBeChecked();
    expect(screen.getByLabelText("Include row 3")).toBeDisabled();
  });

  it("revalidates edited upload rows and commits only selected valid rows", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ importedRows: 1, createdFds: 1, updatedFds: 0, snapshotsUpserted: 1 }),
    } as Response);
    xlsxMock.sheetToJson.mockReturnValue([
      {
        investmentType: "BANKS",
        fundType: "LC",
        bankName: "Federal Bank",
        bankBranch: "Main",
        startDate: "2025-04-01",
        endDate: "2027-03-31",
        openingBalanceDate: "2026-04-01",
        openingPrincipal: 100000,
        rateOfInterest: 7,
        maturityAmount: 114000,
        interestType: "SIMPLE",
        frequency: "QUARTERLY",
      },
      {
        investmentType: "BANKS",
        fundType: "LC",
        bankName: "HDFC Bank",
        bankBranch: "Main",
        startDate: "2025-04-01",
        endDate: "2025-04-01",
        openingBalanceDate: "2026-04-01",
        openingPrincipal: 200000,
        rateOfInterest: 6,
        maturityAmount: 212000,
        interestType: "SIMPLE",
        frequency: "QUARTERLY",
      },
    ]);

    render(
      <FDMasterPage
        data={[]}
        institutions={[]}
        fundTypes={[]}
        fyList={fyList}
        onUpdate={vi.fn()}
        onViewDetails={vi.fn()}
        onViewSchedule={vi.fn()}
        onViewClosure={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /upload opening balances/i }));
    fireEvent.change(screen.getByLabelText(/select file/i), {
      target: { files: [new File(["mock"], "fd-upload.xlsx")] },
    });

    expect((await screen.findAllByText(/startDate and endDate cannot be the same for Excel upload/)).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText("Row 3 End Date"), { target: { value: "2027-03-31" } });

    expect(screen.queryAllByText(/startDate and endDate cannot be the same for Excel upload/)).toHaveLength(0);
    expect(screen.getByLabelText("Row 3 No. of Days")).toHaveValue("730");
    fireEvent.change(screen.getByLabelText("Row 3 Maturity Amount"), { target: { value: "2,15,000" } });
    fireEvent.blur(screen.getByLabelText("Row 3 Maturity Amount"));
    expect(screen.getByLabelText("Row 3 Total Interest")).toHaveValue("15,000.00");
    expect(screen.getByLabelText("Include row 3")).not.toBeDisabled();
    fireEvent.click(screen.getByLabelText("Include row 3"));
    fireEvent.click(screen.getByLabelText("Include row 2"));
    fireEvent.click(screen.getByRole("button", { name: /commit selected rows/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [, request] = fetchMock.mock.calls[0];
    const body = JSON.parse(String((request as RequestInit).body));

    expect(body.rows).toHaveLength(1);
    expect(body.rows[0]).toMatchObject({
      rowNumber: 3,
      bankName: "HDFC Bank",
      endDate: "2027-03-31",
      maturityAmount: 215000,
    });
  });
});
