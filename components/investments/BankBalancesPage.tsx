import React, { useEffect, useMemo, useState } from "react";
import { deriveBalanceForFd } from "./utils/bankBalanceForecast";
import { TableSearchExportBar } from "../shared/TableSearchExportBar";
import { TablePaginationFooter } from "../shared/TablePaginationFooter";
import { CompactDatePicker } from "../shared/CompactDatePicker";
import { exportRowsToExcel, filterRowsByQuery } from "../../services/table/tableTools.js";
import { API_BASE_URL } from "../../shared/apiBase";

interface BankBalanceRow {
  id?: number;
  entryDate: string;
  coaBankAccountLedgerId: number;
  bankAccount: string;
  balanceAsOnDate: string;
  float: string;
  balanceForFd: number;
}

interface BankBalanceSnapshot {
  corpusFundsLc: string;
  corpusFundsFc: string;
  totalCorpus: number;
}

interface Props {
  themeColor?: string;
  companyHeaders?: Record<string, string>;
}

const emptySnapshot = (): BankBalanceSnapshot => ({
  corpusFundsLc: "",
  corpusFundsFc: "",
  totalCorpus: 0,
});

const formatCurrencyInput = (val: string) => {
  const numericString = val.replace(/[^\d.]/g, "");
  if (!numericString) return "";
  
  const parts = numericString.split(".");
  let integerPart = parts[0];
  const decimalPart = parts.length > 1 ? `.${parts[1]}` : "";

  if (integerPart) {
    integerPart = parseInt(integerPart, 10).toString();
    if (integerPart === "NaN") integerPart = "";
  }

  if (integerPart) {
    let lastThree = integerPart.substring(integerPart.length - 3);
    let otherNumbers = integerPart.substring(0, integerPart.length - 3);
    if (otherNumbers !== "") {
      lastThree = "," + lastThree;
    }
    integerPart = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + lastThree;
  }

  return integerPart + decimalPart;
};

const parseCurrencyToNumber = (val: string | number) => {
  if (!val) return 0;
  return Number(val.toString().replace(/,/g, ""));
};

const todayIso = () => new Date().toISOString().slice(0, 10);

