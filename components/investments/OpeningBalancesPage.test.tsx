import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OpeningBalancesPage } from "./OpeningBalancesPage";
import { apiUrl } from "../../shared/apiBase";

const fyList = [
  { id: 1, name: "2025-2026", startDate: "2025-04-01", endDate: "2026-03-31", status: "Close" },
  { id: 2, name: "2026-2027", startDate: "2026-04-01", endDate: "2027-03-31", status: "Open" },
];

const institutions = [
  {
    id: 10,
    institutionType: "BANKS" as const,
    institutionName: "THE FEDERAL BANK LTD",
    branchName: "Chennai",
    tanNumber: "CHNT00969D",
  },
];

const fundTypes = [{ id: 1, name: "Corpus", code: "CORPUS" }];

const pickDate = (label: string, isoDate: string) => {
  const [year, month, day] = isoDate.split("-");
  const monthName = new Date(`${year}-${month}-01T00:00:00`).toLocaleString("en-US", { month: "long" });
  const currentDate = new Date();
  const currentYear = String(currentDate.getFullYear());

  fireEvent.click(screen.getByLabelText(label));
  fireEvent.click(screen.getByRole("button", { name: currentYear }));
  fireEvent.click(screen.getByRole("button", { name: year }));
  fireEvent.click(screen.getByRole("button", { name: monthName }));
  fireEvent.click(screen.getByRole("button", { name: String(Number(day)) }));
};

