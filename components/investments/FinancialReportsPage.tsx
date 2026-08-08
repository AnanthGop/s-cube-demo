import React, { useMemo, useState } from "react";
import { FileText, Download, Lock, Unlock, X } from "lucide-react";
import {
  FinancialReportsData,
  FixedDeposit,
  Institution,
  InterestScheduleRow,
  InvestmentAccrualPayload,
} from "./types";
import { formatCurrency, formatDateDDMMYYYY } from "./utils/fdCalculations";
import { sumInterestInWindow } from "./utils/interestEngine";
import { resolveFinancialYearStatus } from "./utils/fyStatus";
import { TablePaginationFooter } from "../shared/TablePaginationFooter";

interface FYRecord {
  id: number | string;
  name?: string;
  startDate?: string;
  endDate?: string;
  startMonth?: number;
  endMonth?: number;
  status?: string;
}

interface Props {
  fds?: FixedDeposit[];
  schedules?: InterestScheduleRow[];
  reportData?: FinancialReportsData;
  fyList: FYRecord[];
  institutions?: Institution[];
  onSaveAccrual?: (payload: InvestmentAccrualPayload) => Promise<void> | void;
  themeColor?: string;
}

type ReportType = "FD_INTEREST" | "FD_SUMMARY" | "FD_SUMMARY_BY_INSTITUTION" | "FY_SUMMARY";

const monthStart = (year: number, month1: number): string => {
  const m = String(month1).padStart(2, "0");
  return `${year}-${m}-01`;
};
const monthEnd = (year: number, month1: number): string => {
  const d = new Date(year, month1, 0);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};

const normalizeDateForComparison = (value?: string | null): string => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const match = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return "";
  const [, dd, mm, yyyy] = match;
  return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
};

const resolveWindow = (fy: FYRecord): { startIso: string; endIso: string; label: string } => {
  const label = fy.name || String(fy.id);
  const explicitStartIso = normalizeDateForComparison(fy.startDate);
  const explicitEndIso = normalizeDateForComparison(fy.endDate);
  if (explicitStartIso && explicitEndIso) {
    return {
      startIso: explicitStartIso,
      endIso: explicitEndIso,
      label,
    };
  }
  const sm = fy.startMonth ?? 4;
  const em = fy.endMonth ?? 3;
  const m = label.match(/(\d{4})(?:\s*[-\/]\s*(\d{2,4}))?/);
  const fromYear = m ? Number(m[1]) : new Date().getFullYear();
  const toYear = sm <= em ? fromYear : fromYear + 1;
  return {
    startIso: monthStart(fromYear, sm),
    endIso: monthEnd(toYear, em),
    label,
  };
};

