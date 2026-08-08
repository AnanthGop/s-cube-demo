import React, { useMemo, useState } from "react";
import { CalendarDays, Download, Eye, XCircle } from "lucide-react";
import { TablePaginationFooter } from "../shared/TablePaginationFooter";
import { exportRowsToExcel } from "../../services/table/tableTools.js";
import {
  FD_APPROVAL_STATUS_LABEL,
  FDApprovalStatus,
  FREQUENCY_LABEL,
  FixedDeposit,
  INTEREST_TYPE_LABEL,
  INVESTMENT_TYPE_LABEL,
} from "./types";
import { calculateFDMetrics, formatCurrency, formatDateDDMMYYYY, formatIndianAmount } from "./utils/fdCalculations";
import { FDAgeingBucket, groupFdsByAgeing } from "./utils/fdAgeing";

interface Props {
  fds: FixedDeposit[];
  onViewDetails: (fd: FixedDeposit) => void;
  onViewSchedule: (fd: FixedDeposit) => void;
  onViewClosure: (fd: FixedDeposit) => void;
  themeColor?: string;
}

const BUCKET_CONFIG: Array<{ key: FDAgeingBucket; label: string; subtitle: string }> = [
  {
    key: "CASH_EQUIVALENT",
    label: "Cash + Cash Equivalent",
    subtitle: "Maturity within 3 months",
  },
  {
    key: "SHORT_TERM",
    label: "Short Term Deposits",
    subtitle: "Maturity > 3 months and <= 1 year",
  },
  {
    key: "LONG_TERM",
    label: "Long Term Deposits",
    subtitle: "Maturity > 1 year",
  },
];

const effectiveApprovalStatus = (row: FixedDeposit): FDApprovalStatus => row.approvalStatus || "APPROVED";