const expectControlsInOrder = (labels: string[]) => {
  const controls = labels.map((label) => screen.getByLabelText(label));
  controls.slice(0, -1).forEach((control, index) => {
    expect(control.compareDocumentPosition(controls[index + 1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
};

describe("OpeningBalancesPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("shows a back button when FD Master navigation is provided", () => {
    const onBackToFDMaster = vi.fn();

    render(
      <OpeningBalancesPage
        institutions={institutions}
        fundTypes={fundTypes}
        fyList={fyList}
        onBackToFDMaster={onBackToFDMaster}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /back to fd master/i }));

    expect(onBackToFDMaster).toHaveBeenCalledTimes(1);
  });

  it("keeps the opening balance tab visible but hides entry actions for view-only access", () => {
    render(
      <OpeningBalancesPage
        institutions={institutions}
        fundTypes={fundTypes}
        fyList={fyList}
        canEdit={false}
      />,
    );

    expect(screen.getByRole("heading", { name: /opening balances/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /save opening balance/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /bulk upload/i }));

    expect(screen.queryByLabelText(/select opening balance file/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /commit upload/i })).not.toBeInTheDocument();
  });

  it("submits a single manual opening balance row to the existing import endpoint", async () => {
    const refresh = vi.fn();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        importedRows: 1,
        skippedRows: 0,
        errors: [],
      }),
    } as Response);

    render(
      <OpeningBalancesPage
        institutions={institutions}
        fundTypes={fundTypes}
        fyList={fyList}
        onRefreshAfterUpload={refresh}
      />,
    );

    fireEvent.change(screen.getByLabelText("Institution"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("FD Number"), { target: { value: "FD-001" } });
    pickDate("Opening FY Start Date", "2026-04-01");
    pickDate("Start Date", "2024-08-01");
    pickDate("End Date", "2027-03-31");
    fireEvent.change(screen.getByLabelText("Opening Principal"), { target: { value: "369135" } });
    fireEvent.blur(screen.getByLabelText("Opening Principal"));
    fireEvent.change(screen.getByLabelText("Rate of Interest"), { target: { value: "7.5" } });
    fireEvent.change(screen.getByLabelText("Opening Accrued Interest"), { target: { value: "36914" } });
    fireEvent.blur(screen.getByLabelText("Opening Accrued Interest"));

    expect(screen.queryByLabelText("Opening TDS")).not.toBeInTheDocument();
    expect(screen.getByLabelText("No of Days")).toHaveValue("973");
    expect(screen.getByLabelText("Opening Principal")).toHaveValue("3,69,135.00");
    expect(screen.getByLabelText("Maturity Amount")).toHaveValue("4,42,936.72");
    expect(screen.getByLabelText("Total Interest")).toHaveValue("73,801.72");
    expect(screen.getByLabelText("Opening Accrued Interest")).toHaveValue("36,914.00");

    expect(screen.getByText("Opening for FY 2026-2027")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Maturity Amount"), { target: { value: "4,50,000" } });
    fireEvent.blur(screen.getByLabelText("Maturity Amount"));
    expect(screen.getByLabelText("Maturity Amount")).toHaveValue("4,50,000.00");
    expect(screen.getByLabelText("Total Interest")).toHaveValue("80,865.00");

    fireEvent.click(screen.getByRole("button", { name: /save opening balance/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [, request] = fetchMock.mock.calls[0];
    const body = JSON.parse(String((request as RequestInit).body));

    expect(fetchMock.mock.calls[0][0]).toBe(apiUrl("/investments/opening-balance/upload"));
    expect(body.rows).toHaveLength(1);
    expect(body.rows[0]).toMatchObject({
      fdNumber: "FD-001",
      institutionId: "10",
      bankName: "THE FEDERAL BANK LTD",
      bankTAN: "CHNT00969D",
      startDate: "2024-08-01",
      endDate: "2027-03-31",
      openingBalanceDate: "2026-04-01",
      openingPrincipal: 369135,
      maturityAmount: 450000,
      openingAccruedInterest: 36914,
      openingTds: 0,
      status: "ACTIVE",
    });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Imported 1 opening balance row.")).toBeInTheDocument();
    expect(screen.getByLabelText("Opening FY Start Date")).toHaveTextContent("01/04/2026");

    fireEvent.click(screen.getByRole("button", { name: /bulk upload/i }));
    expect(screen.getByLabelText("Opening FY Start Date")).toHaveTextContent("01/04/2026");
    fireEvent.click(screen.getByRole("button", { name: /manual entry/i }));
    expect(screen.getByLabelText("Opening FY Start Date")).toHaveTextContent("01/04/2026");
  });

  it("renders manual controls in the requested order", () => {
    render(
      <OpeningBalancesPage
        institutions={institutions}
        fundTypes={fundTypes}
        fyList={fyList}
      />,
    );

    expect(screen.getByLabelText("Status")).toHaveValue("ACTIVE");
    expectControlsInOrder([
      "FD Number",
      "Investment Type",
      "Fund Type",
      "Institution",
      "Bank / Issuer Name",
      "Branch",
      "Bank TAN",
      "Start Date",
      "End Date",
      "No of Days",
      "Opening Principal",
      "Rate of Interest",
      "Maturity Amount",
      "Total Interest",
      "Interest Type",
      "Frequency",
      "Status",
      "Opening Accrued Interest",
    ]);
  });

  it("requires an FD number before saving a manual opening balance", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ importedRows: 1 }),
    } as Response);

    render(
      <OpeningBalancesPage
        institutions={institutions}
        fundTypes={fundTypes}
        fyList={fyList}
      />,
    );

    expect(screen.getByLabelText("Status")).toHaveValue("ACTIVE");
    fireEvent.change(screen.getByLabelText("Institution"), { target: { value: "10" } });
    pickDate("Opening FY Start Date", "2026-04-01");
    pickDate("Start Date", "2024-08-01");
    pickDate("End Date", "2027-03-31");
    fireEvent.change(screen.getByLabelText("Opening Principal"), { target: { value: "369135" } });
    fireEvent.change(screen.getByLabelText("Rate of Interest"), { target: { value: "7.5" } });

    fireEvent.click(screen.getByRole("button", { name: /save opening balance/i }));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText("FD number is required")).toBeInTheDocument();
  });

  it("uploads multiple opening balance attachments and sends their references with the save payload", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      if (String(url).endsWith("/investments/attachments") && init?.method === "POST") {
        return {
          ok: true,
          json: async () => [
            { id: 21, fileName: "opening-fd.pdf", fileSize: 2048, mimeType: "application/pdf", downloadUrl: "/api/investments/attachments/21/download" },
            { id: 22, fileName: "bank-letter.pdf", fileSize: 1024, mimeType: "application/pdf", downloadUrl: "/api/investments/attachments/22/download" },
          ],
        } as Response;
      }
      if (String(url).endsWith("/investments/attachments/22") && init?.method === "DELETE") {
        return { ok: true, json: async () => ({ deleted: true }) } as Response;
      }
      if (String(url).endsWith("/investments/opening-balance/upload") && init?.method === "POST") {
        return { ok: true, json: async () => ({ importedRows: 1, skippedRows: 0 }) } as Response;
      }
      throw new Error(`Unexpected fetch ${String(url)}`);
    });

    render(
      <OpeningBalancesPage
        institutions={institutions}
        fundTypes={fundTypes}
        fyList={fyList}
      />,
    );

    fireEvent.change(screen.getByLabelText("Institution"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("FD Number"), { target: { value: "FD-001" } });
    pickDate("Opening FY Start Date", "2026-04-01");
    pickDate("Start Date", "2024-08-01");
    pickDate("End Date", "2027-03-31");
    fireEvent.change(screen.getByLabelText("Opening Principal"), { target: { value: "369135" } });
    fireEvent.change(screen.getByLabelText("Rate of Interest"), { target: { value: "7.5" } });

    fireEvent.change(screen.getByLabelText(/upload opening balance attachments/i), {
      target: {
        files: [
          new File(["opening"], "opening-fd.pdf", { type: "application/pdf" }),
          new File(["letter"], "bank-letter.pdf", { type: "application/pdf" }),
        ],
      },
    });

    expect(await screen.findByText("opening-fd.pdf")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /download opening-fd.pdf/i })).toHaveAttribute(
      "href",
      apiUrl("/investments/attachments/21/download"),
    );
    fireEvent.click(screen.getByRole("button", { name: /delete bank-letter.pdf/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      apiUrl("/investments/attachments/22"),
      { method: "DELETE", headers: {} },
    ));

    fireEvent.click(screen.getByRole("button", { name: /save opening balance/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      apiUrl("/investments/opening-balance/upload"),
      expect.objectContaining({ method: "POST" }),
    ));
    const [, request] = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/investments/opening-balance/upload"))!;
    const body = JSON.parse(String((request as RequestInit).body));
    expect(body.rows[0]).toMatchObject({ fdNumber: "FD-001", attachmentIds: [21] });
  });

  it("exposes bulk upload controls in a dedicated tab", () => {
    render(
      <OpeningBalancesPage
        institutions={institutions}
        fundTypes={fundTypes}
        fyList={fyList}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /bulk upload/i }));

    expect(screen.getByRole("button", { name: /download template/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/select opening balance file/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /commit upload/i })).toBeDisabled();
    expect(screen.getByRole("columnheader", { name: "No of Days" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Maturity Amount" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Total Interest" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "TDS" })).not.toBeInTheDocument();
  });

  it("uses the top opening balance date for uploaded rows", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ importedRows: 1 }),
    } as Response);

    render(
      <OpeningBalancesPage
        institutions={institutions}
        fundTypes={fundTypes}
        fyList={fyList}
      />,
    );

    pickDate("Opening FY Start Date", "2026-04-01");
    fireEvent.click(screen.getByRole("button", { name: /bulk upload/i }));

    const csv = [
      "investmentType,fundType,bankName,bankBranch,bankTAN,fdNumber,startDate,endDate,openingPrincipal,rateOfInterest,interestType,frequency,openingAccruedInterest,status",
      "BANKS,Corpus,THE FEDERAL BANK LTD,Chennai,CHNT00969D,FD-002,2024-08-01,2027-03-31,369135,7.5,SIMPLE,QUARTERLY,36914,ACTIVE",
    ].join("\n");
    const file = {
      name: "opening-balances.csv",
      arrayBuffer: async () => new TextEncoder().encode(csv).buffer,
    } as File;

    fireEvent.change(screen.getByLabelText(/select opening balance file/i), { target: { files: [file] } });

    await waitFor(() => expect(screen.getByText("2026-2027")).toBeInTheDocument());
    expect(screen.getByText("973")).toBeInTheDocument();
    expect(screen.getByDisplayValue("4,42,936.72")).toBeInTheDocument();
    expect(screen.getByText("73,801.72")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /commit upload/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [, request] = fetchMock.mock.calls[0];
    const body = JSON.parse(String((request as RequestInit).body));

    expect(body.rows[0]).toMatchObject({
      fdNumber: "FD-002",
      openingBalanceDate: "2026-04-01",
      maturityAmount: 442936.72,
      openingTds: 0,
      status: "ACTIVE",
    });
  });

  it("marks uploaded rows without FD numbers invalid", async () => {
    render(
      <OpeningBalancesPage
        institutions={institutions}
        fundTypes={fundTypes}
        fyList={fyList}
      />,
    );

    pickDate("Opening FY Start Date", "2026-04-01");
    fireEvent.click(screen.getByRole("button", { name: /bulk upload/i }));

    const csv = [
      "investmentType,fundType,bankName,bankBranch,bankTAN,startDate,endDate,openingPrincipal,rateOfInterest,interestType,frequency,openingAccruedInterest,status",
      "BANKS,Corpus,THE FEDERAL BANK LTD,Chennai,CHNT00969D,2024-08-01,2027-03-31,369135,7.5,SIMPLE,QUARTERLY,36914,ACTIVE",
    ].join("\n");
    const file = {
      name: "opening-balances.csv",
      arrayBuffer: async () => new TextEncoder().encode(csv).buffer,
    } as File;

    fireEvent.change(screen.getByLabelText(/select opening balance file/i), { target: { files: [file] } });

    expect(await screen.findByText("FD number is required")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /commit upload/i })).toBeDisabled();
  });
});
