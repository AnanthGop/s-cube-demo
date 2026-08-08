import React, { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, Paperclip, X, XCircle, Eye } from "lucide-react";
import { TableSearchExportBar } from "../shared/TableSearchExportBar";
import { TablePaginationFooter } from "../shared/TablePaginationFooter";
import { exportRowsToExcel, filterRowsByQuery } from "../../services/table/tableTools.js";
import { FDAttachmentRecord, FDAttachmentsPanel } from "./FDAttachmentsPanel";
import {
  FD_APPROVAL_STATUS_LABEL,
  FixedDeposit,
  FREQUENCY_LABEL,
  InterestScheduleRow,
  INTEREST_TYPE_LABEL,
  INVESTMENT_TYPE_LABEL,
  FD_STATUS_LABEL,
} from "./types";
import { calculateFDMetrics, formatCurrency, formatDateDDMMYYYY } from "./utils/fdCalculations";
import { generatePaymentSchedule } from "./utils/interestEngine";
import { API_BASE_URL } from "../../shared/apiBase";

interface UserRecord {
  name?: string;
  email?: string;
  role?: string;
}

interface Props {
  fds: FixedDeposit[];
  schedules: InterestScheduleRow[];
  currentUser: string;
  currentUserRole: string;
  companyHeaders?: Record<string, string>;
  onUpdateFds: (next: FixedDeposit[]) => void;
  onUpdateSchedules: (next: InterestScheduleRow[]) => void;
  onBackToFDMaster?: () => void;
  themeColor?: string;
}

export const isInvestmentCheckerRole = (role: string | undefined): boolean => {
  const normalized = String(role || "").trim().toLowerCase();
  return normalized === "checker" || normalized === "investment checker" || normalized === "approver" || normalized === "admin";
};

export const hasTemporaryFdApprovalAccess = (currentUser: string, role: string | undefined): boolean =>
  String(currentUser || "").trim().length > 0 && isInvestmentCheckerRole(role);

export const resolveInvestmentUserRole = (currentUser: string, users: UserRecord[]): string => {
  const normalizedUser = String(currentUser || "").trim().toLowerCase();
  const matched = users.find((record) => {
    const name = String(record.name || "").trim().toLowerCase();
    const email = String(record.email || "").trim().toLowerCase();
    return normalizedUser !== "" && (name === normalizedUser || email === normalizedUser);
  });
  return String(matched?.role || "").trim();
};

const normalizeUser = (value: string | undefined): string =>
  String(value || "").trim().toLowerCase();

const pendingApproval = (fd: FixedDeposit): boolean =>
  fd.approvalStatus === "PENDING_APPROVAL";

const rekeyGeneratedSchedule = (
  rows: InterestScheduleRow[],
  existingSchedules: InterestScheduleRow[],
): InterestScheduleRow[] => {
  const maxId = existingSchedules.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0);
  return rows.map((row, index) => ({ ...row, id: maxId + index + 1 }));
};