export const FDAgeingPage: React.FC<Props> = ({
  fds,
  onViewDetails,
  onViewSchedule,
  onViewClosure,
  themeColor = "brand-600",
}) => {
  const todayIso = new Date().toISOString().split("T")[0];
  const activeFds = useMemo(() => fds.filter((fd) => fd.status === "ACTIVE"), [fds]);
  const grouped = useMemo(() => groupFdsByAgeing(activeFds, todayIso), [activeFds, todayIso]);
  const [selectedBucket, setSelectedBucket] = useState<FDAgeingBucket>("CASH_EQUIVALENT");
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const selectedRows = grouped[selectedBucket];
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return selectedRows;
    return selectedRows.filter((row) =>
      [
        row.fdNumber || "pending",
        row.bankName,
        row.bankBranch,
        row.fundType,
        INVESTMENT_TYPE_LABEL[row.investmentType],
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [search, selectedRows]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const pageData = filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const pageStart = filteredRows.length === 0 ? 0 : (currentPage - 1) * pageSize;
  const pageEnd = Math.min(currentPage * pageSize, filteredRows.length);

  const downloadTable = () => {
    exportRowsToExcel({
      rows: filteredRows,
      columns: [
        { header: "FD Number", value: (row: FixedDeposit) => row.fdNumber || "Pending" },
        { header: "Approval Status", value: (row: FixedDeposit) => FD_APPROVAL_STATUS_LABEL[effectiveApprovalStatus(row)] },
        { header: "Bank / Issuer", value: "bankName" },
        { header: "Branch", value: "bankBranch" },
        { header: "Type", value: (row: FixedDeposit) => INVESTMENT_TYPE_LABEL[row.investmentType] },
        { header: "Fund", value: "fundType" },
        { header: "Principal", value: (row: FixedDeposit) => formatIndianAmount(row.principalAmount) },
        { header: "Rate (%)", value: (row: FixedDeposit) => row.rateOfInterest },
        { header: "Interest", value: (row: FixedDeposit) => INTEREST_TYPE_LABEL[row.interestType] },
        { header: "Frequency", value: (row: FixedDeposit) => FREQUENCY_LABEL[row.frequency] },
        { header: "Start Date", value: (row: FixedDeposit) => formatDateDDMMYYYY(row.startDate) },
        { header: "End Date", value: (row: FixedDeposit) => formatDateDDMMYYYY(row.endDate) },
        { header: "Maturity Value", value: (row: FixedDeposit) => formatIndianAmount(calculateFDMetrics(row).maturityAmount) },
        { header: "Total Interest", value: (row: FixedDeposit) => formatIndianAmount(calculateFDMetrics(row).totalInterest) },
      ],
      fileName: `fd-ageing-${selectedBucket.toLowerCase()}`,
      sheetName: "FD Ageing",
    });
  };

  return (
    <div className="animate-in fade-in slide-in-from-left-4 duration-500 w-[80vw] max-w-none relative left-1/2 -translate-x-1/2">
      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden space-y-0">
        <div className={`bg-${themeColor} px-8 py-6 text-white`}>
          <h1 className="text-2xl font-black tracking-tight uppercase">FD Ageing</h1>
          <p className="text-white/80 text-xs font-medium mt-1">Classification based on maturity date from current date.</p>
        </div>
        <div className="px-6 py-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          {BUCKET_CONFIG.map((bucket) => {
            const rows = grouped[bucket.key];
            const principal = rows.reduce((sum, row) => sum + row.principalAmount, 0);
            const active = selectedBucket === bucket.key;
            return (
              <button
                key={bucket.key}
                type="button"
                onClick={() => {
                  setSelectedBucket(bucket.key);
                  setCurrentPage(1);
                }}
                className={`rounded-xl border-2 px-5 py-4 text-left transition ${
                  active ? `border-${themeColor} bg-brand-50 dark:bg-brand-900/20` : "border-slate-200 dark:border-slate-700 hover:border-brand-300"
                }`}
              >
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">{bucket.label}</div>
                <div className="mt-2 text-2xl font-black text-slate-900 dark:text-slate-100">{rows.length}</div>
                <div className="text-xs text-slate-500 mt-1">{bucket.subtitle}</div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-2 font-semibold">Principal: {formatCurrency(principal)}</div>
              </button>
            );
          })}
        </div>
        <div className="px-6 py-4 border-y border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40">
          <h2 className="text-lg font-black uppercase tracking-tight text-slate-900 dark:text-slate-100">
            {BUCKET_CONFIG.find((b) => b.key === selectedBucket)?.label} Details
          </h2>
        </div>
        <div className="px-3 py-5 sm:px-4 lg:px-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search FD number, bank, branch, type..."
              className="flex-1 min-w-[260px] px-4 py-2.5 bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm"
            />
            <button
              onClick={downloadTable}
              className="px-5 py-2.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-sm flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Download to Excel
            </button>
          </div>
          <div className="overflow-auto rounded-xl border-2 border-slate-200 dark:border-slate-700 shadow-lg">
            <table className="w-full min-w-[1280px] text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-900 text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest border-b-2 border-slate-300 dark:border-slate-700">
                  <th className="px-3 py-4">FD Number</th><th className="px-3 py-4">Approval</th><th className="px-3 py-4">Bank / Issuer</th><th className="px-3 py-4">Branch</th><th className="px-3 py-4">Type</th><th className="px-3 py-4">Fund</th><th className="px-3 py-4 text-right">Principal</th><th className="px-3 py-4 text-right">Rate</th><th className="px-3 py-4">Interest</th><th className="px-3 py-4">Frequency</th><th className="px-3 py-4">Start</th><th className="px-3 py-4">End</th><th className="px-3 py-4 text-right">Maturity Value</th><th className="px-3 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageData.length === 0 ? (
                  <tr><td colSpan={14} className="px-6 py-16 text-center text-xs uppercase tracking-widest text-slate-400">No FDs found for this selection.</td></tr>
                ) : (
                  pageData.map((row) => {
                    const metrics = calculateFDMetrics(row);
                    const approvalStatus = effectiveApprovalStatus(row);
                    const canOpenSchedule = approvalStatus === "APPROVED";
                    return (
                      <tr key={row.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900/40">
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{row.fdNumber || "Pending"}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">
                          <span className={`inline-block px-2 py-1 rounded text-[10px] font-black uppercase tracking-widest ${approvalStatus === "APPROVED" ? "bg-emerald-100 text-emerald-700" : approvalStatus === "REJECTED" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"}`}>
                            {FD_APPROVAL_STATUS_LABEL[approvalStatus]}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{row.bankName}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{row.bankBranch}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{INVESTMENT_TYPE_LABEL[row.investmentType]}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{row.fundType}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300 text-right tabular-nums">{formatCurrency(row.principalAmount)}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300 text-right tabular-nums">{row.rateOfInterest.toFixed(2)}%</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{INTEREST_TYPE_LABEL[row.interestType]}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{FREQUENCY_LABEL[row.frequency]}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{formatDateDDMMYYYY(row.startDate)}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{formatDateDDMMYYYY(row.endDate)}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300 text-right tabular-nums">{formatCurrency(metrics.maturityAmount)}</td>
                        <td className="px-3 py-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button onClick={() => onViewDetails(row)} className="p-2 rounded-lg text-brand-600 hover:bg-brand-500/10" title="View details"><Eye className="w-4 h-4" /></button>
                            <button aria-label="Interest schedule" disabled={!canOpenSchedule} onClick={() => { if (canOpenSchedule) onViewSchedule(row); }} className="p-2 rounded-lg text-sky-600 hover:bg-sky-500/10 disabled:cursor-not-allowed disabled:opacity-40" title={canOpenSchedule ? "Interest schedule" : "FD must be approved before schedule is available"}><CalendarDays className="w-4 h-4" /></button>
                            {(row.status === "ACTIVE" || row.status === "IN_PROGRESS") && <button onClick={() => onViewClosure(row)} className="p-2 rounded-lg text-amber-600 hover:bg-amber-500/10" title="Close FD"><XCircle className="w-4 h-4" /></button>}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <TablePaginationFooter totalItems={filteredRows.length} pageStartIndex={pageStart} pageEndIndex={pageEnd} currentPage={currentPage} totalPages={totalPages} pageSize={pageSize} itemLabel="fixed deposits" onPageChange={setCurrentPage} onPageSizeChange={(s) => { setPageSize(s); setCurrentPage(1); }} />
        </div>
      </div>
    </div>
  );
};
