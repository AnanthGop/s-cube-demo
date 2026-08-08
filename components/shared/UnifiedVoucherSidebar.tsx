import React from "react";
import { ExternalLink, FileText, Printer, X } from "lucide-react";

export interface UnifiedVoucherJournalRow {
  ledgerName: string;
  journalType: string;
  debitAmount: number;
  creditAmount: number;
  accountCode?: string;
}

export interface UnifiedVoucherFieldItem {
  label: string;
  value: React.ReactNode;
}

export interface UnifiedVoucherReference {
  label: string;
  href?: string;
  meta?: string;
}

export interface UnifiedVoucherAuditStep {
  step: string;
  actor: string;
  timestamp: string;
  status: "COMPLETED" | "PENDING" | "REJECTED";
}

interface UnifiedVoucherSidebarProps {
  isOpen: boolean;
  moduleSource?: string;
  moduleLabel?: string;
  voucherNo: string;
  voucherType: string;
  subtitle?: string;
  statusLabel?: string;
  journalRows: UnifiedVoucherJournalRow[];
  narration: string;
  sourceSnapshotItems: UnifiedVoucherFieldItem[];
  references: UnifiedVoucherReference[];
  auditTimeline: UnifiedVoucherAuditStep[];
  onClose: () => void;
  onPrint?: () => void;
}

const formatMoney = (value: number) => `INR ${Number(value || 0).toLocaleString()}`;

const statusBadgeClassMap: Record<UnifiedVoucherAuditStep["status"], string> = {
  COMPLETED: "bg-emerald-100 text-emerald-700",
  PENDING: "bg-amber-100 text-amber-700",
  REJECTED: "bg-rose-100 text-rose-700",
};

const statusDotClassMap: Record<UnifiedVoucherAuditStep["status"], string> = {
  COMPLETED: "border-emerald-600 bg-emerald-600",
  PENDING: "border-amber-500 bg-white",
  REJECTED: "border-rose-600 bg-rose-600",
};

