import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, FileSearch, ChevronDown, ChevronRight } from "lucide-react";
import { formatCurrency, formatDateDDMMYYYY } from "./utils/fdCalculations";
import { TablePaginationFooter } from "../shared/TablePaginationFooter";
import { API_BASE_URL } from "../../shared/apiBase";

interface FYRecord {
  id: number | string;
  name?: string;
  status?: string;
}

type ReconciliationStatus = "ALL" | "MATCHED" | "DIFFERENCE" | "MISSING_IN_FD_REGISTER" | "MISSING_IN_26AS" | "MISSING_TAN";

interface ReconciliationRow {
  id: string;
  tan: string;
  institutionName: string;
  fdInterest: number;
  fdTds: number;
  as26Interest: number;
  as26Tds: number;
  differenceInterest: number;
  differenceTds: number;
  totalTdsDeposited?: number;
  fdCount?: number;
  as26RowCount?: number;
  latestImportBatchId?: number | null;
  status: Exclude<ReconciliationStatus, "ALL">;
  fdDetails?: Array<{ fdNumber: string; bankName: string; calculationDate: string; interest: number; tds: number }>;
  as26Details?: Array<{ srNo: number; deductorName: string; deductorTan: string; interest: number; tds: number; tdsDeposited: number }>;
}

interface ReconciliationResponse {
  panOptions: string[];
  rows: ReconciliationRow[];
  totals: {
    fdInterest: number;
    fdTds: number;
    as26Interest: number;
    as26Tds: number;
    differenceInterest: number;
    differenceTds: number;
    totalTdsDeposited: number;
  };
}

interface Props {
  fyList: FYRecord[];
  onBackTo26ASLanding?: () => void;
  companyHeaders?: Record<string, string>;
  themeColor?: string;
}

const emptyResponse: ReconciliationResponse = {
  panOptions: [],
  rows: [],
  totals: {
    fdInterest: 0,
    fdTds: 0,
    as26Interest: 0,
    as26Tds: 0,
    differenceInterest: 0,
    differenceTds: 0,
    totalTdsDeposited: 0,
  },
};

const statusLabel: Record<Exclude<ReconciliationStatus, "ALL">, string> = {
  MATCHED: "MATCHED",
  DIFFERENCE: "DIFFERENCE",
  MISSING_IN_FD_REGISTER: "MISSING IN FD REGISTER",
  MISSING_IN_26AS: "MISSING IN 26AS",
  MISSING_TAN: "MISSING TAN",
};

const statusClass = (status: string): string => {
  if (status === "MATCHED") return "bg-emerald-100 text-emerald-700";
  if (status === "DIFFERENCE") return "bg-amber-100 text-amber-700";
  if (status === "MISSING_TAN") return "bg-rose-100 text-rose-700";
  return "bg-sky-100 text-sky-700";
};

