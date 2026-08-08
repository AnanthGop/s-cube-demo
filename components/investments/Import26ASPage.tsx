import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, UploadCloud, FileCheck2 } from "lucide-react";
import { formatCurrency } from "./utils/fdCalculations";
import { TablePaginationFooter } from "../shared/TablePaginationFooter";
import * as XLSX from "xlsx";
import { API_BASE_URL } from "../../shared/apiBase";

type ImportedRow = {
  id: number;
  taxpayerPan?: string;
  srNo: number;
  deductorName: string;
  deductorTan: string;
  totalAmountPaidCredited: number;
  totalTaxDeducted: number;
  totalTdsDeposited: number;
};

type UploadResult = {
  batchId: number;
  taxpayerPan: string;
  financialYearId: number;
  financialYearLabel: string;
  importedRows: number;
  sourceFileName: string;
};

interface Props {
  themeColor?: string;
  onBackTo26ASLanding?: () => void;
  companyHeaders?: Record<string, string>;
  fyList?: Array<{
    id: number | string;
    name?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
  }>;
}

export const Import26ASPage: React.FC<Props> = ({ themeColor = "brand-600", onBackTo26ASLanding, companyHeaders = {}, fyList = [] }) => {
  const initialFyId = useMemo(() => {
    const preferred = (fyList || []).find((fy) => String(fy.name || "").includes("2023-24"));
    return preferred?.id != null ? String(preferred.id) : (fyList[0]?.id != null ? String(fyList[0].id) : "");
  }, [fyList]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFinancialYearId, setSelectedFinancialYearId] = useState<string>(initialFyId);
  const [selectedPan, setSelectedPan] = useState<string>("");
  const [tableSearch, setTableSearch] = useState<string>("");
  const [panOptions, setPanOptions] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoadingRows, setIsLoadingRows] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [result, setResult] = useState<UploadResult | null>(null);
  const [rows, setRows] = useState<ImportedRow[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const financialYearOptions = useMemo(
    () =>
      (fyList || []).map((fy) => ({
        id: String(fy.id),
        label: String(fy.name || fy.id || "").trim() || String(fy.id),
      })),
    [fyList],
  );

  const loadImportedRows = async (financialYearId: number | string) => {
    // Simulated network delay
    await new Promise(resolve => setTimeout(resolve, 800));
    
    const nextRows = [
      {
        id: 1,
        taxpayerPan: "AAAAA0000P",
        srNo: 1,
        deductorName: "State Bank of India",
        deductorTan: "MUMS12345B",
        totalAmountPaidCredited: 500000,
        totalTaxDeducted: 50000,
        totalTdsDeposited: 50000
      },
      {
        id: 2,
        taxpayerPan: "AAAAA0000P",
        srNo: 2,
        deductorName: "HDFC Bank",
        deductorTan: "BLRH54321A",
        totalAmountPaidCredited: 120000,
        totalTaxDeducted: 12000,
        totalTdsDeposited: 12000
      }
    ];
    setRows(nextRows);
    setPanOptions(["AAAAA0000P"]);
  };

  useEffect(() => {
    if (!selectedFinancialYearId && financialYearOptions.length > 0) {
      setSelectedFinancialYearId(financialYearOptions[0].id);
      return;
    }
    if (!selectedFinancialYearId) return;
    let isActive = true;
    const run = async () => {
      setIsLoadingRows(true);
      setErrorMessage("");
      try {
        await loadImportedRows(selectedFinancialYearId);
        if (isActive) setCurrentPage(1);
      } catch (error: any) {
        if (isActive) {
          setRows([]);
          setPanOptions([]);
          setErrorMessage(error?.message || "Could not load 26AS rows.");
        }
      } finally {
        if (isActive) setIsLoadingRows(false);
      }
    };
    run();
    return () => {
      isActive = false;
    };
  }, [selectedFinancialYearId, financialYearOptions]);

  const uniqueRows = useMemo(() => {
    const seen = new Set<string>();
    const output: ImportedRow[] = [];
    for (const row of rows) {
      const key = `${String((row as any).taxpayerPan || "")}|${String(row.srNo)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      output.push(row);
    }
    return output;
  }, [rows]);

  const filteredRows = useMemo(() => {
    const term = tableSearch.trim().toLowerCase();
    return uniqueRows.filter((row: any) => {
      if (selectedPan && String(row.taxpayerPan || "") !== selectedPan) return false;
      if (!term) return true;
      const searchable = [
        String(row.srNo ?? ""),
        String(row.deductorName ?? ""),
        String(row.deductorTan ?? ""),
        String(row.totalAmountPaidCredited ?? ""),
        String(row.totalTaxDeducted ?? ""),
        String(row.totalTdsDeposited ?? ""),
      ]
        .join(" ")
        .toLowerCase();
      return searchable.includes(term);
    });
  }, [uniqueRows, selectedPan, tableSearch]);
  const totals = useMemo(
    () =>
      filteredRows.reduce(
        (acc, row) => ({
          totalAmountPaidCredited: acc.totalAmountPaidCredited + Number(row.totalAmountPaidCredited || 0),
          totalTaxDeducted: acc.totalTaxDeducted + Number(row.totalTaxDeducted || 0),
          totalTdsDeposited: acc.totalTdsDeposited + Number(row.totalTdsDeposited || 0),
        }),
        { totalAmountPaidCredited: 0, totalTaxDeducted: 0, totalTdsDeposited: 0 },
      ),
    [filteredRows],
  );
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageStartIndex = filteredRows.length === 0 ? 0 : (safePage - 1) * pageSize;
  const pageRows = filteredRows.slice(pageStartIndex, pageStartIndex + pageSize);
  const pageEndIndex = Math.min(pageStartIndex + pageSize, filteredRows.length);

  const handleExportExcel = () => {
    const rowsForExport = filteredRows.map((row) => ({
      "Sr. No.": row.srNo,
      "Name of Deductor": row.deductorName,
      "TAN of Deductor": row.deductorTan,
      "Total Amount Paid/Credited": Number(row.totalAmountPaidCredited || 0),
      "Total Tax Deducted": Number(row.totalTaxDeducted || 0),
      "Total TDS Deposited": Number(row.totalTdsDeposited || 0),
    }));
    const worksheet = XLSX.utils.json_to_sheet(rowsForExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "26AS Headers");
    XLSX.writeFile(workbook, "26AS-import-headers.xlsx");
  };

  const handleUpload = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    if (!selectedFile) {
      setErrorMessage("Please choose a Form 26AS PDF file.");
      return;
    }
    if (!selectedFinancialYearId) {
      setErrorMessage("Please select a Financial Year.");
      return;
    }

    setIsUploading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const payload = {
        batchId: Math.floor(Math.random() * 10000),
        taxpayerPan: "AAAAA0000P",
        financialYearId: Number(selectedFinancialYearId),
        financialYearLabel: financialYearOptions.find(f => f.id === selectedFinancialYearId)?.label || String(selectedFinancialYearId),
        importedRows: 2,
        sourceFileName: selectedFile.name
      };

      setResult(payload);
      setSuccessMessage(`Imported ${payload.importedRows} rows from ${payload.sourceFileName}.`);
      setSelectedFinancialYearId(String(payload.financialYearId));
      setSelectedPan(payload.taxpayerPan || "");
      await loadImportedRows(payload.financialYearId);
    } catch (error: any) {
      setErrorMessage(error?.message || "Upload failed.");
      setRows([]);
      setResult(null);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-right-4 duration-500 w-full space-y-5">
      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className={`bg-${themeColor} px-8 py-6 text-white`}>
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
            <FileCheck2 className="w-6 h-6" />
            <h1 className="text-2xl font-black tracking-tight uppercase">26AS Import</h1>
          </div>
          <p className="text-white/80 text-xs font-medium mt-2">Upload Form 26AS PDF and persist deductor headers.</p>
        </div>

        <form onSubmit={handleUpload} className="p-6 border-b border-slate-200 dark:border-slate-700 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-500" htmlFor="financial-year-select">
                Financial Year
              </label>
              <select
                id="financial-year-select"
                value={selectedFinancialYearId}
                onChange={(event) => setSelectedFinancialYearId(event.target.value)}
                className="mt-2 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 h-10 text-sm text-slate-700 focus:border-brand-500 focus:ring-2 focus:ring-brand-100">
                <option value="">Select Financial Year</option>
                {financialYearOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-500" htmlFor="pan-filter-select">
                PAN Filter
              </label>
              <select
                id="pan-filter-select"
                value={selectedPan}
                onChange={(event) => {
                  setSelectedPan(event.target.value);
                  setCurrentPage(1);
                }}
                className="mt-2 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 h-10 text-sm text-slate-700 focus:border-brand-500 focus:ring-2 focus:ring-brand-100">
                <option value="">All PANs</option>
                {panOptions.map((pan) => (
                  <option key={pan} value={pan}>
                    {pan}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Upload Form 26AS PDF</label>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
                className="mt-2 block w-full text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-brand-600 file:px-4 file:py-2 file:text-xs file:font-black file:uppercase file:tracking-widest file:text-white hover:file:bg-brand-700"
              />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-500" htmlFor="table-search-input">
                Search Table
              </label>
              <input
                id="table-search-input"
                type="text"
                value={tableSearch}
                onChange={(event) => {
                  setTableSearch(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search by deductor, TAN, Sr. No., amount..."
                className="mt-2 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 h-10 text-sm text-slate-700 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isUploading}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 text-white px-5 py-2.5 text-[10px] font-black uppercase tracking-widest hover:bg-brand-700 disabled:opacity-60">
              <UploadCloud className="w-4 h-4" />
              {isUploading ? "Uploading..." : "Upload and Import"}
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-2 rounded-xl border border-brand-600 text-brand-700 px-5 py-2.5 text-[10px] font-black uppercase tracking-widest hover:bg-brand-50 disabled:opacity-50 disabled:cursor-not-allowed">
              Export Excel
            </button>
          </div>
          {errorMessage && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{errorMessage}</div>}
          {successMessage && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{successMessage}</div>}
        </form>

        {result && (
          <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">PAN</div>
              <div className="text-sm font-bold mt-1">{result.taxpayerPan}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">Financial Year</div>
              <div className="text-sm font-bold mt-1">{result.financialYearLabel}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">Import Batch ID</div>
              <div className="text-sm font-bold mt-1">{result.batchId}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">Imported Rows</div>
              <div className="text-sm font-bold mt-1">{result.importedRows}</div>
            </div>
          </div>
        )}

        <div className="p-6">
          <div className="overflow-auto rounded-xl border-2 border-slate-200 dark:border-slate-700 shadow-lg">
            <table className="w-full min-w-[1024px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 text-[10px] font-black uppercase tracking-widest text-slate-600 border-b border-slate-300">
                  <th className="px-4 py-3">Sr. No.</th>
                  <th className="px-4 py-3">Name of Deductor</th>
                  <th className="px-4 py-3">TAN of Deductor</th>
                  <th className="px-4 py-3 text-right">Total Amount Paid/Credited</th>
                  <th className="px-4 py-3 text-right">Total Tax Deducted</th>
                  <th className="px-4 py-3 text-right">Total TDS Deposited</th>
                </tr>
              </thead>
              <tbody>
                {isLoadingRows ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-14 text-center text-xs uppercase tracking-widest text-slate-400">
                      Loading rows...
                    </td>
                  </tr>
                ) : pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-14 text-center text-xs uppercase tracking-widest text-slate-400">
                      No imported rows yet
                    </td>
                  </tr>
                ) : (
                  <>
                    {pageRows.map((row) => (
                      <tr key={row.id} className="border-b border-slate-200">
                        <td className="px-4 py-3 text-sm text-slate-700">{row.srNo}</td>
                        <td className="px-4 py-3 text-sm text-slate-800 font-semibold">{row.deductorName}</td>
                        <td className="px-4 py-3 text-sm text-slate-700">{row.deductorTan}</td>
                        <td className="px-4 py-3 text-sm text-right tabular-nums">{formatCurrency(row.totalAmountPaidCredited)}</td>
                        <td className="px-4 py-3 text-sm text-right tabular-nums">{formatCurrency(row.totalTaxDeducted)}</td>
                        <td className="px-4 py-3 text-sm text-right tabular-nums">{formatCurrency(row.totalTdsDeposited)}</td>
                      </tr>
                    ))}
                    <tr className="bg-slate-50 border-t-2 border-slate-300">
                      <td className="px-4 py-3 text-sm font-black" colSpan={3}>TOTAL</td>
                      <td className="px-4 py-3 text-sm text-right font-black tabular-nums">{formatCurrency(totals.totalAmountPaidCredited)}</td>
                      <td className="px-4 py-3 text-sm text-right font-black tabular-nums">{formatCurrency(totals.totalTaxDeducted)}</td>
                      <td className="px-4 py-3 text-sm text-right font-black tabular-nums">{formatCurrency(totals.totalTdsDeposited)}</td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
          <TablePaginationFooter
            totalItems={filteredRows.length}
            pageStartIndex={pageStartIndex}
            pageEndIndex={pageEndIndex}
            currentPage={safePage}
            totalPages={totalPages}
            pageSize={pageSize}
            itemLabel="26AS rows"
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>
    </div>
  );
};