export const BankBalancesPage: React.FC<Props> = ({ themeColor = "brand-600", companyHeaders = {} }) => {
  const [activeLandingTab, setActiveLandingTab] = useState<"SUMMARY" | "ENTRY">("SUMMARY");
  const [entryDate, setEntryDate] = useState<string>(todayIso());
  const [rows, setRows] = useState<BankBalanceRow[]>([]);
  const [snapshot, setSnapshot] = useState<BankBalanceSnapshot>(emptySnapshot());
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [message, setMessage] = useState("");
  const [isSavingRows, setIsSavingRows] = useState(false);
  const [isSavingSnapshot, setIsSavingSnapshot] = useState(false);

  const filteredRows = useMemo(
    () =>
      filterRowsByQuery(rows, search, (row: BankBalanceRow) => [
        row.entryDate,
        row.bankAccount,
        row.balanceAsOnDate,
        row.float,
        row.balanceForFd,
      ]),
    [rows, search],
  );

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const pageRows = useMemo(
    () => filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filteredRows, currentPage, pageSize],
  );
  const pageStart = filteredRows.length === 0 ? 0 : (currentPage - 1) * pageSize;
  const pageEnd = Math.min(currentPage * pageSize, filteredRows.length);

  const loadRows = async () => {
    try {
      await new Promise(resolve => setTimeout(resolve, 500)); // Simulate delay
      setSnapshot({
        corpusFundsLc: "10,00,000",
        corpusFundsFc: "5,00,000",
        totalCorpus: 1500000,
      });
      setRows([
        {
          id: 1,
          entryDate,
          coaBankAccountLedgerId: 101,
          bankAccount: "SBI Current Account - 1234",
          balanceAsOnDate: "5,00,000",
          float: "1,00,000",
          balanceForFd: deriveBalanceForFd(500000, 100000)
        },
        {
          id: 2,
          entryDate,
          coaBankAccountLedgerId: 102,
          bankAccount: "HDFC FCRA Account - 5678",
          balanceAsOnDate: "10,00,000",
          float: "2,00,000",
          balanceForFd: deriveBalanceForFd(1000000, 200000)
        }
      ]);
    } catch {
      // Keep the page usable in local/demo mode even when the API is unavailable.
    }
  };

  useEffect(() => {
    loadRows();
  }, [entryDate]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, entryDate]);

  const setRowValue = (ledgerId: number, patch: Partial<Pick<BankBalanceRow, "balanceAsOnDate" | "float">>) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.coaBankAccountLedgerId !== ledgerId) return row;
        const next = { ...row, ...patch };
        const balanceNum = parseCurrencyToNumber(next.balanceAsOnDate);
        const floatNum = parseCurrencyToNumber(next.float);
        return { ...next, balanceForFd: deriveBalanceForFd(balanceNum, floatNum) };
      }),
    );
  };

  const setSnapshotValue = (patch: Partial<Pick<BankBalanceSnapshot, "corpusFundsLc" | "corpusFundsFc">>) => {
    setSnapshot((prev) => {
      const next = { ...prev, ...patch };
      const lcNum = parseCurrencyToNumber(next.corpusFundsLc);
      const fcNum = parseCurrencyToNumber(next.corpusFundsFc);
      return {
        ...next,
        totalCorpus: deriveBalanceForFd(lcNum + fcNum, 0),
      };
    });
  };

  const saveSnapshot = async () => {
    setIsSavingSnapshot(true);
    setMessage("");
    try {
      await new Promise(resolve => setTimeout(resolve, 400)); // Simulate delay
      setMessage("Corpus funds saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to save corpus funds");
    } finally {
      setIsSavingSnapshot(false);
    }
  };

  const saveRows = async () => {
    setIsSavingRows(true);
    setMessage("");
    try {
      await new Promise(resolve => setTimeout(resolve, 400)); // Simulate delay
      setMessage("Bank balances saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to save bank balances");
    } finally {
      setIsSavingRows(false);
    }
  };

  const downloadTable = () => {
    exportRowsToExcel({
      rows: filteredRows,
      columns: [
        { header: "Date", value: "entryDate" },
        { header: "Bank Account", value: "bankAccount" },
        { header: "Balance As on Date", value: (row: BankBalanceRow) => parseCurrencyToNumber(row.balanceAsOnDate).toFixed(2) },
        { header: "Float", value: (row: BankBalanceRow) => parseCurrencyToNumber(row.float).toFixed(2) },
        { header: "Balance for FD", value: (row: BankBalanceRow) => row.balanceForFd.toFixed(2) },
      ],
      fileName: `bank-balances-${entryDate}.xlsx`,
      sheetName: "Bank Balances",
    });
  };

  const bankBalanceGrid = (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <label className="text-xs font-bold uppercase tracking-widest text-slate-500" htmlFor="corpus-funds-lc">
            Corpus Funds (LC)
          </label>
          <input
            id="corpus-funds-lc"
            aria-label="Corpus Funds LC"
            type="text"
            className={`mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-2xl font-black tabular-nums text-${themeColor}`}
            value={snapshot.corpusFundsLc}
            onChange={(e) => setSnapshotValue({ corpusFundsLc: formatCurrencyInput(e.target.value) })}
            onBlur={saveSnapshot}
          />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <label className="text-xs font-bold uppercase tracking-widest text-slate-500" htmlFor="corpus-funds-fc">
            Corpus Funds (FC)
          </label>
          <input
            id="corpus-funds-fc"
            aria-label="Corpus Funds FC"
            type="text"
            className={`mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-2xl font-black tabular-nums text-${themeColor}`}
            value={snapshot.corpusFundsFc}
            onChange={(e) => setSnapshotValue({ corpusFundsFc: formatCurrencyInput(e.target.value) })}
            onBlur={saveSnapshot}
          />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Total Corpus</p>
          <p className={`mt-4 text-2xl font-black tabular-nums text-${themeColor}`}>
            {new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(snapshot.totalCorpus)}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <label className="text-xs font-bold uppercase tracking-widest text-slate-500">As on date</label>
            <div className="w-44">
              <CompactDatePicker
                ariaLabel="As on date"
                value={entryDate}
                onChange={(value) => setEntryDate(value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                popupClassName="z-40"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={saveRows}
            disabled={isSavingRows}
            className={`rounded-xl bg-${themeColor} px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {isSavingRows ? "Saving..." : "Save Balances"}
          </button>
        </div>
        <div className="mb-4">
          <TableSearchExportBar
            searchValue={search}
            onSearchChange={setSearch}
            onExport={downloadTable}
            searchPlaceholder="Search bank account, corpus type, balance..."
            exportLabel="Download to Excel"
          />
        </div>
        <div className="overflow-auto rounded-xl border-2 border-slate-200 shadow-lg">
          <table className="w-full min-w-[980px] text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-slate-100 text-[9px] font-black text-slate-500 uppercase tracking-widest border-b-2 border-slate-300">
                <th className="px-3 py-4">Date</th>
                <th className="px-3 py-4">Bank Account</th>
                <th className="px-3 py-4 text-right">Balance As on date</th>
                <th className="px-3 py-4 text-right">Float</th>
                <th className="px-3 py-4 text-right">Balance for FD</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 && (
                <tr>
                  <td className="px-6 py-16 text-center text-xs uppercase tracking-widest text-slate-400" colSpan={5}>
                    No COA bank account ledgers found for selected date.
                  </td>
                </tr>
              )}
              {pageRows.map((row) => (
                <tr key={row.coaBankAccountLedgerId} className="border-b border-slate-200 hover:bg-slate-50">
                  <td className="px-3 py-3 text-[13px] font-medium tabular-nums text-slate-700">{row.entryDate}</td>
                  <td className="px-3 py-3 text-[13px] font-medium text-slate-700">{row.bankAccount}</td>
                  <td className="px-3 py-3 text-right">
                    <input
                      aria-label={`Balance as on date for ${row.bankAccount}`}
                      type="text"
                      className="w-36 rounded-lg border border-slate-300 bg-white px-3 py-2 text-right text-[13px] font-medium tabular-nums text-slate-700"
                      value={row.balanceAsOnDate}
                      onChange={(e) => setRowValue(row.coaBankAccountLedgerId, { balanceAsOnDate: formatCurrencyInput(e.target.value) })}
                    />
                  </td>
                  <td className="px-3 py-3 text-right">
                    <input
                      aria-label={`Float for ${row.bankAccount}`}
                      type="text"
                      className="w-36 rounded-lg border border-slate-300 bg-white px-3 py-2 text-right text-[13px] font-medium tabular-nums text-slate-700"
                      value={row.float}
                      onChange={(e) => setRowValue(row.coaBankAccountLedgerId, { float: formatCurrencyInput(e.target.value) })}
                    />
                  </td>
                  <td className="px-3 py-3 text-right">
                    <input
                      aria-label={`Balance for FD for ${row.bankAccount}`}
                      type="text"
                      className="w-36 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-right text-[13px] font-medium tabular-nums text-slate-700"
                      value={row.balanceForFd === 0 ? "" : new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(row.balanceForFd)}
                      readOnly
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TablePaginationFooter
          totalItems={filteredRows.length}
          pageStartIndex={pageStart}
          pageEndIndex={pageEnd}
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          itemLabel="bank balance rows"
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-slate-600">
            {isSavingSnapshot ? "Saving corpus funds..." : message}
          </p>
        </div>
      </div>
    </>
  );

  return (
    <div className="animate-in fade-in slide-in-from-left-4 duration-500 w-full">
      <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        <div className={`bg-${themeColor} px-8 py-6 text-white`}>
          <h1 className="text-2xl font-black tracking-tight uppercase">Bank Balances</h1>
          <p className="text-white/80 text-xs font-medium mt-1">
            Track corpus funds, float availability, and FD-ready balances.
          </p>
        </div>

        <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveLandingTab("SUMMARY")}
            className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest ${
              activeLandingTab === "SUMMARY" ? `bg-${themeColor} text-white shadow-md` : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            Summary
          </button>
          <button
            type="button"
            onClick={() => setActiveLandingTab("ENTRY")}
            className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest ${
              activeLandingTab === "ENTRY" ? `bg-${themeColor} text-white shadow-md` : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            Data Entry
          </button>
        </div>

        <div className="p-6 space-y-6">{bankBalanceGrid}</div>
      </div>
    </div>
  );
};