export const ApproveFDsPage: React.FC<Props> = ({
  fds,
  schedules,
  currentUser,
  currentUserRole,
  companyHeaders = {},
  onUpdateFds,
  onUpdateSchedules,
  onBackToFDMaster,
  themeColor = "brand-600",
}) => {
  const [remarksByFd, setRemarksByFd] = useState<Record<number, string>>({});
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [attachmentsModalFdId, setAttachmentsModalFdId] = useState<number | null>(null);
  const [modalAttachments, setModalAttachments] = useState<FDAttachmentRecord[]>([]);
  const [viewingFdId, setViewingFdId] = useState<number | null>(null);

  const viewingFd = useMemo(() => fds.find((f) => f.id === viewingFdId) || null, [fds, viewingFdId]);
  const canCheck = hasTemporaryFdApprovalAccess(currentUser, currentUserRole);
  const pendingFds = useMemo(() => fds.filter(pendingApproval), [fds]);
  const filteredFds = useMemo(
    () =>
      filterRowsByQuery(pendingFds, search, (fd: FixedDeposit) => [
        fd.fdNumber || "Pending",
        fd.bankName,
        fd.bankBranch,
        fd.makerBy || "System",
        fd.startDate,
        fd.endDate,
        fd.principalAmount,
        fd.rateOfInterest,
      ]),
    [pendingFds, search],
  );
  const totalPages = Math.max(1, Math.ceil(filteredFds.length / pageSize));
  const pageRows = useMemo(
    () => filteredFds.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filteredFds, currentPage, pageSize],
  );
  const pageStart = filteredFds.length === 0 ? 0 : (currentPage - 1) * pageSize;
  const pageEnd = Math.min(currentPage * pageSize, filteredFds.length);

  const updateRemarks = (fdId: number, remarks: string) => {
    setRemarksByFd((previous) => ({ ...previous, [fdId]: remarks }));
  };

  const approve = (fd: FixedDeposit) => {
    if (!canCheck || normalizeUser(fd.makerBy) === normalizeUser(currentUser)) return;
    const now = new Date().toISOString();
    const approvedFd: FixedDeposit = {
      ...fd,
      approvalStatus: "APPROVED",
      checkerBy: currentUser,
      checkerAt: now,
      checkerRemarks: remarksByFd[fd.id]?.trim() || undefined,
      updatedAt: now,
    };
    const nextFds = fds.map((row) => (row.id === fd.id ? approvedFd : row));
    const generated = rekeyGeneratedSchedule(generatePaymentSchedule(approvedFd), schedules);
    onUpdateFds(nextFds);
    onUpdateSchedules([...schedules.filter((row) => row.fdId !== fd.id), ...generated]);
  };

  const [dialog, setDialog] = useState<{ title: string; message: string } | null>(null);

  const reject = (fd: FixedDeposit) => {
    if (!canCheck || normalizeUser(fd.makerBy) === normalizeUser(currentUser)) return;
    const remarks = remarksByFd[fd.id]?.trim() || "";
    if (!remarks) {
      setDialog({ title: "Remarks Required", message: "Please provide remarks to explain why this FD is being rejected." });
      return;
    }
    const now = new Date().toISOString();
    onUpdateFds(
      fds.map((row) =>
        row.id === fd.id
          ? {
              ...row,
              approvalStatus: "REJECTED",
              checkerBy: currentUser,
              checkerAt: now,
              checkerRemarks: remarks,
              updatedAt: now,
            }
          : row,
      ),
    );
  };

  const openAttachmentsModal = async (fd: FixedDeposit) => {
    setAttachmentsModalFdId(fd.id);
    try {
      const response = await fetch(`${API_BASE_URL}/investments/attachments?context=FD_MASTER`, {
        headers: companyHeaders,
      });
      if (!response.ok) throw new Error("Failed to load attachments.");
      const rows = await response.json();
      setModalAttachments((Array.isArray(rows) ? rows : []).filter(r => (fd.attachmentIds || []).includes(r.id)));
    } catch {
      setModalAttachments([]);
    }
  };

  const closeAttachmentsModal = () => {
    setAttachmentsModalFdId(null);
    setModalAttachments([]);
  };

  const handleModalAttachmentsChange = (attachments: FDAttachmentRecord[]) => {
    setModalAttachments(attachments);
    if (attachmentsModalFdId != null) {
      onUpdateFds(fds.map(f => f.id === attachmentsModalFdId ? { ...f, attachmentIds: attachments.map(a => a.id) } : f));
    }
  };

  const downloadTable = () => {
    exportRowsToExcel({
      rows: filteredFds,
      columns: [
        { header: "FD Number", value: (fd: FixedDeposit) => fd.fdNumber || "Pending" },
        { header: "Bank / Issuer", value: "bankName" },
        { header: "Maker", value: (fd: FixedDeposit) => fd.makerBy || "System" },
        { header: "Maker Date", value: (fd: FixedDeposit) => formatDateDDMMYYYY(fd.makerAt || "") },
        { header: "Principal", value: (fd: FixedDeposit) => formatCurrency(fd.principalAmount) },
        { header: "Rate", value: (fd: FixedDeposit) => `${fd.rateOfInterest.toFixed(2)}%` },
        { header: "Terms", value: (fd: FixedDeposit) => `${INTEREST_TYPE_LABEL[fd.interestType]} / ${FREQUENCY_LABEL[fd.frequency]}` },
        { header: "Dates", value: (fd: FixedDeposit) => `${formatDateDDMMYYYY(fd.startDate)} to ${formatDateDDMMYYYY(fd.endDate)}` },
        { header: "Maturity Value", value: (fd: FixedDeposit) => formatCurrency(calculateFDMetrics(fd).maturityAmount) },
      ],
      fileName: "approve-fds.xlsx",
      sheetName: "Approve FDs",
    });
  };

  return (
    <div className="animate-in fade-in slide-in-from-left-4 duration-500 w-[80vw] max-w-none relative left-1/2 -translate-x-1/2">
      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className={`bg-${themeColor} px-8 py-6 text-white`}>
          <div className="flex items-center gap-3">
            {onBackToFDMaster && (
              <button
                type="button"
                onClick={onBackToFDMaster}
                aria-label="Back to FD Master"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12 text-white ring-1 ring-white/20 transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/70"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <h1 className="text-2xl font-black tracking-tight uppercase">Approve Investments</h1>
          </div>
          <p className="text-white/80 text-xs font-medium mt-1">Approve or reject fixed deposits submitted from FD Master.</p>
        </div>

        <div className="p-6 space-y-4">
          {!canCheck && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
              Current user role cannot approve or reject FDs.
            </div>
          )}

          <TableSearchExportBar
            searchValue={search}
            onSearchChange={(value) => {
              setSearch(value);
              setCurrentPage(1);
            }}
            onExport={downloadTable}
            searchPlaceholder="Search FD number, bank, maker, terms..."
            exportLabel="Download to Excel"
          />

          <div className="overflow-auto rounded-xl border-2 border-slate-200 dark:border-slate-700 shadow-lg">
            <table className="w-full min-w-[1180px] text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-900 text-[9px] font-black text-slate-500 uppercase tracking-widest border-b-2 border-slate-300 dark:border-slate-700">
                  <th className="px-3 py-4">FD Number</th>
                  <th className="px-3 py-4">Bank / Issuer</th>
                  <th className="px-3 py-4">Maker</th>
                  <th className="px-3 py-4">Maker Date</th>
                  <th className="px-3 py-4 text-right">Principal</th>
                  <th className="px-3 py-4 text-right">Rate</th>
                  <th className="px-3 py-4">Terms</th>
                  <th className="px-3 py-4">Dates</th>
                  <th className="px-3 py-4 text-right">Maturity Value</th>
                  <th className="px-3 py-4 text-center">Attachments</th>
                  <th className="px-3 py-4">Remarks</th>
                  <th className="px-3 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="px-6 py-16 text-center text-xs uppercase tracking-widest text-slate-400">
                      {pendingFds.length === 0 ? "No FDs pending approval." : "No matching records."}
                    </td>
                  </tr>
                ) : (
                  pageRows.map((fd) => {
                    const metrics = calculateFDMetrics(fd);
                    const isOwnFd = normalizeUser(fd.makerBy) === normalizeUser(currentUser);
                    const disabled = !canCheck || isOwnFd;
                    return (
                      <tr key={fd.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900/40">
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{fd.fdNumber || "Pending"}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{fd.bankName}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{fd.makerBy || "System"}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{formatDateDDMMYYYY(fd.makerAt || "")}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-right tabular-nums text-slate-700 dark:text-slate-300">{formatCurrency(fd.principalAmount)}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-right tabular-nums text-slate-700 dark:text-slate-300">{fd.rateOfInterest.toFixed(2)}%</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{INTEREST_TYPE_LABEL[fd.interestType]} / {FREQUENCY_LABEL[fd.frequency]}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300">{formatDateDDMMYYYY(fd.startDate)} to {formatDateDDMMYYYY(fd.endDate)}</td>
                        <td className="px-3 py-3 text-[13px] font-medium text-right tabular-nums text-slate-700 dark:text-slate-300">{formatCurrency(metrics.maturityAmount)}</td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => openAttachmentsModal(fd)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            {(fd.attachmentIds || []).length > 0 ? (fd.attachmentIds || []).length : "Add"}
                          </button>
                        </td>
                        <td className="px-3 py-3">
                          <label htmlFor={`fd-remarks-${fd.id}`} className="sr-only">Remarks for {fd.fdNumber || `FD ${fd.id}`}</label>
                          <input
                            id={`fd-remarks-${fd.id}`}
                            value={remarksByFd[fd.id] || ""}
                            onChange={(event) => updateRemarks(fd.id, event.target.value)}
                            className="w-56 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900"
                            placeholder="Checker remarks"
                          />
                        </td>
                        <td className="px-3 py-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              aria-label={`View ${fd.fdNumber || `FD ${fd.id}`}`}
                              onClick={() => setViewingFdId(fd.id)}
                              className="p-2 rounded-lg text-brand-600 hover:bg-brand-500/10"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Approve ${fd.fdNumber || `FD ${fd.id}`}`}
                              disabled={disabled}
                              onClick={() => approve(fd)}
                              className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Reject ${fd.fdNumber || `FD ${fd.id}`}`}
                              disabled={disabled}
                              onClick={() => reject(fd)}
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="mt-1 text-[10px] font-black uppercase tracking-widest text-slate-400">
                            {isOwnFd ? "Maker cannot approve own FD" : FD_APPROVAL_STATUS_LABEL.PENDING_APPROVAL}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <TablePaginationFooter
            totalItems={filteredFds.length}
            pageStartIndex={pageStart}
            pageEndIndex={pageEnd}
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            itemLabel="pending FDs"
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      {attachmentsModalFdId != null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 px-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="attachments-dialog-title"
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
              <h3 id="attachments-dialog-title" className="text-base font-black uppercase tracking-tight text-slate-900 dark:text-slate-100">
                FD Attachments
              </h3>
              <button
                type="button"
                onClick={closeAttachmentsModal}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6">
              <FDAttachmentsPanel
                attachments={modalAttachments}
                context="FD_MASTER"
                title="Attachments"
                uploadLabel="Upload FD attachments"
                companyHeaders={companyHeaders}
                onChange={handleModalAttachmentsChange}
              />
            </div>
            <div className="flex justify-end gap-3 bg-slate-50 px-6 py-4 dark:bg-slate-800/50">
              <button
                type="button"
                onClick={closeAttachmentsModal}
                className="rounded-xl bg-slate-900 px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-white shadow-lg transition hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {viewingFd != null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 px-4 backdrop-blur-sm py-8">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="view-dialog-title"
            className="w-full max-w-5xl max-h-full overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-white dark:bg-slate-900 dark:border-slate-800">
              <div>
                <h3 id="view-dialog-title" className="text-xl font-black uppercase tracking-tight text-slate-900 dark:text-slate-100">
                  Investment Details
                </h3>
                <p className="text-slate-500 text-xs font-semibold mt-1">Read-only view</p>
              </div>
              <button
                type="button"
                onClick={() => setViewingFdId(null)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">FD Number</label>
                  <input value={viewingFd.fdNumber || "Pending"} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300" />
                </div>
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Investment Type</label>
                  <input value={INVESTMENT_TYPE_LABEL[viewingFd.investmentType] || viewingFd.investmentType} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300" />
                </div>
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Fund Type</label>
                  <input value={viewingFd.fundType || "—"} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300" />
                </div>
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Bank / Issuer Name</label>
                  <input value={viewingFd.bankName} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300" />
                </div>
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Branch</label>
                  <input value={viewingFd.bankBranch} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300" />
                </div>
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Bank TAN</label>
                  <input value={viewingFd.bankTAN || "—"} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300" />
                </div>
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Start Date</label>
                  <input value={formatDateDDMMYYYY(viewingFd.startDate)} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300" />
                </div>
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">End Date</label>
                  <input value={formatDateDDMMYYYY(viewingFd.endDate)} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300" />
                </div>
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Principal Amount (₹)</label>
                  <input value={formatCurrency(viewingFd.principalAmount)} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300 tabular-nums" />
                </div>
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Rate of Interest (%)</label>
                  <input value={viewingFd.rateOfInterest.toFixed(2)} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300 tabular-nums" />
                </div>
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Interest Type</label>
                  <input value={INTEREST_TYPE_LABEL[viewingFd.interestType] || viewingFd.interestType} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300" />
                </div>
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Frequency</label>
                  <input value={FREQUENCY_LABEL[viewingFd.frequency] || viewingFd.frequency} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300" />
                </div>
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Maturity Amount (₹)</label>
                  <input value={formatCurrency(calculateFDMetrics(viewingFd).maturityAmount)} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300 tabular-nums" />
                </div>
                <div>
                  <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Status</label>
                  <input value={FD_STATUS_LABEL[viewingFd.status] || viewingFd.status} readOnly className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-medium text-slate-700 dark:text-slate-300" />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-700 dark:bg-slate-800/50 sticky bottom-0 z-10">
              <button
                type="button"
                onClick={() => setViewingFdId(null)}
                className="rounded-xl bg-slate-900 px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-white shadow-lg transition hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {dialog != null && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/45 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-black uppercase tracking-tight text-slate-900 dark:text-slate-100">{dialog.title}</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{dialog.message}</p>
            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setDialog(null)}
                className="rounded-xl bg-slate-900 px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 transition"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