const downloadCsv = (filename: string, rows: Array<Array<string | number>>) => {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

export const Reconciliation26ASPage: React.FC<Props> = ({ fyList, onBackTo26ASLanding, companyHeaders = {}, themeColor = "brand-600" }) => {
  const [selectedFyId, setSelectedFyId] = useState<string | number>(fyList[0]?.id ?? "");
  const [selectedPan, setSelectedPan] = useState("");
  const [statusFilter, setStatusFilter] = useState<ReconciliationStatus>("ALL");
  const [response, setResponse] = useState<ReconciliationResponse>(emptyResponse);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    if (!selectedFyId) return;
    const controller = new AbortController();
    const fetchRows = async () => {
      setIsLoading(true);
      try {
        await new Promise(resolve => setTimeout(resolve, 800)); // Simulate delay
        
        const payload: ReconciliationResponse = {
          panOptions: ["AAAAA0000P"],
          rows: [
            {
              id: "row-1",
              tan: "MUMS12345B",
              institutionName: "State Bank of India",
              fdInterest: 500000,
              fdTds: 50000,
              as26Interest: 500000,
              as26Tds: 50000,
              differenceInterest: 0,
              differenceTds: 0,
              totalTdsDeposited: 50000,
              status: "MATCHED",
              fdCount: 1,
              as26RowCount: 1,
              latestImportBatchId: 1001,
              fdDetails: [
                { fdNumber: "SBI-FD-2023-001", bankName: "State Bank of India", calculationDate: "2024-03-31", interest: 500000, tds: 50000 }
              ],
              as26Details: [
                { srNo: 1, deductorName: "State Bank of India", deductorTan: "MUMS12345B", interest: 500000, tds: 50000, tdsDeposited: 50000 }
              ]
            },
            {
              id: "row-2",
              tan: "BLRH54321A",
              institutionName: "HDFC Bank",
              fdInterest: 150000,
              fdTds: 15000,
              as26Interest: 120000,
              as26Tds: 12000,
              differenceInterest: 30000,
              differenceTds: 3000,
              totalTdsDeposited: 12000,
              status: "DIFFERENCE",
              fdCount: 1,
              as26RowCount: 1,
              latestImportBatchId: 1002,
              fdDetails: [
                { fdNumber: "HDFC-FD-2024-002", bankName: "HDFC Bank", calculationDate: "2024-04-15", interest: 150000, tds: 15000 }
              ],
              as26Details: [
                { srNo: 2, deductorName: "HDFC Bank", deductorTan: "BLRH54321A", interest: 120000, tds: 12000, tdsDeposited: 12000 }
              ]
            }
          ],
          totals: {
            fdInterest: 650000,
            fdTds: 65000,
            as26Interest: 620000,
            as26Tds: 62000,
            differenceInterest: 30000,
            differenceTds: 3000,
            totalTdsDeposited: 62000
          }
        };

        setResponse({ ...emptyResponse, ...payload });
        if (!selectedPan && payload?.panOptions?.length === 1) setSelectedPan(payload.panOptions[0]);
      } catch (error: any) {
        if (error?.name !== "AbortError") setResponse(emptyResponse);
      } finally {
        setIsLoading(false);
      }
    };
    fetchRows();
    return () => controller.abort();
  }, [companyHeaders, selectedFyId, selectedPan]);

  const filteredRows = useMemo(
    () => response.rows.filter((row) => statusFilter === "ALL" || row.status === statusFilter),
    [response.rows, statusFilter],
  );

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const pageStart = filteredRows.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const pageEnd = Math.min(currentPage * pageSize, filteredRows.length);
  const pageRows = filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleExport = () => {
    const header = [
      "Institution TAN",
      "Bank / Institution",
      "Interest as per FD Register",
      "TDS as per FD Register",
      "Interest as per 26AS",
      "TDS as per 26AS",
      "Difference Interest",
      "Difference TDS",
      "Status",
      "FD Count",
      "26AS Row Count",
      "Latest Import Batch ID",
      "Total TDS Deposited",
    ];
    const rows = filteredRows.map((row) => [
      row.tan,
      row.institutionName,
      row.fdInterest.toFixed(2),
      row.fdTds.toFixed(2),
      row.as26Interest.toFixed(2),
      row.as26Tds.toFixed(2),
      row.differenceInterest.toFixed(2),
      row.differenceTds.toFixed(2),
      statusLabel[row.status],
      row.fdCount || 0,
      row.as26RowCount || 0,
      row.latestImportBatchId || "",
      (row.totalTdsDeposited || 0).toFixed(2),
    ]);
    downloadCsv("26as-fd-reconciliation.csv", [header, ...rows]);
  };

  return (
    <div className="animate-in fade-in slide-in-from-right-4 duration-500 w-full">
      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className={`bg-${themeColor} px-8 py-6 text-white flex items-center justify-between`}>
          <div>
            <div className="flex items-center gap-3">
              {onBackTo26ASLanding && (
                <button
                  type="button"
                  onClick={onBackTo26ASLanding}
                  aria-label="Back to 26AS Reco"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12 text-white ring-1 ring-white/20 transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/70"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              )}
              <FileSearch className="w-6 h-6" />
              <h1 className="text-2xl font-black tracking-tight uppercase">26AS Reconciliation</h1>
            </div>
            <p className="text-white/80 text-xs font-medium mt-2">TAN-wise comparison of FD Register interest and Form 26AS totals</p>
          </div>
          <button
            onClick={handleExport}
            disabled={filteredRows.length === 0}
            className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 ${
              filteredRows.length === 0 ? "bg-white/10 text-white/40 cursor-not-allowed" : "bg-white/20 hover:bg-white/30"
            }`}>
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-3">
            <label className="text-xs font-black uppercase tracking-widest text-slate-500">Financial Year</label>
            <select
              value={String(selectedFyId)}
              onChange={(e) => { setSelectedFyId(e.target.value); setCurrentPage(1); setExpandedRowId(null); }}
              className="px-3 py-2 h-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:border-brand-500">
              {fyList.length === 0 && <option value="">No FY defined</option>}
              {fyList.map((fy) => <option key={fy.id} value={String(fy.id)}>{fy.name || fy.id}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-xs font-black uppercase tracking-widest text-slate-500">Taxpayer PAN</label>
            <select
              value={selectedPan}
              onChange={(e) => { setSelectedPan(e.target.value); setCurrentPage(1); setExpandedRowId(null); }}
              className="px-3 py-2 h-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:border-brand-500">
              <option value="">All PANs</option>
              {response.panOptions.map((pan) => <option key={pan} value={pan}>{pan}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-xs font-black uppercase tracking-widest text-slate-500">Difference Status</label>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as ReconciliationStatus); setCurrentPage(1); setExpandedRowId(null); }}
              className="px-3 py-2 h-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:border-brand-500">
              <option value="ALL">All</option>
              <option value="MATCHED">Matched</option>
              <option value="DIFFERENCE">Difference</option>
              <option value="MISSING_IN_FD_REGISTER">Missing in FD Register</option>
              <option value="MISSING_IN_26AS">Missing in 26AS</option>
              <option value="MISSING_TAN">Missing TAN</option>
            </select>
          </div>
          {isLoading && <span className="text-xs font-bold uppercase tracking-widest text-slate-400 ml-auto">Loading...</span>}
        </div>

        <div className="p-6">
          <div className="overflow-auto rounded-xl border-2 border-slate-200 dark:border-slate-700 shadow-lg">
            <table className="w-full min-w-[1300px] text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="bg-slate-100 text-[10px] font-black uppercase tracking-widest text-slate-600 border-b border-slate-300">
                  <th rowSpan={2} className="px-4 py-4 border-r border-slate-300">Institution TAN</th>
                  <th rowSpan={2} className="px-4 py-4 border-r border-slate-300">Bank / Institution</th>
                  <th colSpan={2} className="px-4 py-3 text-center border-r border-slate-300">FD Register</th>
                  <th colSpan={2} className="px-4 py-3 text-center bg-sky-50 border-r border-slate-300">Form 26AS</th>
                  <th colSpan={2} className="px-4 py-3 text-center bg-amber-50 border-r border-slate-300">Difference</th>
                  <th rowSpan={2} className="px-4 py-4 text-center">Status</th>
                </tr>
                <tr className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-600 border-b border-slate-300">
                  <th className="px-4 py-3 text-right">Interest</th>
                  <th className="px-4 py-3 text-right border-r border-slate-300">TDS</th>
                  <th className="px-4 py-3 text-right bg-sky-50">Interest</th>
                  <th className="px-4 py-3 text-right bg-sky-50 border-r border-slate-300">TDS</th>
                  <th className="px-4 py-3 text-right bg-amber-50">Interest</th>
                  <th className="px-4 py-3 text-right bg-amber-50 border-r border-slate-300">TDS</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr><td colSpan={9} className="px-6 py-16 text-center text-xs uppercase tracking-widest text-slate-400">No reconciliation rows found</td></tr>
                ) : (
                  <>
                    {pageRows.map((row) => (
                      <React.Fragment key={row.id}>
                        <tr className="border-b border-slate-200 hover:bg-slate-50/70 cursor-pointer" onClick={() => setExpandedRowId(expandedRowId === row.id ? null : row.id)}>
                          <td className="px-4 py-4 text-sm font-black text-slate-800 border-r border-slate-200">
                            <span className="inline-flex items-center gap-2">{expandedRowId === row.id ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}{row.tan}</span>
                          </td>
                          <td className="px-4 py-4 text-sm text-slate-700 border-r border-slate-200">{row.institutionName}</td>
                          <td className="px-4 py-4 text-sm text-right tabular-nums text-slate-800">{formatCurrency(row.fdInterest)}</td>
                          <td className="px-4 py-4 text-sm text-right tabular-nums text-red-600 border-r border-slate-200">{formatCurrency(row.fdTds)}</td>
                          <td className="px-4 py-4 text-sm text-right tabular-nums text-slate-800 bg-sky-50">{formatCurrency(row.as26Interest)}</td>
                          <td className="px-4 py-4 text-sm text-right tabular-nums text-red-600 bg-sky-50 border-r border-slate-200">{formatCurrency(row.as26Tds)}</td>
                          <td className="px-4 py-4 text-sm text-right tabular-nums font-bold text-slate-800 bg-amber-50">{formatCurrency(row.differenceInterest)}</td>
                          <td className="px-4 py-4 text-sm text-right tabular-nums font-bold text-red-600 bg-amber-50 border-r border-slate-200">{formatCurrency(row.differenceTds)}</td>
                          <td className="px-4 py-4 text-center"><span className={`px-2 py-1 rounded text-[10px] font-black uppercase tracking-widest ${statusClass(row.status)}`}>{statusLabel[row.status]}</span></td>
                        </tr>
                        {expandedRowId === row.id && (
                          <tr className="bg-slate-50 border-b border-slate-200">
                            <td colSpan={9} className="px-6 py-4">
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                <div>
                                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">FD Register Rows</div>
                                  {(row.fdDetails || []).map((detail, index) => (
                                    <div key={`${detail.fdNumber}-${index}`} className="text-xs text-slate-600 py-1 flex justify-between gap-4">
                                      <span>{detail.fdNumber} - {detail.bankName} - {formatDateDDMMYYYY(detail.calculationDate)}</span>
                                      <span>{formatCurrency(detail.interest)} / {formatCurrency(detail.tds)}</span>
                                    </div>
                                  ))}
                                  {(row.fdDetails || []).length === 0 && <div className="text-xs text-slate-400">No FD Register rows</div>}
                                </div>
                                <div>
                                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">26AS Header Rows</div>
                                  {(row.as26Details || []).map((detail, index) => (
                                    <div key={`${detail.deductorTan}-${index}`} className="text-xs text-slate-600 py-1 flex justify-between gap-4">
                                      <span>{detail.srNo}. {detail.deductorName}</span>
                                      <span>{formatCurrency(detail.interest)} / {formatCurrency(detail.tds)}</span>
                                    </div>
                                  ))}
                                  {(row.as26Details || []).length === 0 && <div className="text-xs text-slate-400">No 26AS rows</div>}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                    <tr className="bg-slate-50 border-t-2 border-slate-300">
                      <td className="px-4 py-4 text-sm font-black text-slate-900">TOTAL</td>
                      <td className="px-4 py-4 border-r border-slate-200" />
                      <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-slate-900">{formatCurrency(response.totals.fdInterest)}</td>
                      <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-red-600 border-r border-slate-200">{formatCurrency(response.totals.fdTds)}</td>
                      <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-slate-900 bg-sky-50">{formatCurrency(response.totals.as26Interest)}</td>
                      <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-red-600 bg-sky-50 border-r border-slate-200">{formatCurrency(response.totals.as26Tds)}</td>
                      <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-slate-900 bg-amber-50">{formatCurrency(response.totals.differenceInterest)}</td>
                      <td className="px-4 py-4 text-sm text-right tabular-nums font-black text-red-600 bg-amber-50 border-r border-slate-200">{formatCurrency(response.totals.differenceTds)}</td>
                      <td className="px-4 py-4" />
                    </tr>
                  </>
                )}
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
            itemLabel="reconciliation rows"
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}
          />
        </div>
      </div>
    </div>
  );
};