const downloadCsv = (filename: string, rows: Array<Array<string | number>>) => {
  const csv = rows
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

const parseAmount = (value: string): number => {
  const n = Number(String(value || "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
};

const fdOverlapsFinancialYear = (fd: FixedDeposit, startIso: string, endIso: string): boolean => {
  const fdStart = String(fd.startDate || "").slice(0, 10);
  const fdEnd = String(fd.endDate || "").slice(0, 10);
  if (!fdStart || !fdEnd) return false;
  return fdStart <= endIso && fdEnd >= startIso;
};

const isClosedOrMaturedStatus = (status?: string): boolean => {
  const normalized = String(status || "").trim().toUpperCase();
  return normalized === "CLOSED" || normalized === "MATURED";
};

const isFdClosedByFinancialYearEnd = (
  row: { status?: string; closureDate?: string | null },
  fyWindow: { startIso: string; endIso: string } | null,
): boolean => {
  if (!fyWindow || !isClosedOrMaturedStatus(row.status)) return false;
  const closureIso = normalizeDateForComparison(row.closureDate);
  if (!closureIso) return false;
  return closureIso <= fyWindow.endIso;
};

const buildFallbackReportData = (
  fds: FixedDeposit[],
  schedules: InterestScheduleRow[],
  fyList: FYRecord[],
): FinancialReportsData => {
  const fdById = new Map(fds.map((fd) => [fd.id, fd]));
  const fdSummaryRows = fyList.flatMap((fy) => {
    const fyWindow = resolveWindow(fy);
    return fds
      .filter((fd) => fdOverlapsFinancialYear(fd, fyWindow.startIso, fyWindow.endIso))
      .map((fd) => {
        const fdRows = schedules.filter((s) => s.fdId === fd.id);
        const agg = sumInterestInWindow(fdRows, fyWindow.startIso, fyWindow.endIso);
        const openingReceipts = fdRows.reduce((sum, row) => {
          if (row.rowKind === "OPENING") return sum;
          if (row.calculationDate >= fyWindow.startIso) return sum;
          return sum + (row.interestPaid || 0);
        }, 0);
        const fdLabel = String(fd.fdNumber || "").trim() || "Pending FD Number";
        return {
          id: `${fy.id}:${fd.id}`,
          financialYearId: String(fy.id),
          yearLabel: fyWindow.label,
          fdId: fd.id,
          fdNumber: fdLabel,
          bankName: fd.bankName,
          institutionId: fd.institutionId ?? null,
          principal: fd.principalAmount,
          openingPrincipal: openingReceipts,
          openingAccruedInterest: 0,
          openingTds: 0,
          openingNetInterest: 0,
          rate: fd.rateOfInterest,
          fundType: fd.fundType,
          startDate: fd.startDate,
          endDate: fd.endDate,
          closureDate: fd.closureDate,
          status: fd.status,
          gross: agg.paid,
          paid: agg.paid,
          tds: agg.tds,
          net: agg.net,
          accruedInterest: 0,
          tdsOnAccruedInterest: 0,
          netAccruedInterest: 0,
          locked: resolveFinancialYearStatus(fy) === "CLOSE",
        };
      });
  });

  const fdInterestRows = schedules
    .filter((row) => row.rowKind !== "OPENING")
    .map((row) => {
      const fd = fdById.get(row.fdId);
      const fy = fyList.find((candidate) => {
        const fyWindow = resolveWindow(candidate);
        return row.calculationDate >= fyWindow.startIso && row.calculationDate <= fyWindow.endIso;
      });
      return {
        id: row.id,
        financialYearId: String(fy?.id ?? ""),
        yearLabel: fy?.name || String(fy?.id || ""),
        fdId: row.fdId,
        fdNumber: String(fd?.fdNumber || "").trim() || "Pending FD Number",
        bankName: fd?.bankName || "-",
        fundType: fd?.fundType || "-",
        calculationDate: row.calculationDate,
        gross: row.interestEarned,
        paid: row.interestPaid || 0,
        tds: row.tdsAmount || 0,
        net: (row.interestPaid || 0) - (row.tdsAmount || 0),
        received: row.paymentReceived,
      };
    });

  const fySummaryRows = fyList.map((fy) => {
    const fyWindow = resolveWindow(fy);
    const agg = schedules.reduce(
      (totals, row) => {
        if (
          row.rowKind !== "OPENING" &&
          row.calculationDate >= fyWindow.startIso &&
          row.calculationDate <= fyWindow.endIso
        ) {
          totals.gross += row.interestEarned || 0;
          totals.tds += row.tdsAmount || 0;
          totals.paid += row.interestPaid || 0;
        }
        return totals;
      },
      { gross: 0, tds: 0, paid: 0 },
    );
    return {
      id: fy.id,
      financialYearId: String(fy.id),
      label: fyWindow.label,
      period: `${fyWindow.startIso} -> ${fyWindow.endIso}`,
      gross: agg.gross,
      paid: agg.paid,
      tds: agg.tds,
      net: agg.paid - agg.tds,
      status: resolveFinancialYearStatus(fy),
    };
  });

  return { fdSummaryRows, fdInterestRows, fySummaryRows };
};

export const FinancialReportsPage: React.FC<Props> = ({
  fds = [],
  schedules = [],
  reportData,
  fyList,
  institutions = [],
  onSaveAccrual,
  themeColor = "brand-600",
}) => {
  const [reportType, setReportType] = useState<ReportType>("FD_SUMMARY");
  const [selectedInstitutionId, setSelectedInstitutionId] = useState("");
  const [selectedFundType, setSelectedFundType] = useState("");
  const [selectedFyId, setSelectedFyId] = useState<string | number>(fyList[0]?.id ?? "");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [accrualRow, setAccrualRow] = useState<any | null>(null);
  const [accruedInterestInput, setAccruedInterestInput] = useState("");
  const [accruedTdsInput, setAccruedTdsInput] = useState("");
  const [accrualMessage, setAccrualMessage] = useState("");
  const [isSavingAccrual, setIsSavingAccrual] = useState(false);

  const selectedFy = useMemo(
    () => fyList.find((f) => String(f.id) === String(selectedFyId)) || null,
    [fyList, selectedFyId],
  );
  const window = selectedFy ? resolveWindow(selectedFy) : null;
  const selectedFyStatus = resolveFinancialYearStatus(selectedFy || {});
  const isSelectedFyClosed = selectedFyStatus === "CLOSE";
  const isInstitutionReport = reportType === "FD_SUMMARY_BY_INSTITUTION";
  const isFdSummaryReport = reportType === "FD_SUMMARY" || reportType === "FD_SUMMARY_BY_INSTITUTION";
  const isInstitutionFilterActive = isInstitutionReport && selectedInstitutionId !== "";

  const resolvedReportData = useMemo(() => {
    const activeFds = fds.filter((fd) => {
      const isApproved = (fd.approvalStatus || "APPROVED") === "APPROVED";
      const isCorrectStatus = fd.status === "ACTIVE" || fd.status === "CLOSED" || fd.status === "MATURED";
      return isApproved && isCorrectStatus;
    });
    const activeFdIds = new Set(activeFds.map((fd) => fd.id));
    
    if (reportData) {
      const filteredFdSummaryRows = reportData.fdSummaryRows.filter(r => activeFdIds.has(r.fdId));
      const filteredFdInterestRows = reportData.fdInterestRows.filter(r => activeFdIds.has(r.fdId));
      
      const fySummaryRows = fyList.map((fy) => {
        const fyWindow = resolveWindow(fy);
        const agg = filteredFdInterestRows.reduce(
          (totals, row) => {
            if (row.calculationDate >= fyWindow.startIso && row.calculationDate <= fyWindow.endIso) {
              totals.gross += row.gross || 0;
              totals.tds += row.tds || 0;
              totals.paid += row.paid || 0;
            }
            return totals;
          },
          { gross: 0, tds: 0, paid: 0 },
        );
        return {
          id: fy.id,
          financialYearId: String(fy.id),
          label: fyWindow.label,
          period: `${fyWindow.startIso} -> ${fyWindow.endIso}`,
          gross: agg.gross,
          paid: agg.paid,
          tds: agg.tds,
          net: agg.paid - agg.tds,
          status: resolveFinancialYearStatus(fy),
        };
      });

      return {
        fdSummaryRows: filteredFdSummaryRows,
        fdInterestRows: filteredFdInterestRows,
        fySummaryRows: fySummaryRows,
      };
    }

    const activeSchedules = schedules.filter((s) => activeFdIds.has(s.fdId));
    return buildFallbackReportData(activeFds, activeSchedules, fyList);
  }, [fds, fyList, reportData, schedules]);
  const fdSummaryRows = useMemo(() => {
    return resolvedReportData.fdSummaryRows.filter((row) => {
      if (String(row.financialYearId) !== String(selectedFyId)) return false;
      if (!isInstitutionFilterActive) return true;
      if (String(row.institutionId ?? "") !== selectedInstitutionId) return false;
      return true;
    }).filter((row) => {
      if (!selectedFundType) return true;
      return String(row.fundType || "") === selectedFundType;
    });
  }, [isInstitutionFilterActive, resolvedReportData.fdSummaryRows, selectedFyId, selectedFundType, selectedInstitutionId]);

  const fundTypeOptions = useMemo(() => {
    const fundTypes = new Set<string>();
    resolvedReportData.fdSummaryRows.forEach((row) => {
      if (String(row.financialYearId) !== String(selectedFyId)) return;
      if (isInstitutionFilterActive && String(row.institutionId ?? "") !== selectedInstitutionId) return;
      const value = String(row.fundType || "").trim();
      if (value) fundTypes.add(value);
    });
    return Array.from(fundTypes).sort((a, b) => a.localeCompare(b));
  }, [isInstitutionFilterActive, resolvedReportData.fdSummaryRows, selectedFyId, selectedInstitutionId]);

  const fdInterestRows = useMemo(() => {
    return resolvedReportData.fdInterestRows
      .filter((row) => String(row.financialYearId) === String(selectedFyId))
      .sort((a, b) => a.calculationDate.localeCompare(b.calculationDate));
  }, [resolvedReportData.fdInterestRows, selectedFyId]);

  const fySummaryRows = useMemo(() => resolvedReportData.fySummaryRows, [resolvedReportData.fySummaryRows]);

  const activeRows: any[] =
    reportType === "FD_INTEREST" ? fdInterestRows :
    reportType === "FD_SUMMARY" || reportType === "FD_SUMMARY_BY_INSTITUTION" ? fdSummaryRows :
    fySummaryRows;

  const totalPages = Math.max(1, Math.ceil(activeRows.length / pageSize));
  const pageStart = activeRows.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const pageEnd = Math.min(currentPage * pageSize, activeRows.length);
  const pageData = activeRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const fdSummaryTotals = useMemo(
    () =>
      fdSummaryRows.reduce(
        (totals, row) => {
          const isClosed = isFdClosedByFinancialYearEnd(row, window);
          return {
                openingPrincipal: totals.openingPrincipal + row.openingPrincipal,
                openingAccruedInterest: totals.openingAccruedInterest + row.openingAccruedInterest,
                gross: totals.gross + row.gross,
                paid: totals.paid + row.paid,
                tds: totals.tds + row.tds,
                net: totals.net + row.net,
                accruedInterest: totals.accruedInterest + row.accruedInterest,
                tdsOnAccruedInterest: totals.tdsOnAccruedInterest + row.tdsOnAccruedInterest,
                netAccruedInterest: totals.netAccruedInterest + row.netAccruedInterest,
                closingPrincipal: totals.closingPrincipal + (isClosed ? 0 : row.openingPrincipal),
                closingNetAccrued: totals.closingNetAccrued + (isClosed ? 0 : row.netAccruedInterest),
              };
            },
            {
              openingPrincipal: 0,
              openingAccruedInterest: 0,
              gross: 0,
              paid: 0,
              tds: 0,
              net: 0,
              accruedInterest: 0,
              tdsOnAccruedInterest: 0,
              netAccruedInterest: 0,
              closingPrincipal: 0,
              closingNetAccrued: 0,
            },
          ),
    [fdSummaryRows, window],
  );

  const handleExport = () => {
    if (reportType === "FD_INTEREST") {
      const header = ["Date", "FD Number", "Bank", "Fund Type", "Gross", "Paid", "TDS", "Net", "Received"];
      const rows = fdInterestRows.map((r) => [
        formatDateDDMMYYYY(r.calculationDate), r.fdNumber, r.bankName, r.fundType,
        r.gross.toFixed(2), r.paid.toFixed(2), r.tds.toFixed(2), r.net.toFixed(2), r.received ? "Yes" : "No",
      ]);
      downloadCsv(`fd-interest-${selectedFy?.name || "report"}.csv`, [header, ...rows]);
    } else if (reportType === "FD_SUMMARY" || reportType === "FD_SUMMARY_BY_INSTITUTION") {
      const header = [
        "FD Number",
        "Bank",
        "Fund Type",
        "Opening Principal",
        "Opening Accrued Interest",
        "Rate %",
        "Start",
        "End",
        "Status",
        "Interest Received",
        "Paid",
        "Current TDS",
        "Current Net",
        "Accrued Gross",
        "TDS On Accrued",
        "Net Accrued",
      ];
      const rows = fdSummaryRows.map((r) => [
        r.fdNumber,
        r.bankName,
        r.fundType,
        r.openingPrincipal.toFixed(2),
        r.openingAccruedInterest.toFixed(2),
        r.rate.toFixed(2),
        formatDateDDMMYYYY(r.startDate), formatDateDDMMYYYY(r.endDate), r.status,
        r.gross.toFixed(2),
        r.paid.toFixed(2),
        r.tds.toFixed(2),
        r.net.toFixed(2),
        r.accruedInterest.toFixed(2),
        r.tdsOnAccruedInterest.toFixed(2),
        r.netAccruedInterest.toFixed(2),
      ]);
      const suffix = reportType === "FD_SUMMARY_BY_INSTITUTION" ? "by-institution" : "report";
      downloadCsv(`fd-summary-${selectedFy?.name || suffix}.csv`, [header, ...rows]);
    } else {
      const header = ["FY", "Period", "Gross", "Paid", "TDS", "Net", "Status"];
      const rows = fySummaryRows.map((r) => [
        r.label, r.period, r.gross.toFixed(2), r.paid.toFixed(2), r.tds.toFixed(2), r.net.toFixed(2), r.status,
      ]);
      downloadCsv("fy-summary.csv", [header, ...rows]);
    }
  };

  const openAccrualModal = (row: any) => {
    setAccrualRow(row);
    setAccruedInterestInput(String(row.accruedInterest || ""));
    setAccruedTdsInput(String(row.tdsOnAccruedInterest || ""));
    setAccrualMessage("");
  };

  const closeAccrualModal = () => {
    setAccrualRow(null);
    setAccruedInterestInput("");
    setAccruedTdsInput("");
    setAccrualMessage("");
    setIsSavingAccrual(false);
  };

  const saveAccrual = async () => {
    if (!accrualRow || !selectedFy) return;
    const accruedInterest = parseAmount(accruedInterestInput);
    const tdsOnAccruedInterest = parseAmount(accruedTdsInput);
    const netAccruedInterest = Math.round((accruedInterest - tdsOnAccruedInterest) * 100) / 100;
    if (accruedInterest < 0 || tdsOnAccruedInterest < 0) {
      setAccrualMessage("Accrued interest and TDS cannot be negative.");
      return;
    }
    if (tdsOnAccruedInterest > accruedInterest) {
      setAccrualMessage("TDS on accrued interest cannot exceed accrued interest.");
      return;
    }
    setIsSavingAccrual(true);
    setAccrualMessage("");
    try {
      await onSaveAccrual?.({
        fdId: Number(accrualRow.fdId ?? accrualRow.id),
        financialYearId: String(selectedFy.id),
        accruedInterest,
        tdsOnAccruedInterest,
        netAccruedInterest,
      });
      closeAccrualModal();
    } catch (error) {
      setAccrualMessage(error instanceof Error ? error.message : "Failed to save accrued interest.");
      setIsSavingAccrual(false);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-right-4 duration-500 w-[80vw] max-w-none relative left-1/2 -translate-x-1/2">
      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className={`bg-${themeColor} px-8 py-6 text-white flex items-center justify-between`}>
          <div>
            <div className="flex items-center gap-3">
              <FileText className="w-6 h-6" />
              <h1 className="text-2xl font-black tracking-tight uppercase">Financial Reports</h1>
            </div>
            <p className="text-white/80 text-xs font-medium mt-2">
              FD-wise interest ledger, FD summary and FY-level roll-ups
            </p>
          </div>
          <button
            onClick={handleExport}
            disabled={activeRows.length === 0}
            className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 ${
              activeRows.length === 0 ? "bg-white/10 text-white/40 cursor-not-allowed" : "bg-white/20 hover:bg-white/30"
            }`}>
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-end gap-4">
          <div className="flex items-center gap-3">
            <label className="text-xs font-black uppercase tracking-widest text-slate-500">Report</label>
            <select
              aria-label="Report"
              value={reportType}
              onChange={(e) => {
                const nextReportType = e.target.value as ReportType;
                setReportType(nextReportType);
                if (nextReportType !== "FD_SUMMARY_BY_INSTITUTION") setSelectedInstitutionId("");
                if (nextReportType !== "FD_SUMMARY" && nextReportType !== "FD_SUMMARY_BY_INSTITUTION") setSelectedFundType("");
                setCurrentPage(1);
              }}
              className="h-[42px] px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:border-brand-500">
              <option value="FD_INTEREST">Investment Summary</option>
              <option value="FD_SUMMARY">Investment Summary (by Investment)</option>
              <option value="FD_SUMMARY_BY_INSTITUTION">Investment Summary by Institution</option>
              <option value="FY_SUMMARY">FY Summary</option>
            </select>
          </div>
          {isInstitutionReport && (
            <div className="flex items-center gap-3">
              <label className="text-xs font-black uppercase tracking-widest text-slate-500">Institution</label>
              <select
                aria-label="Institution"
                value={selectedInstitutionId}
                onChange={(e) => { setSelectedInstitutionId(e.target.value); setSelectedFundType(""); setCurrentPage(1); }}
                className="h-[42px] px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:border-brand-500">
                <option value="">All Institutions</option>
                {institutions.map((institution) => (
                  <option key={institution.id} value={String(institution.id)}>
                    {institution.institutionName}{institution.branchName ? ` - ${institution.branchName}` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
          {isFdSummaryReport && (
            <div className="flex items-center gap-3">
              <label className="text-xs font-black uppercase tracking-widest text-slate-500">Fund Type</label>
              <select
                aria-label="Fund Type"
                value={selectedFundType}
                onChange={(e) => { setSelectedFundType(e.target.value); setCurrentPage(1); }}
                className="h-[42px] px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:border-brand-500">
                <option value="">All Fund Types</option>
                {fundTypeOptions.map((fundType) => (
                  <option key={fundType} value={fundType}>{fundType}</option>
                ))}
              </select>
            </div>
          )}
          {reportType !== "FY_SUMMARY" && (
            <div className="flex items-center gap-3">
              <label className="text-xs font-black uppercase tracking-widest text-slate-500">Financial Year</label>
              <select
                aria-label="Financial Year"
                value={String(selectedFyId)}
                onChange={(e) => { setSelectedFyId(e.target.value); setSelectedFundType(""); setCurrentPage(1); }}
                className="h-[42px] px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:border-brand-500">
                {fyList.length === 0 && <option value="">No FY defined</option>}
                {fyList.map((f) => (
                  <option key={f.id} value={String(f.id)}>{f.name || f.id}</option>
                ))}
              </select>
            </div>
          )}
          {reportType !== "FY_SUMMARY" && window && (
            <div className="ml-auto flex items-center gap-3 text-xs text-slate-500">
              <span>{window.startIso}{" -> "}{window.endIso}</span>
              <span className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center gap-1 ${
                isSelectedFyClosed ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"
              }`}>
                {isSelectedFyClosed ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                {selectedFyStatus}
              </span>
            </div>
          )}
        </div>

        <div className="p-6">
          <div className="overflow-auto rounded-xl border-2 border-slate-200 dark:border-slate-700 shadow-lg">
            {reportType === "FD_SUMMARY" || reportType === "FD_SUMMARY_BY_INSTITUTION" ? (
              <table className="w-full min-w-[1600px] text-left border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-slate-100 text-[10px] font-black uppercase tracking-widest text-slate-600 border-b border-slate-300">
                    <th rowSpan={2} className="px-4 py-4 border-r border-slate-300">FD Number</th>
                    <th rowSpan={2} className="px-4 py-4 border-r border-slate-300">Fund Type</th>
                    <th colSpan={2} className="px-4 py-3 text-center border-r border-slate-300">Opening Balance</th>
                    <th colSpan={3} className="px-4 py-3 text-center border-r border-slate-300">Interest Received</th>
                    <th colSpan={3} className="px-4 py-3 text-center bg-cyan-50 border-r border-slate-300">Accrued</th>
                    <th colSpan={3} className="px-4 py-3 text-center bg-sky-50 border-r border-slate-300">Total Interest</th>
                    <th colSpan={2} className="px-4 py-3 text-center bg-sky-50 border-r border-slate-300">Closing Balance</th>
                    <th rowSpan={2} className="px-4 py-4 text-center">Actions</th>
                  </tr>
                  <tr className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-600 border-b border-slate-300">
                    <th className="px-4 py-3 text-right">FD Amount</th>
                    <th className="px-4 py-3 text-right border-r border-slate-300">Accrued Interest</th>
                    <th className="px-4 py-3 text-right">Interest Received</th>
                    <th className="px-4 py-3 text-right">TDS</th>
                    <th className="px-4 py-3 text-right border-r border-slate-300">Net Interest</th>
                    <th className="px-4 py-3 text-right bg-cyan-50">Gross Accrued</th>
                    <th className="px-4 py-3 text-right bg-cyan-50">TDS on Accrued</th>
                    <th className="px-4 py-3 text-right bg-cyan-50 border-r border-slate-300">Net Accrued</th>
                    <th className="px-4 py-3 text-right bg-sky-50">Total Gross</th>
                    <th className="px-4 py-3 text-right bg-sky-50">Total TDS</th>
                    <th className="px-4 py-3 text-right bg-sky-50 border-r border-slate-300">Total Net</th>
                    <th className="px-4 py-3 text-right bg-sky-50">FD Amount</th>
                    <th className="px-4 py-3 text-right bg-sky-50 border-r border-slate-300">Net Accrued Interest</th>
                  </tr>
                </thead>
                <tbody>
                  {pageData.length === 0 ? (
                    <tr>
                      <td colSpan={16} className="px-6 py-16 text-center text-xs uppercase tracking-widest text-slate-400">
                        No records found for the selected filters
                      </td>
                    </tr>
                  ) : (
                    <>
                      {pageData.map((r) => (
                        (() => {
                          const isRowClosed = isFdClosedByFinancialYearEnd(r, window);
                          const isDisabled = isSelectedFyClosed || isRowClosed;
                          return (
                            <tr key={r.id} className="border-b border-slate-200 hover:bg-slate-50/70">
                              <td className="px-4 py-4 text-sm font-black text-slate-800">{r.fdNumber}</td>
                              <td className="px-4 py-4 text-xs font-black uppercase tracking-wider text-slate-500 border-r border-slate-200">{r.fundType || "-"}</td>
                              <td className="px-4 py-4 text-sm text-right tabular-nums text-slate-800">{formatCurrency(r.openingPrincipal)}</td>
                              <td className="px-4 py-4 text-sm text-right tabular-nums text-blue-700 border-r border-slate-200">{formatCurrency(r.openingAccruedInterest)}</td>
                              <td className="px-4 py-4 text-sm text-right tabular-nums text-slate-800">{formatCurrency(r.paid)}</td>
                              <td className="px-4 py-4 text-sm text-right tabular-nums text-red-600">{formatCurrency(r.tds)}</td>
                              <td className="px-4 py-4 text-sm text-right tabular-nums text-blue-700 border-r border-slate-200">{formatCurrency(r.net)}</td>
                              <td className="px-4 py-4 text-sm text-right tabular-nums text-cyan-600 bg-cyan-50">{formatCurrency(r.accruedInterest)}</td>
                              <td className="px-4 py-4 text-sm text-right tabular-nums text-red-600 bg-cyan-50">{formatCurrency(r.tdsOnAccruedInterest)}</td>
                              <td className="px-4 py-4 text-sm text-right tabular-nums text-blue-700 bg-cyan-50 border-r border-slate-200">{formatCurrency(r.netAccruedInterest)}</td>
                              <td className="px-4 py-4 text-sm text-right tabular-nums font-bold text-slate-800 bg-sky-50">{formatCurrency(r.paid + r.accruedInterest)}</td>
                              <td className="px-4 py-4 text-sm text-right tabular-nums font-bold text-red-600 bg-sky-50">{formatCurrency(r.tds + r.tdsOnAccruedInterest)}</td>
                              <td className="px-4 py-4 text-sm text-right tabular-nums font-bold text-blue-700 bg-sky-50 border-r border-slate-200">{formatCurrency(r.net + r.netAccruedInterest)}</td>
                              <td className="px-4 py-4 text-sm text-right tabular-nums font-bold text-slate-800 bg-sky-50">
                                {formatCurrency(isRowClosed ? 0 : r.openingPrincipal)}
                              </td>
                              <td className="px-4 py-4 text-sm text-right tabular-nums text-blue-700 bg-sky-50 border-r border-slate-200">
                                {formatCurrency(isRowClosed ? 0 : r.netAccruedInterest)}
                              </td>
                              <td className="px-4 py-4 text-center">
                                <button
                                  type="button"
                                  onClick={() => openAccrualModal(r)}
                                  disabled={isDisabled}
                                  title={isRowClosed ? "Cannot add accrual for closed investments" : ""}
                                  className={`px-3 py-1.5 rounded-md text-xs font-black transition ${
                                    isDisabled
                                      ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                                      : "bg-blue-600 text-white hover:bg-blue-700"
                                  }`}>
                                  Add Accrual
                                </button>
                              </td>
                            </tr>
                          );
                        })()
                      ))}
                      <tr className="bg-slate-50 border-t-2 border-slate-300">
                        <td className="px-4 py-4 text-sm font-black text-slate-900">TOTAL</td>
                        <td className="px-4 py-4 border-r border-slate-200" />
                        <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-slate-900">{formatCurrency(fdSummaryTotals.openingPrincipal)}</td>
                        <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-red-600 border-r border-slate-200">{formatCurrency(fdSummaryTotals.openingAccruedInterest)}</td>
                        <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-slate-900">{formatCurrency(fdSummaryTotals.paid)}</td>
                        <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-red-600">{formatCurrency(fdSummaryTotals.tds)}</td>
                        <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-blue-700 border-r border-slate-200">{formatCurrency(fdSummaryTotals.net)}</td>
                        <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-cyan-600 bg-cyan-50">{formatCurrency(fdSummaryTotals.accruedInterest)}</td>
                        <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-red-600 bg-cyan-50">{formatCurrency(fdSummaryTotals.tdsOnAccruedInterest)}</td>
                        <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-blue-700 bg-cyan-50 border-r border-slate-200">{formatCurrency(fdSummaryTotals.netAccruedInterest)}</td>
                        <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-slate-900 bg-sky-50">{formatCurrency(fdSummaryTotals.paid + fdSummaryTotals.accruedInterest)}</td>
                        <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-red-600 bg-sky-50">{formatCurrency(fdSummaryTotals.tds + fdSummaryTotals.tdsOnAccruedInterest)}</td>
                        <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-blue-700 bg-sky-50 border-r border-slate-200">{formatCurrency(fdSummaryTotals.net + fdSummaryTotals.netAccruedInterest)}</td>
                        <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-slate-900 bg-sky-50">{formatCurrency(fdSummaryTotals.closingPrincipal)}</td>
                        <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-blue-700 bg-sky-50 border-r border-slate-200">{formatCurrency(fdSummaryTotals.closingNetAccrued)}</td>
                        <td className="px-4 py-4" />
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-max text-left border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-900 text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest border-b-2 border-slate-300 dark:border-slate-700">
                    {reportType === "FD_INTEREST" && (
                      <>
                        <th className="px-4 py-4">Date</th>
                        <th className="px-4 py-4">FD Number</th>
                        <th className="px-4 py-4">Bank</th>
                        <th className="px-4 py-4">Fund</th>
                        <th className="px-4 py-4 text-right">Gross</th>
                        <th className="px-4 py-4 text-right">Paid</th>
                        <th className="px-4 py-4 text-right">TDS</th>
                        <th className="px-4 py-4 text-right">Net</th>
                        <th className="px-4 py-4 text-center">Recvd</th>
                      </>
                    )}
                    {reportType === "FY_SUMMARY" && (
                      <>
                        <th className="px-4 py-4">Financial Year</th>
                        <th className="px-4 py-4">Period</th>
                        <th className="px-4 py-4 text-right">Gross</th>
                        <th className="px-4 py-4 text-right">Paid</th>
                        <th className="px-4 py-4 text-right">TDS</th>
                        <th className="px-4 py-4 text-right">Net</th>
                        <th className="px-4 py-4 text-center">Status</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {pageData.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="px-6 py-16 text-center text-xs uppercase tracking-widest text-slate-400">
                        No records found for the selected filters
                      </td>
                    </tr>
                  ) : (
                    pageData.map((r) => (
                      <tr key={r.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900/40">
                        {reportType === "FD_INTEREST" && (
                          <>
                            <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">{formatDateDDMMYYYY(r.calculationDate)}</td>
                            <td className="px-4 py-3 text-sm font-bold text-slate-800 dark:text-slate-100">{r.fdNumber}</td>
                            <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400">{r.bankName}</td>
                            <td className="px-4 py-3 text-xs uppercase tracking-wider text-slate-500">{r.fundType}</td>
                            <td className="px-4 py-3 text-sm text-right tabular-nums text-slate-700 dark:text-slate-300">{formatCurrency(r.gross)}</td>
                            <td className="px-4 py-3 text-sm text-right tabular-nums text-slate-700 dark:text-slate-300">{formatCurrency(r.paid)}</td>
                            <td className="px-4 py-3 text-sm text-right tabular-nums text-rose-600">{formatCurrency(r.tds)}</td>
                            <td className="px-4 py-3 text-sm text-right tabular-nums font-bold text-emerald-700 dark:text-emerald-400">{formatCurrency(r.net)}</td>
                            <td className="px-4 py-3 text-center text-xs">
                              <span className={`px-2 py-0.5 rounded ${r.received ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                                {r.received ? "Yes" : "No"}
                              </span>
                            </td>
                          </>
                        )}
                        {reportType === "FY_SUMMARY" && (
                          <>
                            <td className="px-4 py-3 text-sm font-bold text-slate-800 dark:text-slate-100">{r.label}</td>
                            <td className="px-4 py-3 text-xs text-slate-500">{r.period}</td>
                            <td className="px-4 py-3 text-sm text-right tabular-nums">{formatCurrency(r.gross)}</td>
                            <td className="px-4 py-3 text-sm text-right tabular-nums">{formatCurrency(r.paid)}</td>
                            <td className="px-4 py-3 text-sm text-right tabular-nums text-rose-600">{formatCurrency(r.tds)}</td>
                            <td className="px-4 py-3 text-sm text-right tabular-nums font-bold text-emerald-700 dark:text-emerald-400">{formatCurrency(r.net)}</td>
                            <td className="px-4 py-3 text-center text-xs">
                              <span className={`px-2 py-0.5 rounded flex items-center gap-1 w-fit mx-auto ${r.status === "CLOSE" ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>
                                {r.status === "CLOSE" ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                                {r.status}
                              </span>
                            </td>
                          </>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>

          <TablePaginationFooter
            totalItems={activeRows.length}
            pageStartIndex={pageStart}
            pageEndIndex={pageEnd}
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            itemLabel="rows"
            onPageChange={setCurrentPage}
            onPageSizeChange={(s) => { setPageSize(s); setCurrentPage(1); }}
          />
        </div>
      </div>
      {accrualRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className={`bg-${themeColor} px-6 py-4 text-white flex items-center justify-between`}>
              <div>
                <h2 className="text-lg font-black">Add Accrued Interest - {accrualRow.fdNumber}</h2>
                <p className="text-xs text-white/75 mt-1">{selectedFy?.name || selectedFy?.id}</p>
              </div>
              <button
                type="button"
                onClick={closeAccrualModal}
                className="p-2 rounded-lg hover:bg-white/15"
                aria-label="Close Add Accrual modal">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Accrued Interest
                </label>
                <input
                  aria-label="Accrued Interest"
                  type="number"
                  min="0"
                  step="0.01"
                  value={accruedInterestInput}
                  onChange={(e) => {
                    const nextAccrued = e.target.value;
                    setAccruedInterestInput(nextAccrued);
                    setAccruedTdsInput((parseAmount(nextAccrued) * 0.1).toFixed(2));
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:outline-none focus:border-brand-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  TDS on Accrued Interest
                </label>
                <input
                  aria-label="TDS On Accrued Interest"
                  type="number"
                  min="0"
                  step="0.01"
                  value={accruedTdsInput}
                  onChange={(e) => setAccruedTdsInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Net Accrued Interest
                </span>
                <span className="text-base font-black text-blue-700 tabular-nums">
                  {formatCurrency(parseAmount(accruedInterestInput) - parseAmount(accruedTdsInput))}
                </span>
              </div>

              {accrualMessage && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">
                  {accrualMessage}
                </p>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeAccrualModal}
                disabled={isSavingAccrual}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-black text-slate-600 hover:bg-white disabled:opacity-60">
                Cancel
              </button>
              <button
                type="button"
                onClick={saveAccrual}
                disabled={isSavingAccrual}
                className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-black hover:bg-blue-700 disabled:opacity-60">
                {isSavingAccrual ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
