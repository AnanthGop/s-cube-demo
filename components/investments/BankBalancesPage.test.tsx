import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BankBalancesPage } from "./BankBalancesPage";

describe("BankBalancesPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("renders central table controls and standardized header band", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/investments/bank-balances/coa-options")) {
        return {
          ok: true,
          json: async () => ({
            corpusLcLedgers: [],
            corpusFcLedgers: [],
            bankAccountLedgers: [],
            floatLedgers: [],
            expenditureGroups: [],
          }),
        } as Response;
      }
      if (url.includes("/investments/bank-balances?date=")) {
        return {
          ok: true,
          json: async () => ({
            rows: [
              {
                id: 1,
                entryDate: "2026-06-08",
                coaBankAccountLedgerId: 101,
                corpusType: "LC",
                bankAccount: "Federal Bank",
                balanceAsOnDate: 1000,
                float: 100,
                balanceForFd: 900,
              },
            ],
          }),
        } as Response;
      }
      return { ok: true, json: async () => ({}) } as Response;
    });

    render(<BankBalancesPage />);

    await waitFor(() => expect(screen.getByText("Federal Bank")).toBeInTheDocument());
    expect(screen.getByPlaceholderText(/search bank account, corpus type, balance/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /download to excel/i })).toBeInTheDocument();
    expect(screen.getByText("Date")).toBeInTheDocument();

    const headerRow = screen.getByText("Bank Account").closest("tr");
    expect(headerRow).toBeTruthy();
    expect(headerRow?.className).toContain("bg-slate-100");
    expect(headerRow?.className).toContain("uppercase");
  });

  it("edits COA bank balances inline, recalculates FD balance, and saves rows", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/investments/bank-balances/coa-options")) {
        return {
          ok: true,
          json: async () => ({
            corpusLcLedgers: [],
            corpusFcLedgers: [],
            bankAccountLedgers: [],
            floatLedgers: [],
            expenditureGroups: [],
          }),
        } as Response;
      }
      if (url.includes("/investments/bank-balances?date=")) {
        return {
          ok: true,
          json: async () => ({
            snapshot: { corpusFundsLc: 7000, corpusFundsFc: 1200, totalCorpus: 8200 },
            rows: [
              {
                id: 1,
                entryDate: "2026-06-08",
                coaBankAccountLedgerId: 101,
                bankAccount: "Federal Bank",
                balanceAsOnDate: 1000,
                float: 100,
                balanceForFd: 900,
              },
            ],
          }),
        } as Response;
      }
      if (url.includes("/investments/bank-balances/entries") && init?.method === "PUT") {
        return { ok: true, json: async () => ({ ok: true }) } as Response;
      }
      return { ok: true, json: async () => ({}) } as Response;
    });

    render(<BankBalancesPage />);

    await waitFor(() => expect(screen.getByDisplayValue("1000")).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText("Balance as on date for Federal Bank"), { target: { value: "1500" } });
    fireEvent.change(screen.getByLabelText("Float for Federal Bank"), { target: { value: "200" } });

    expect(screen.getByDisplayValue("1300")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /save balances/i }));

    await waitFor(() =>
      expect(fetchMock.mock.calls.some((call) => {
        const [url, init] = call;
        if (!String(url).includes("/investments/bank-balances/entries")) return false;
        const body = JSON.parse(String((init as RequestInit).body || "{}"));
        return body.rows?.[0]?.coaBankAccountLedgerId === 101
          && body.rows?.[0]?.balanceAsOnDate === 1500
          && body.rows?.[0]?.float === 200;
      })).toBe(true),
    );
  });

  it("auto-saves editable corpus snapshot fields", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/investments/bank-balances/coa-options")) {
        return {
          ok: true,
          json: async () => ({
            corpusLcLedgers: [],
            corpusFcLedgers: [],
            bankAccountLedgers: [],
            floatLedgers: [],
            expenditureGroups: [],
          }),
        } as Response;
      }
      if (url.includes("/investments/bank-balances?date=")) {
        return {
          ok: true,
          json: async () => ({
            snapshot: { corpusFundsLc: 7000, corpusFundsFc: 1200, totalCorpus: 8200 },
            rows: [],
          }),
        } as Response;
      }
      if (url.includes("/investments/bank-balances/snapshot") && init?.method === "PUT") {
        return {
          ok: true,
          json: async () => ({ snapshot: { corpusFundsLc: 8000, corpusFundsFc: 1200, totalCorpus: 9200 } }),
        } as Response;
      }
      return { ok: true, json: async () => ({}) } as Response;
    });

    render(<BankBalancesPage />);

    await waitFor(() => expect(screen.getByLabelText("Corpus Funds LC")).toHaveValue(7000));

    fireEvent.change(screen.getByLabelText("Corpus Funds LC"), { target: { value: "8000" } });
    fireEvent.blur(screen.getByLabelText("Corpus Funds LC"));

    await waitFor(() =>
      expect(fetchMock.mock.calls.some((call) => {
        const [url, init] = call;
        if (!String(url).includes("/investments/bank-balances/snapshot")) return false;
        const body = JSON.parse(String((init as RequestInit).body || "{}"));
        return body.corpusFundsLc === 8000 && body.corpusFundsFc === 1200;
      })).toBe(true),
    );
  });

  it("reloads bank balances when As on date is selected from the compact calendar", async () => {
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = String(currentDate.getMonth() + 1).padStart(2, "0");
    const currentMonthName = currentDate.toLocaleString("en-US", { month: "long" });
    const initialIso = currentDate.toISOString().slice(0, 10);
    const selectedDay = currentDate.getDate() === 10 ? "11" : "10";
    const selectedIso = `${currentYear}-${currentMonth}-${selectedDay}`;
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/investments/bank-balances/coa-options")) {
        return {
          ok: true,
          json: async () => ({
            corpusLcLedgers: [],
            corpusFcLedgers: [],
            bankAccountLedgers: [],
            floatLedgers: [],
            expenditureGroups: [],
          }),
        } as Response;
      }
      if (url.includes("/investments/bank-balances?date=")) {
        return { ok: true, json: async () => ({ rows: [] }) } as Response;
      }
      return { ok: true, json: async () => ({}) } as Response;
    });

    render(<BankBalancesPage />);

    await waitFor(() =>
      expect(fetchMock.mock.calls.some((call) => String(call[0]).includes(`date=${initialIso}`))).toBe(true),
    );

    fireEvent.click(screen.getByLabelText("As on date"));
    fireEvent.click(screen.getByRole("button", { name: currentMonthName }));
    fireEvent.click(screen.getByRole("button", { name: currentMonthName }));
    fireEvent.click(screen.getByRole("button", { name: String(Number(selectedDay)) }));

    await waitFor(() =>
      expect(fetchMock.mock.calls.some((call) => String(call[0]).includes(`date=${selectedIso}`))).toBe(true),
    );
  });
});