export const UnifiedVoucherSidebar: React.FC<UnifiedVoucherSidebarProps> = ({
  isOpen,
  moduleSource = "DEFAULT",
  moduleLabel = "",
  voucherNo,
  voucherType,
  subtitle = "",
  statusLabel = "",
  journalRows,
  narration,
  sourceSnapshotItems,
  references,
  auditTimeline,
  onClose,
  onPrint,
}) => {
  if (!isOpen) return null;

  const resolvedModuleLabel =
    String(moduleLabel || "").trim() || String(moduleSource || "Module");
  const totalDebit = journalRows.reduce(
    (sum, row) => sum + Number(row.debitAmount || 0),
    0,
  );
  const totalCredit = journalRows.reduce(
    (sum, row) => sum + Number(row.creditAmount || 0),
    0,
  );

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-slate-900/30"
        onClick={onClose}
      />
      <aside className="fixed right-0 top-0 z-50 flex h-full w-full max-w-[760px] flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="h-1.5 w-full bg-teal-600" />
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-700">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Voucher Details
              </div>
              <div className="mt-1 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-300">
                {resolvedModuleLabel}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {onPrint ? (
                <button
                  onClick={onPrint}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  type="button"
                  aria-label="Print voucher"
                >
                  <Printer className="h-4 w-4" />
                </button>
              ) : null}
              <button
                onClick={onClose}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                aria-label="Close voucher preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-3">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                  {voucherNo}
                </h3>
                {statusLabel ? (
                  <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                    {statusLabel}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
                {voucherType}
                {subtitle ? ` • ${subtitle}` : ""}
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-700">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-[11px] font-black text-white">
                1
              </span>
              <h4 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                Journal Entry
              </h4>
            </div>
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-black uppercase tracking-[0.14em] text-slate-500 dark:border-slate-700 dark:bg-slate-800">
                  <th className="w-[52px] px-4 py-3">#</th>
                  <th className="px-4 py-3">Account Code</th>
                  <th className="px-4 py-3">Account Name</th>
                  <th className="px-4 py-3 text-right">Debit (INR)</th>
                  <th className="px-4 py-3 text-right">Credit (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {journalRows.map((row, index) => (
                  <tr key={`${row.ledgerName}-${index}`}>
                    <td className="px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-100">
                      {index + 1}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500 dark:text-slate-300">
                      {String(row.accountCode || "").trim() || "-"}
                    </td>
                    <td className="px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {row.ledgerName}
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {row.debitAmount > 0 ? formatMoney(row.debitAmount) : "-"}
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {row.creditAmount > 0 ? formatMoney(row.creditAmount) : "-"}
                    </td>
                  </tr>
                ))}
                <tr className="border-t-2 border-slate-200 bg-slate-50/60 dark:border-slate-700 dark:bg-slate-800/60">
                  <td className="px-4 py-3 text-sm font-black text-slate-800 dark:text-slate-100">
                    Total
                  </td>
                  <td />
                  <td />
                  <td className="px-4 py-3 text-right text-sm font-black text-slate-900 dark:text-slate-100">
                    {formatMoney(totalDebit)}
                  </td>
                  <td className="px-4 py-3 text-right text-sm font-black text-slate-900 dark:text-slate-100">
                    {formatMoney(totalCredit)}
                  </td>
                </tr>
              </tbody>
            </table>
            <div className="border-t border-slate-200 px-4 py-3 dark:border-slate-700">
              <div className="text-[11px] font-semibold text-slate-500">
                Narration
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {narration}
              </p>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-700">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-[11px] font-black text-white">
                2
              </span>
              <h4 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                Source Snapshot
              </h4>
            </div>
            <div className="grid grid-cols-1 gap-4 px-4 py-3 sm:grid-cols-2">
              {[0, 1].map((columnIndex) => (
                <div
                  key={`source-column-${columnIndex}`}
                  className={columnIndex === 1 ? "sm:border-l sm:border-slate-200 sm:pl-4 dark:sm:border-slate-700" : ""}
                >
                  {sourceSnapshotItems
                    .filter((_, index) => index % 2 === columnIndex)
                    .map((item) => (
                      <div
                        key={`${item.label}-${columnIndex}`}
                        className="flex items-start justify-between gap-3 border-b border-slate-100 py-1.5 text-sm last:border-b-0 dark:border-slate-800"
                      >
                        <span className="text-slate-500 dark:text-slate-300">
                          {item.label}
                        </span>
                        <span className="text-right font-semibold text-slate-900 dark:text-slate-100">
                          {item.value}
                        </span>
                      </div>
                    ))}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-700">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-[11px] font-black text-white">
                3
              </span>
              <h4 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                References
              </h4>
            </div>
            <div className="space-y-2 px-3 py-3">
              {references.length > 0 ? (
                references.map((reference) => (
                  <div
                    key={reference.label}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700"
                  >
                    <div className="min-w-0">
                      {reference.href ? (
                        <a
                          href={reference.href}
                          target="_blank"
                          rel="noreferrer"
                          className="truncate text-sm font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-300"
                        >
                          {reference.label}
                        </a>
                      ) : (
                        <div className="truncate text-sm font-semibold text-blue-700 dark:text-blue-300">
                          {reference.label}
                        </div>
                      )}
                      {reference.meta ? (
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">
                          {reference.meta}
                        </div>
                      ) : null}
                    </div>
                    <span className="ml-3 shrink-0 text-blue-600 dark:text-blue-300">
                      <ExternalLink className="h-3.5 w-3.5" />
                    </span>
                  </div>
                ))
              ) : (
                <div className="rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-300">
                  No references available.
                </div>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-700">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-[11px] font-black text-white">
                4
              </span>
              <h4 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                Audit Timeline
              </h4>
            </div>
            <div className="space-y-1 px-4 py-2">
              {auditTimeline.map((item, index) => (
                <div
                  key={`${item.step}-${item.actor}-${item.timestamp}`}
                  className="flex items-start justify-between gap-4 rounded-lg px-1 py-2"
                >
                  <div className="flex items-start gap-3">
                    <div className="relative mt-1">
                      <span
                        className={`inline-flex h-3 w-3 rounded-full border-2 ${statusDotClassMap[item.status]}`}
                      />
                      {index < auditTimeline.length - 1 ? (
                        <span className="absolute left-[5px] top-3 h-6 w-px bg-slate-300 dark:bg-slate-700" />
                      ) : null}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.step}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-300">
                        {item.timestamp}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {item.actor}
                    </div>
                    <span
                      className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.08em] ${statusBadgeClassMap[item.status]}`}
                    >
                      {item.status === "COMPLETED"
                        ? "Completed"
                        : item.status === "PENDING"
                          ? "Pending"
                          : "Rejected"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </aside>
    </>
  );
};
