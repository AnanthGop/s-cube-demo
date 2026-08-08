import React, { useMemo, useRef, useState } from "react";
import { ArrowLeft, RefreshCw, XCircle, Save } from "lucide-react";
import { FixedDeposit, InterestScheduleRow } from "./types";
import { formatCurrency, formatDateDDMMYYYY } from "./utils/fdCalculations";
import { applyTdsToSchedule, generatePaymentSchedule } from "./utils/interestEngine";
import { TablePaginationFooter } from "../shared/TablePaginationFooter";

interface Props {
  fd: FixedDeposit;
  schedules: InterestScheduleRow[];
  onUpdateSchedules: (next: InterestScheduleRow[]) => void;
  onOpenClosure: () => void;
  onBack: () => void;
  themeColor?: string;
  tdsRules?: any[];
  fyList?: any[];
}

export const InterestSchedulePage: React.FC<Props> = ({
  fd,
  schedules,
  onUpdateSchedules,
  onOpenClosure,
  onBack,
  themeColor = "brand-600",
  tdsRules = [],
  fyList = [],
}) => {
  const fdLabel = String(fd.fdNumber || "").trim() || "Pending FD Number";
  const [drafts, setDrafts] = useState<Record<number, Partial<InterestScheduleRow>>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const paidInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const receivedInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const saveButtonRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  const sorted = useMemo(
    () => [...schedules].sort((a, b) => a.calculationDate.localeCompare(b.calculationDate)),
    [schedules],
  );

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const pageData = useMemo(
    () => sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [sorted, currentPage, pageSize],
  );
  const pageStart = sorted.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const pageEnd = Math.min(currentPage * pageSize, sorted.length);

  const totalGross = sorted.reduce((s, r) => s + (r.interestEarned || 0), 0);
  const totalPaid = sorted.reduce((s, r) => s + (r.interestPaid || 0), 0);
  const totalTds = sorted.reduce((s, r) => s + (r.tdsAmount || 0), 0);

  const regenerate = () => {
    const generated = generatePaymentSchedule(fd);
    const withTds = applyTdsToSchedule(generated, tdsRules, fyList);
    const baseId = Date.now();
    const withIds = withTds.map((r, idx) => ({ ...r, id: baseId + idx }));
    onUpdateSchedules(withIds);
    setDrafts({});
  };

  const updateDraft = (id: number, patch: Partial<InterestScheduleRow>) => {
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  };

  const previewCalculatedDraft = (id: number) => {
    const rowsWithDrafts = sorted.map((row) => ({
      ...row,
      ...drafts[row.id],
      paymentReceived: drafts[row.id]?.paymentReceived ?? row.paymentReceived,
    }));
    const calculatedRows = applyTdsToSchedule(rowsWithDrafts, tdsRules, fyList);
    const calculatedRow = calculatedRows.find((row) => row.id === id);
    if (!calculatedRow) return;
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        tdsAmount: calculatedRow.tdsAmount,
        netInterest: calculatedRow.netInterest,
      },
    }));
  };

  const saveRow = (id: number) => {
    const patch = drafts[id];
    if (!patch) return;
    const next = sorted.map((r) => {
      if (r.id !== id) return r;
      const interestPaid = patch.interestPaid !== undefined ? patch.interestPaid : r.interestPaid;
      return {
        ...r,
        interestPaid,
        paymentReceived: patch.paymentReceived ?? r.paymentReceived,
      };
    });
    const nextWithTds = applyTdsToSchedule(next, tdsRules, fyList);
    onUpdateSchedules(nextWithTds);
    setDrafts((prev) => {
      const { [id]: _, ...rest } = prev;
      return rest;
    });
  };

  const moveToReceived = (event: React.KeyboardEvent<HTMLInputElement>, rowId: number) => {
    if (event.key !== "Tab" || event.shiftKey) return;
    event.preventDefault();
    previewCalculatedDraft(rowId);
    receivedInputRefs.current[rowId]?.focus();
  };

  const moveToSave = (event: React.KeyboardEvent<HTMLInputElement>, rowId: number) => {
    if (event.key !== "Tab" || event.shiftKey) return;
    event.preventDefault();
    saveButtonRefs.current[rowId]?.focus();
  };

  const moveToNextRow = (event: React.KeyboardEvent<HTMLButtonElement>, rowId: number) => {
    if (event.key !== "Tab" || event.shiftKey) return;
    const currentIndex = pageData.findIndex((row) => row.id === rowId);
    const nextRow = currentIndex >= 0 ? pageData[currentIndex + 1] : undefined;
    if (!nextRow) return;
    event.preventDefault();
    paidInputRefs.current[nextRow.id]?.focus();
  };

  const isClosed = fd.status === "CLOSED" || fd.status === "MATURED";

  return (
    <div className="animate-in fade-in slide-in-from-right-4 duration-500 w-full">
      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className={`bg-${themeColor} px-8 py-6 text-white flex items-center justify-between`}>
          <div>
            <div className="flex items-center gap-3">
              <button onClick={onBack} className="p-2 rounded-lg bg-white/20 hover:bg-white/30 transition">
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h1 className="text-2xl font-black tracking-tight uppercase">Interest Schedule — {fdLabel}</h1>
            </div>
            <p className="text-white/80 text-xs font-medium mt-2">
              {fd.bankName} · Principal {formatCurrency(fd.principalAmount)} @ {fd.rateOfInterest}%
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={regenerate}
              className="px-5 py-2.5 bg-white/20 hover:bg-white/30 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
              <RefreshCw className="w-4 h-4" />
              Regenerate
            </button>
            {!isClosed && (
              <button
                onClick={onOpenClosure}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
                <XCircle className="w-4 h-4" />
                Close FD
              </button>
            )}
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Payment Rows</div>
            <div className="font-black text-slate-800 dark:text-slate-100 mt-1">{sorted.length}</div>
          </div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Gross Interest</div>
            <div className="font-black text-slate-800 dark:text-slate-100 mt-1">{formatCurrency(totalGross)}</div>
          </div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Paid</div>
            <div className="font-black text-slate-800 dark:text-slate-100 mt-1">{formatCurrency(totalPaid)}</div>
          </div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total TDS</div>
            <div className="font-black text-slate-800 dark:text-slate-100 mt-1">{formatCurrency(totalTds)}</div>
          </div>
        </div>

        <div className="p-6">
          <div className="overflow-auto rounded-xl border-2 border-slate-200 dark:border-slate-700 shadow-lg">
            <table className="w-full min-w-max text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-900 text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest border-b-2 border-slate-300 dark:border-slate-700">
                  <th className="px-4 py-4">#</th>
                  <th className="px-4 py-4">Payment Date</th>
                  <th className="px-4 py-4 text-right">Gross Interest</th>
                  <th className="px-4 py-4 text-right">Interest Paid</th>
                  <th className="px-4 py-4 text-right">TDS</th>
                  <th className="px-4 py-4 text-right">Net Interest</th>
                  <th className="px-4 py-4 text-center">Received</th>
                  <th className="px-4 py-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {pageData.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-16 text-center text-xs uppercase tracking-widest text-slate-400">
                      No schedule generated. Click "Regenerate" to build it from FD terms.
                    </td>
                  </tr>
                ) : (
                  pageData.map((row) => {
                    const draft = drafts[row.id] || {};
                    const paid = draft.interestPaid ?? row.interestPaid ?? "";
                    const tds = draft.tdsAmount !== undefined ? draft.tdsAmount : row.tdsAmount ?? "";
                    const netInterest = draft.netInterest !== undefined ? draft.netInterest : row.netInterest;
                    const received = draft.paymentReceived ?? row.paymentReceived;
                    const hasDraft = Object.keys(draft).length > 0;
                    const isLastRow = row.id === sorted[sorted.length - 1]?.id;
                    return (
                      <tr key={row.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900/40">
                        <td className="px-4 py-3 text-xs text-slate-500">{row.dayNumber}</td>
                        <td className="px-4 py-3 text-sm font-bold text-slate-800 dark:text-slate-100">{formatDateDDMMYYYY(row.calculationDate)}</td>
                        <td className="px-4 py-3 text-sm text-right tabular-nums text-slate-700 dark:text-slate-300">{formatCurrency(row.interestEarned)}</td>
                        <td className="px-4 py-3 text-right">
                          <input
                            ref={(element) => {
                              paidInputRefs.current[row.id] = element;
                            }}
                            aria-label={`Interest Paid row ${row.dayNumber}`}
                            value={paid === null ? "" : String(paid)}
                            readOnly={isLastRow}
                            disabled={isLastRow}
                            onChange={(e) => !isLastRow && updateDraft(row.id, { interestPaid: e.target.value === "" ? null : Number(e.target.value.replace(/[^0-9.]/g, "")) })}
                            onBlur={() => !isLastRow && previewCalculatedDraft(row.id)}
                            onKeyDown={(event) => !isLastRow && moveToReceived(event, row.id)}
                            className={`w-28 px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-sm text-right tabular-nums focus:outline-none focus:border-brand-500 ${isLastRow ? "opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-800" : ""}`}
                            placeholder="0.00"
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <input
                            aria-label={`TDS row ${row.dayNumber}`}
                            value={tds === null ? "" : String(tds)}
                            readOnly
                            tabIndex={-1}
                            className="w-24 px-2 py-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-sm text-right tabular-nums text-slate-700 dark:text-slate-300 focus:outline-none"
                            placeholder="0.00"
                          />
                        </td>
                        <td className="px-4 py-3 text-sm text-right tabular-nums text-slate-700 dark:text-slate-300">
                          {netInterest != null ? formatCurrency(netInterest) : "—"}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <input
                            ref={(element) => {
                              receivedInputRefs.current[row.id] = element;
                            }}
                            aria-label={`Received row ${row.dayNumber}`}
                            type="checkbox"
                            checked={!!received}
                            disabled={isLastRow}
                            onChange={(e) => !isLastRow && updateDraft(row.id, { paymentReceived: e.target.checked })}
                            onKeyDown={(event) => !isLastRow && moveToSave(event, row.id)}
                            className={`w-4 h-4 rounded accent-brand-600 transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/35 focus-visible:ring-offset-4 focus-visible:ring-offset-white focus-visible:shadow-lg ${isLastRow ? "opacity-50 cursor-not-allowed" : ""}`}
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          {isLastRow ? (
                            <button
                              onClick={onOpenClosure}
                              disabled={isClosed}
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center gap-1 mx-auto transition ${
                                isClosed ? "bg-slate-200 text-slate-400 cursor-not-allowed" : "bg-amber-500 hover:bg-amber-600 text-white"
                              }`}>
                              <XCircle className="w-3 h-3" />
                              {isClosed ? "Closed" : "Close FD"}
                            </button>
                          ) : (
                            <button
                              ref={(element) => {
                                saveButtonRefs.current[row.id] = element;
                              }}
                              aria-label={`Save row ${row.dayNumber}`}
                              onClick={() => saveRow(row.id)}
                              onKeyDown={(event) => moveToNextRow(event, row.id)}
                              disabled={!hasDraft}
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center gap-1 mx-auto transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/35 focus-visible:ring-offset-2 focus-visible:ring-offset-white focus-visible:shadow-xl ${
                                hasDraft ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-400 cursor-not-allowed"
                              }`}>
                              <Save className="w-3 h-3" />
                              Save
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <TablePaginationFooter
            totalItems={sorted.length}
            pageStartIndex={pageStart}
            pageEndIndex={pageEnd}
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            itemLabel="payment rows"
            onPageChange={setCurrentPage}
            onPageSizeChange={(s) => {
              setPageSize(s);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>
    </div>
  );
};
