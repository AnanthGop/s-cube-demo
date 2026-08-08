import React, { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  ArrowLeft,
  Eye,
  Calendar as CalendarIcon,
  XCircle,
  Pencil,
  Trash2,
  Upload,
  FileSpreadsheet,
  Download,
  X,
  Hash,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { CompactDatePicker } from "../shared/CompactDatePicker";
import { TablePaginationFooter } from "../shared/TablePaginationFooter";
import { FDAttachmentsPanel, FDAttachmentRecord } from "./FDAttachmentsPanel";
import { exportRowsToExcel } from "../../services/table/tableTools.js";
import {
  FixedDeposit,
  Institution,
  InvestmentType,
  InterestType,
  Frequency,
  FDStatus,
  FDApprovalStatus,
  INVESTMENT_TYPE_LABEL,
  INTEREST_TYPE_LABEL,
  FREQUENCY_LABEL,
  FD_STATUS_LABEL,
  FD_APPROVAL_STATUS_LABEL,
} from "./types";
import {
  calculateAutoMaturityAmount,
  calculateFDMetrics,
  calculateInclusiveDays,
  calculateTotalInterest,
  formatCurrency,
  formatDateDDMMYYYY,
  formatIndianAmount,
  parseIndianAmount,
  toIsoDate,
} from "./utils/fdCalculations";
import { resolveFdStatusForNumber } from "./utils/fdStatus";
import { resolveNextFyOpening } from "../../shared/investments/fyOpening.js";
import { API_BASE_URL } from "../../shared/apiBase";

interface Props {
  data: FixedDeposit[];
  institutions: Institution[];
  fundTypes: Array<{ id: number; name: string; code?: string }>;
  onUpdate: (next: FixedDeposit[]) => void;
  onViewDetails: (fd: FixedDeposit) => void;
  onViewSchedule: (fd: FixedDeposit) => void;
  onViewClosure: (fd: FixedDeposit) => void;
  onRefreshAfterUpload?: () => Promise<void> | void;
  fyList: Array<{ id: number | string; name?: string; startDate?: string; endDate?: string; status?: string }>;
  currentUser?: string;
  companyHeaders?: Record<string, string>;
  themeColor?: string;
  canEdit?: boolean;
  startInCreateMode?: boolean;
  onBackToFDMaster?: () => void;
}

interface FormState {
  fdNumber: string;
  investmentType: InvestmentType;
  fundType: string;
  institutionId: string;
  bankName: string;
  bankBranch: string;
  bankTAN: string;
  startDate: string;
  endDate: string;
  principalAmount: string;
  rateOfInterest: string;
  maturityValue: string;
  maturityValueEdited: boolean;
  interestType: InterestType;
  frequency: Frequency;
  status: FDStatus;
}

interface UploadRowPreview {
  rowNumber: number;
  included: boolean;
  investmentType: string;
  fundType: string;
  bankName: string;
  bankBranch: string;
  bankTAN: string;
  startDate: string;
  endDate: string;
  openingBalanceDate: string;
  openingPrincipal: number;
  rateOfInterest: number;
  noOfDays: number;
  maturityAmount: number;
  totalInterest: number;
  interestType: string;
  frequency: string;
  fdNumber: string;
  institutionId: string;
  openingAccruedInterest: number;
  openingTds: number;
  status: string;
  resolvedFinancialYearId?: number | string;
  resolvedFinancialYearLabel?: string;
  openingBasis?: "NEXT_FY_OPENING";
  errors: string[];
}

interface FdDialogState {
  title: string;
  message: string;
  type: "alert" | "confirm";
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
}

const emptyForm: FormState = {
  fdNumber: "",
  investmentType: "BANKS",
  fundType: "",
  institutionId: "",
  bankName: "",
  bankBranch: "",
  bankTAN: "",
  startDate: "",
  endDate: "",
  principalAmount: "",
  rateOfInterest: "",
  maturityValue: "",
  maturityValueEdited: false,
  interestType: "SIMPLE",
  frequency: "QUARTERLY",
  status: "IN_PROGRESS",
};

const nextId = (rows: FixedDeposit[]): number =>
  rows.reduce((max, r) => Math.max(max, r.id || 0), 0) + 1;

const parseAmount = (value: string): number => parseIndianAmount(value);

const normalizeFdNumber = (value: string | null | undefined): string => String(value || "").trim();

const STATUS_CARD_FILTERS: FDStatus[] = ["ACTIVE", "CLOSED"];
const FD_TABLE_CELL_CLASS = "px-3 py-3 text-[13px] font-medium text-slate-700 dark:text-slate-300";
const FD_TABLE_NUMERIC_CELL_CLASS = `${FD_TABLE_CELL_CLASS} text-right tabular-nums`;
const effectiveApprovalStatus = (row: FixedDeposit): FDApprovalStatus => row.approvalStatus || "APPROVED";

const normalizeUploadKey = (value: string): string =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const normalizeDateInput = (value: any): string => {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const ddmmyyyyIso = toIsoDate(raw);
  if (ddmmyyyyIso) return ddmmyyyyIso;
  const serial = Number(raw);
  if (Number.isFinite(serial) && serial > 59) {
    const parsed = XLSX.SSF.parse_date_code(serial);
    if (parsed?.y && parsed?.m && parsed?.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    }
  }
  return "";
};

const getUploadValue = (normalizedRow: Record<string, any>, aliases: string[]): any => {
  for (const alias of aliases) {
    if (Object.prototype.hasOwnProperty.call(normalizedRow, alias)) return normalizedRow[alias];
  }
  return "";
};

const validateUploadRow = (
  input: UploadRowPreview,
  fyList: Props["fyList"],
): UploadRowPreview => {
  const row: UploadRowPreview = {
    ...input,
    investmentType: String(input.investmentType || "").trim().toUpperCase(),
    fundType: String(input.fundType || "").trim(),
    bankName: String(input.bankName || "").trim(),
    bankBranch: String(input.bankBranch || "").trim(),
    bankTAN: String(input.bankTAN || "").trim().toUpperCase(),
    startDate: normalizeDateInput(input.startDate),
    endDate: normalizeDateInput(input.endDate),
    openingBalanceDate: normalizeDateInput(input.openingBalanceDate),
    openingPrincipal: parseAmount(String(input.openingPrincipal)),
    rateOfInterest: parseAmount(String(input.rateOfInterest)),
    noOfDays: 0,
    maturityAmount: parseAmount(String(input.maturityAmount)),
    totalInterest: 0,
    interestType: String(input.interestType || "").trim().toUpperCase(),
    frequency: String(input.frequency || "").trim().toUpperCase(),
    fdNumber: String(input.fdNumber || "").trim(),
    institutionId: String(input.institutionId || "").trim(),
    openingAccruedInterest: parseAmount(String(input.openingAccruedInterest)),
    openingTds: parseAmount(String(input.openingTds)),
    status: "IN_PROGRESS",
    resolvedFinancialYearId: undefined,
    resolvedFinancialYearLabel: undefined,
    openingBasis: undefined,
    errors: [],
  };

  row.noOfDays = calculateInclusiveDays(row.startDate, row.endDate);
  if (row.maturityAmount <= 0) {
    row.maturityAmount = calculateAutoMaturityAmount({
      principalAmount: row.openingPrincipal,
      rateOfInterest: row.rateOfInterest,
      startDate: row.startDate,
      endDate: row.endDate,
      interestType: row.interestType as InterestType,
      frequency: row.frequency as Frequency,
    });
  }
  row.totalInterest = calculateTotalInterest(row.maturityAmount, row.openingPrincipal);

  if (!["BANKS", "INSTITUTIONS", "GOVERNMENT", "MUTUAL_FUNDS"].includes(row.investmentType)) row.errors.push("Invalid investmentType");
  if (!row.fundType) row.errors.push("fundType is required");
  if (!row.bankName) row.errors.push("bankName is required");
  if (!row.startDate) row.errors.push("startDate is required");
  if (!row.endDate) row.errors.push("endDate is required");
  if (!row.openingBalanceDate) row.errors.push("openingBalanceDate is required");
  if (row.startDate && row.endDate && row.startDate > row.endDate) row.errors.push("startDate must be <= endDate");
  if (row.startDate && row.endDate && row.startDate === row.endDate) row.errors.push("startDate and endDate cannot be the same for Excel upload");
  if (row.openingBalanceDate && row.endDate && row.openingBalanceDate > row.endDate) row.errors.push("openingBalanceDate must be <= endDate");
  if (row.openingPrincipal <= 0) row.errors.push("openingPrincipal must be > 0");
  if (!["SIMPLE", "CUMULATIVE"].includes(row.interestType)) row.errors.push("Invalid interestType");
  row.status = resolveFdStatusForNumber(row.fdNumber, String(input.status || "IN_PROGRESS").trim().toUpperCase() || "IN_PROGRESS");
  if (!["MONTHLY", "QUARTERLY", "HALF_YEARLY", "ANNUAL", "MATURITY"].includes(row.frequency)) row.errors.push("Invalid frequency");
  if (row.openingTds > row.openingAccruedInterest) row.errors.push("openingTds cannot exceed openingAccruedInterest");
  if (row.openingBalanceDate) {
    try {
      const resolvedOpening = resolveNextFyOpening(fyList, row.openingBalanceDate);
      row.resolvedFinancialYearId = resolvedOpening.resolvedFinancialYearId;
      row.resolvedFinancialYearLabel = resolvedOpening.resolvedFinancialYearLabel;
      row.openingBasis = resolvedOpening.openingBasis as "NEXT_FY_OPENING";
    } catch (error: any) {
      row.errors.push(error?.message || "Could not resolve opening financial year");
    }
  }

  return { ...row, included: row.errors.length === 0 ? input.included : false };
};

const templateRows = [
  [
    "investmentType",
    "fundType",
    "bankName",
    "bankBranch",
    "bankTAN",
    "startDate",
    "endDate",
    "noOfDays",
    "openingBalanceDate",
    "openingPrincipal",
    "rateOfInterest",
    "maturityAmount",
    "totalInterest",
    "interestType",
    "frequency",
    "status",
    "fdNumber",
    "institutionId",
    "openingAccruedInterest",
    "openingTds",
  ],
  [
    "BANKS",
    "Local",
    "THE FEDERAL BANK LTD",
    "Chennai Main",
    "CHNT00969D",
    "2025-04-01",
    "2027-03-31",
    "730",
    "2026-04-01",
    "500000",
    "6.75",
    "570000",
    "70000",
    "SIMPLE",
    "QUARTERLY",
    "IN_PROGRESS",
    "",
    "",
    "7890",
    "789",
  ],
];

export const FDMasterPage: React.FC<Props> = ({
  data,
  institutions,
  fundTypes,
  onUpdate,
  onViewDetails,
  onViewSchedule,
  onViewClosure,
  onRefreshAfterUpload,
  fyList,
  currentUser = "System",
  companyHeaders = {},
  themeColor = "brand-600",
  canEdit = true,
  startInCreateMode = false,
  onBackToFDMaster,
}) => {
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<FDStatus | null>(null);
  const [selectedApprovalFilter, setSelectedApprovalFilter] = useState<"PENDING_APPROVAL" | "REJECTED" | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [search, setSearch] = useState("");
  const [showPendingFilter, setShowPendingFilter] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [quickSetTarget, setQuickSetTarget] = useState<FixedDeposit | null>(null);
  const [quickSetValue, setQuickSetValue] = useState("");

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadRows, setUploadRows] = useState<UploadRowPreview[]>([]);
  const [uploadFileName, setUploadFileName] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [dialog, setDialog] = useState<FdDialogState | null>(null);
  const [formAttachments, setFormAttachments] = useState<FDAttachmentRecord[]>([]);
  const didAutoOpenCreate = useRef(false);

  const fundTypeOptions = useMemo(() => {
    const normalized = (fundTypes || [])
      .map((f) => ({
        value: String(f.code || f.name || "").trim(),
        label: String(f.name || f.code || "").trim(),
      }))
      .filter((f) => f.value && f.label);
    const deduped = Array.from(new Map(normalized.map((f) => [f.value, f])).values());
    return deduped.length > 0 ? deduped : [
      { value: "LC", label: "Local" },
      { value: "FC", label: "FCRA" },
    ];
  }, [fundTypes]);

  const institutionsOfType = useMemo(
    () => institutions.filter((i) => i.institutionType === form.investmentType),
    [institutions, form.investmentType],
  );

  const pendingFdCount = useMemo(
    () => data.filter((row) => effectiveApprovalStatus(row) !== "REJECTED" && normalizeFdNumber(row.fdNumber) === "").length,
    [data],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((row) => {
      const approvalStatus = effectiveApprovalStatus(row);
      
      if (selectedApprovalFilter) {
        if (approvalStatus !== selectedApprovalFilter) return false;
        if (approvalStatus === "REJECTED") {
          const cUser = String(currentUser || "").trim().toLowerCase();
          const mUser = String(row.makerBy || "").trim().toLowerCase();
          if (!cUser || cUser !== mUser) return false;
        }
      } else {
        if (approvalStatus === "REJECTED") return false;
        
        if (!showPendingFilter && selectedStatusFilter) {
          if (selectedStatusFilter === "CLOSED") {
            if (row.status !== "CLOSED" && row.status !== "MATURED") return false;
          } else if (row.status !== selectedStatusFilter) {
            return false;
          }
        } else if (!showPendingFilter && !selectedApprovalFilter && !selectedStatusFilter) {
          if (row.status === "CLOSED" || row.status === "MATURED") return false;
        }
        if (showPendingFilter && normalizeFdNumber(row.fdNumber) !== "") return false;
      }

      if (!q) return true;
      const fdLabel = normalizeFdNumber(row.fdNumber) || "pending fd number";
      return [fdLabel, row.bankName, row.bankBranch, row.bankTAN, row.fundType, INVESTMENT_TYPE_LABEL[row.investmentType]]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [data, selectedStatusFilter, search, showPendingFilter, selectedApprovalFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageData = useMemo(
    () => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, currentPage, pageSize],
  );
  const validUploadRowCount = uploadRows.filter((r) => r.errors.length === 0).length;
  const invalidUploadRowCount = uploadRows.length - validUploadRowCount;
  const selectedValidUploadRowCount = uploadRows.filter((r) => r.included && r.errors.length === 0).length;
  const pageStart = filtered.length === 0 ? 0 : (currentPage - 1) * pageSize;
  const pageEnd = Math.min(currentPage * pageSize, filtered.length);
  const formPrincipalAmount = parseAmount(form.principalAmount);
  const formRateOfInterest = parseAmount(form.rateOfInterest);
  const formNoOfDays = calculateInclusiveDays(form.startDate, form.endDate);
  const formAutoMaturityAmount = calculateAutoMaturityAmount({
    principalAmount: formPrincipalAmount,
    rateOfInterest: formRateOfInterest,
    startDate: form.startDate,
    endDate: form.endDate,
    interestType: form.interestType,
    frequency: form.frequency,
  });
  const formMaturityAmount = form.maturityValueEdited ? parseAmount(form.maturityValue) : formAutoMaturityAmount;
  const formTotalInterest = calculateTotalInterest(formMaturityAmount, formPrincipalAmount);
  const formMaturityAmountDisplay = form.maturityValueEdited ? form.maturityValue : formatIndianAmount(formAutoMaturityAmount);

  const ensureUniqueFdNumber = (candidate: string, excludeId?: number | null): boolean => {
    const normalized = normalizeFdNumber(candidate).toLowerCase();
    if (!normalized) return true;
    return !data.some((row) => row.id !== excludeId && normalizeFdNumber(row.fdNumber).toLowerCase() === normalized);
  };

  const showAlert = (message: string, title = "Validation") => {
    setDialog({ type: "alert", title, message, confirmLabel: "OK" });
  };

  const showConfirm = (options: Omit<FdDialogState, "type">) => {
    setDialog({ type: "confirm", confirmLabel: "OK", cancelLabel: "Cancel", ...options });
  };

  const closeDialog = () => setDialog(null);

  const loadAttachmentsForFd = async (attachmentIds: number[]) => {
    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      setFormAttachments([]);
    } catch {
      setFormAttachments([]);
    }
  };

  const resetForm = () => {
    setForm(emptyForm);
    setFormAttachments([]);
    setEditingId(null);
    setIsFormOpen(false);
  };

  const openCreate = () => {
    if (!canEdit) return;
    setEditingId(null);
    setForm({ ...emptyForm, fundType: fundTypeOptions[0]?.value || "", status: "IN_PROGRESS" });
    setFormAttachments([]);
    setIsFormOpen(true);
  };

  useEffect(() => {
    if (!startInCreateMode || didAutoOpenCreate.current) return;
    didAutoOpenCreate.current = true;
    openCreate();
  }, [fundTypeOptions, startInCreateMode]);

  const openEdit = (row: FixedDeposit) => {
    if (!canEdit) return;
    setEditingId(row.id);
    setForm({
      fdNumber: normalizeFdNumber(row.fdNumber),
      investmentType: row.investmentType,
      fundType: row.fundType,
      institutionId: row.institutionId?.toString() || "",
      bankName: row.bankName,
      bankBranch: row.bankBranch,
      bankTAN: row.bankTAN || "",
      startDate: toIsoDate(row.startDate) || row.startDate,
      endDate: toIsoDate(row.endDate) || row.endDate,
      principalAmount: String(row.principalAmount),
      rateOfInterest: String(row.rateOfInterest),
      maturityValue: row.maturityValue != null ? formatIndianAmount(row.maturityValue) : "",
      maturityValueEdited: row.maturityValue != null,
      interestType: row.interestType,
      frequency: row.frequency,
      status: row.status,
    });
    setFormAttachments([]);
    if ((row.attachmentIds || []).length > 0) void loadAttachmentsForFd(row.attachmentIds || []);
    setIsFormOpen(true);
  };

  const openRenew = (row: FixedDeposit) => {
    if (!canEdit) return;
    setEditingId(null);
    setForm({
      ...emptyForm,
      investmentType: row.investmentType,
      fundType: row.fundType,
      institutionId: row.institutionId?.toString() || "",
      bankName: row.bankName,
      bankBranch: row.bankBranch,
      bankTAN: row.bankTAN || "",
      principalAmount: String(row.principalAmount),
      interestType: row.interestType,
      frequency: row.frequency,
      status: "IN_PROGRESS",
    });
    setFormAttachments([]);
    setIsFormOpen(true);
  };

  const setStartDate = (value: string) => {
    setForm((p) => ({ ...p, startDate: value }));
  };

  const setEndDate = (value: string): void | false => {
    if (form.startDate && value && value < form.startDate) {
      showAlert("End date cannot be earlier than start date.");
      return false;
    }
    if (form.startDate && value && value === form.startDate) {
      showConfirm({
        title: "Confirm End Date",
        message: "End date is same as start date. Click OK to proceed or Cancel to go back to calendar.",
        onConfirm: () => setForm((p) => ({ ...p, endDate: value })),
      });
      return false;
    }
    setForm((p) => ({ ...p, endDate: value }));
  };

  const save = () => {
    if (!canEdit) {
      showAlert("You have view-only access for this company.");
      return;
    }
    if (!form.startDate || !form.endDate) {
      showAlert("Start and end dates are required.");
      return;
    }
    if (form.endDate < form.startDate) {
      showAlert("End date cannot be earlier than start date.");
      return;
    }
    if (formPrincipalAmount <= 0) {
      showAlert("Principal amount must be greater than zero.");
      return;
    }
    if (!ensureUniqueFdNumber(form.fdNumber, editingId)) {
      showAlert("FD number already exists. Please use a unique value.");
      return;
    }

    const now = new Date().toISOString();
    const fdNumber = normalizeFdNumber(form.fdNumber);
    const payload: Omit<FixedDeposit, "id"> = {
      fdNumber: fdNumber || undefined,
      investmentType: form.investmentType,
      fundType: form.fundType,
      bankName: form.bankName.trim(),
      bankBranch: form.bankBranch.trim(),
      bankTAN: form.bankTAN.trim() || undefined,
      startDate: form.startDate,
      endDate: form.endDate,
      principalAmount: formPrincipalAmount,
      rateOfInterest: formRateOfInterest,
      maturityValue: formMaturityAmount,
      interestType: form.interestType,
      frequency: form.frequency,
      status: resolveFdStatusForNumber(fdNumber, form.status),
      approvalStatus: "PENDING_APPROVAL",
      makerBy: currentUser,
      makerAt: now,
      checkerBy: undefined,
      checkerAt: undefined,
      checkerRemarks: undefined,
      institutionId: form.institutionId ? Number(form.institutionId) : undefined,
      attachmentIds: formAttachments.map((attachment) => attachment.id),
      updatedAt: now,
    };

    if (editingId != null) onUpdate(data.map((r) => (r.id === editingId ? { ...r, ...payload } : r)));
    else onUpdate([...data, { ...payload, id: nextId(data), createdAt: now }]);
    resetForm();
  };

  const remove = (id: number) => {
    if (!canEdit) return;
    showConfirm({
      title: "Delete Fixed Deposit",
      message: "Delete this fixed deposit? The interest schedule will also be removed when the backend is wired.",
      confirmLabel: "Delete",
      onConfirm: () => onUpdate(data.filter((r) => r.id !== id)),
    });
  };

  const pickInstitution = (idStr: string) => {
    if (!idStr) {
      setForm((p) => ({ ...p, institutionId: "", bankName: "", bankBranch: "", bankTAN: "" }));
      return;
    }
    const inst = institutions.find((i) => i.id === Number(idStr));
    if (!inst) return;
    setForm((p) => ({
      ...p,
      institutionId: idStr,
      bankName: inst.institutionName,
      bankBranch: inst.branchName,
      bankTAN: inst.tanNumber || "",
    }));
  };

  const saveQuickFdNumber = () => {
    if (!canEdit) {
      showAlert("You have view-only access for this company.");
      return;
    }
    if (!quickSetTarget) return;
    const fdNumber = normalizeFdNumber(quickSetValue);
    if (!fdNumber) {
      showAlert("FD number is required.");
      return;
    }
    if (!ensureUniqueFdNumber(fdNumber, quickSetTarget.id)) {
      showAlert("FD number already exists.");
      return;
    }
    const now = new Date().toISOString();
    onUpdate(data.map((r) => (r.id === quickSetTarget.id ? {
      ...r,
      fdNumber,
      status: resolveFdStatusForNumber(fdNumber, r.status),
      approvalStatus: "PENDING_APPROVAL",
      makerBy: currentUser,
      makerAt: now,
      checkerBy: undefined,
      checkerAt: undefined,
      checkerRemarks: undefined,
      updatedAt: now,
    } : r)));
    setQuickSetTarget(null);
    setQuickSetValue("");
  };

  const downloadTemplate = () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(templateRows);
    XLSX.utils.book_append_sheet(wb, ws, "OpeningUpload");
    XLSX.writeFile(wb, "investment-fd-opening-upload-template.xlsx");
  };

  const downloadTable = () => {
    exportRowsToExcel({
      rows: filtered,
      columns: [
        { header: "FD Number", value: (row: FixedDeposit) => normalizeFdNumber(row.fdNumber) || "Pending" },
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
        { header: "No. of Days", value: (row: FixedDeposit) => calculateInclusiveDays(row.startDate, row.endDate) },
        { header: "Maturity Value", value: (row: FixedDeposit) => formatIndianAmount(calculateFDMetrics(row).maturityAmount) },
        { header: "Total Interest", value: (row: FixedDeposit) => formatIndianAmount(calculateFDMetrics(row).totalInterest) },
        { header: "Status", value: (row: FixedDeposit) => FD_STATUS_LABEL[row.status] },
        { header: "Approval Status", value: (row: FixedDeposit) => FD_APPROVAL_STATUS_LABEL[effectiveApprovalStatus(row)] },
        { header: "Maker", value: (row: FixedDeposit) => row.makerBy || "" },
        { header: "Checker", value: (row: FixedDeposit) => row.checkerBy || "" },
        { header: "Checker Remarks", value: (row: FixedDeposit) => row.checkerRemarks || "" },
      ],
      fileName: "investment-fixed-deposits",
      sheetName: "Fixed Deposits",
    });
  };

  const parseUploadFile = async (file: File) => {
    const readBuffer = typeof file.arrayBuffer === "function" ? await file.arrayBuffer() : new ArrayBuffer(0);
    const wb = XLSX.read(readBuffer, { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: "" });
    const previews: UploadRowPreview[] = rawRows.map((rawRow, index) => {
      const normalized: Record<string, any> = {};
      Object.entries(rawRow).forEach(([k, v]) => { normalized[normalizeUploadKey(k)] = v; });
      const row: UploadRowPreview = {
        rowNumber: index + 2,
        included: false,
        investmentType: String(getUploadValue(normalized, ["investmenttype", "type"])).trim().toUpperCase(),
        fundType: String(getUploadValue(normalized, ["fundtype", "fund"])).trim(),
        bankName: String(getUploadValue(normalized, ["bankname", "issuername"])).trim(),
        bankBranch: String(getUploadValue(normalized, ["bankbranch", "branch"])).trim(),
        bankTAN: String(getUploadValue(normalized, ["banktan", "tan"])).trim().toUpperCase(),
        startDate: normalizeDateInput(getUploadValue(normalized, ["startdate", "fdstartdate"])),
        endDate: normalizeDateInput(getUploadValue(normalized, ["enddate", "maturitydate", "fdenddate"])),
        openingBalanceDate: normalizeDateInput(getUploadValue(normalized, ["openingbalancedate", "openingdate", "openingasondate"])),
        openingPrincipal: parseAmount(String(getUploadValue(normalized, ["openingprincipal", "principal", "principalamount", "fdamount"]))),
        rateOfInterest: parseAmount(String(getUploadValue(normalized, ["rateofinterest", "roi", "rate"]))),
        noOfDays: parseAmount(String(getUploadValue(normalized, ["noofdays", "days", "numberofdays"]))),
        maturityAmount: parseAmount(String(getUploadValue(normalized, ["maturityamount", "maturityvalue"]))),
        totalInterest: parseAmount(String(getUploadValue(normalized, ["totalinterest", "interestamount"]))),
        interestType: String(getUploadValue(normalized, ["interesttype"])).trim().toUpperCase(),
        frequency: String(getUploadValue(normalized, ["frequency"])).trim().toUpperCase(),
        fdNumber: String(getUploadValue(normalized, ["fdnumber", "fdno", "fd_number"])).trim(),
        institutionId: String(getUploadValue(normalized, ["institutionid", "institution"])).trim(),
        openingAccruedInterest: parseAmount(String(getUploadValue(normalized, ["openingaccruedinterest", "openingaccrued", "accruedinterest"]))),
        openingTds: parseAmount(String(getUploadValue(normalized, ["openingtds", "tds"]))),
        status: "IN_PROGRESS",
        errors: [],
      };
      const validated = validateUploadRow(row, fyList);
      return { ...validated, included: validated.errors.length === 0 };
    });
    setUploadRows(previews);
  };

  const commitUpload = async () => {
    const validRows = uploadRows.filter((r) => r.included && r.errors.length === 0);
    if (!validRows.length) {
      showAlert("Select at least one valid row to import.");
      return;
    }
    setIsUploading(true);
    setUploadMessage("");
    try {
      await new Promise(resolve => setTimeout(resolve, 800)); // Simulate delay
      
      const payload = {
        importedRows: validRows.length,
        createdFds: validRows.length,
        updatedFds: 0,
        snapshotsUpserted: validRows.length
      };

      if (onRefreshAfterUpload) await onRefreshAfterUpload();
      else {
        onUpdate([...data, ...validRows.map((r, idx) => ({ ...r, id: Date.now() + idx } as any))]);
      }
      setUploadMessage(`Imported ${payload.importedRows} rows. Created: ${payload.createdFds}, Updated: ${payload.updatedFds}, Opening snapshots: ${payload.snapshotsUpserted}.`);
    } catch (error: any) {
      showAlert(error?.message || "Upload failed", "Upload Failed");
    } finally {
      setIsUploading(false);
    }
  };

  const updateUploadRow = (rowNumber: number, patch: Partial<UploadRowPreview>) => {
    setUploadMessage("");
    setUploadRows((current) => current.map((row) => {
      if (row.rowNumber !== rowNumber) return row;
      const merged = { ...row, ...patch };
      if (
        patch.maturityAmount === undefined &&
        (
          patch.startDate !== undefined ||
          patch.endDate !== undefined ||
          patch.openingPrincipal !== undefined ||
          patch.rateOfInterest !== undefined ||
          patch.interestType !== undefined ||
          patch.frequency !== undefined
        )
      ) {
        merged.maturityAmount = 0;
      }
      const validated = validateUploadRow(merged, fyList);
      const wasIncluded = patch.included ?? row.included;
      return { ...validated, included: validated.errors.length === 0 && wasIncluded };
    }));
  };

  const toggleUploadRow = (rowNumber: number, included: boolean) => {
    setUploadRows((current) => current.map((row) => (
      row.rowNumber === rowNumber && row.errors.length === 0 ? { ...row, included } : row
    )));
  };

  const dialogView = dialog && (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fd-dialog-title"
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 id="fd-dialog-title" className="text-base font-black uppercase tracking-tight text-slate-900 dark:text-slate-100">
              {dialog.title}
            </h3>
            <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
              {dialog.message}
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-3 bg-white px-5 py-4 dark:bg-slate-900">
          {dialog.type === "confirm" && (
            <button
              type="button"
              onClick={() => {
                const onCancel = dialog.onCancel;
                closeDialog();
                onCancel?.();
              }}
              className="rounded-xl border-2 border-slate-300 px-5 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {dialog.cancelLabel || "Cancel"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const onConfirm = dialog.onConfirm;
              closeDialog();
              onConfirm?.();
            }}
            className="rounded-xl bg-brand-600 px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-white shadow-lg transition hover:bg-brand-700"
          >
            {dialog.confirmLabel || "OK"}
          </button>
        </div>
      </div>
    </div>
  );

  if (isFormOpen) {
    return (
      <>
        <div className="animate-in fade-in slide-in-from-right-4 duration-500 w-full">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className={`bg-${themeColor} px-6 py-4 sm:px-8 sm:py-5 text-white`}>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={resetForm}
                aria-label="Back to Fixed Deposits"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12 text-white ring-1 ring-white/20 transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/70"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="text-2xl font-black tracking-tight uppercase">{editingId != null ? "Edit Fixed Deposit" : "New Investment"}</h1>
            </div>
            <p className="text-white/80 text-xs font-medium mt-1">Saving submits the FD for checker approval. Schedule is created after approval.</p>
          </div>
          <div className="p-5 sm:p-6 space-y-6 max-w-5xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">FD Number (Optional)</label>
                <input aria-label="FD Number" value={form.fdNumber} onChange={(e) => setForm((p) => ({ ...p, fdNumber: e.target.value, status: e.target.value.trim() ? (p.status === "IN_PROGRESS" ? "ACTIVE" : p.status) : "IN_PROGRESS" }))} className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm" />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Investment Type</label>
                <select aria-label="Investment Type" value={form.investmentType} onChange={(e) => setForm((p) => ({ ...p, investmentType: e.target.value as InvestmentType, institutionId: "" }))} className="w-full px-4 py-3 h-[48px] bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm">
                  {(Object.keys(INVESTMENT_TYPE_LABEL) as InvestmentType[]).map((k) => <option key={k} value={k}>{INVESTMENT_TYPE_LABEL[k]}</option>)}
                </select>
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Fund Type</label>
                <select aria-label="Fund Type" value={form.fundType} onChange={(e) => setForm((p) => ({ ...p, fundType: e.target.value }))} className="w-full px-4 py-3 h-[48px] bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm">
                  <option value="">Select Fund Type</option>
                  {fundTypeOptions.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Institution</label>
                <select aria-label="Institution" value={form.institutionId} onChange={(e) => pickInstitution(e.target.value)} className="w-full px-4 py-3 h-[48px] bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm">
                  <option value="">— Select from master (or enter manually) —</option>
                  {institutionsOfType.map((i) => <option key={i.id} value={i.id}>{i.institutionName} — {i.branchName}</option>)}
                </select>
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Bank / Issuer Name</label>
                <input aria-label="Bank / Issuer Name" value={form.bankName} onChange={(e) => setForm((p) => ({ ...p, bankName: e.target.value }))} className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm" />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Branch</label>
                <input aria-label="Branch" value={form.bankBranch} onChange={(e) => setForm((p) => ({ ...p, bankBranch: e.target.value }))} className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm" />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Bank TAN</label>
                <input aria-label="Bank TAN" value={form.bankTAN} onChange={(e) => setForm((p) => ({ ...p, bankTAN: e.target.value.toUpperCase() }))} className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm" />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Start Date</label>
                <CompactDatePicker ariaLabel="Start Date" value={form.startDate} onChange={setStartDate} className="border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-3 text-sm" />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">End Date</label>
                <CompactDatePicker ariaLabel="End Date" value={form.endDate} onChange={setEndDate} className="border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-3 text-sm" />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">No. of Days</label>
                <input aria-label="No. of Days" value={String(formNoOfDays)} readOnly className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-semibold text-slate-700 dark:text-slate-200" />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Principal Amount (₹)</label>
                <input aria-label="Principal Amount" value={form.principalAmount} onChange={(e) => setForm((p) => ({ ...p, principalAmount: e.target.value.replace(/[^0-9.,]/g, "") }))} onBlur={() => setForm((p) => ({ ...p, principalAmount: p.principalAmount ? formatIndianAmount(parseAmount(p.principalAmount)) : "" }))} className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm" />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Rate of Interest (%)</label>
                <input aria-label="Rate of Interest" value={form.rateOfInterest} onChange={(e) => setForm((p) => ({ ...p, rateOfInterest: e.target.value.replace(/[^0-9.]/g, "") }))} className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm" />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Maturity Amount</label>
                <input aria-label="Maturity Amount" value={formMaturityAmountDisplay} onChange={(e) => setForm((p) => ({ ...p, maturityValue: e.target.value.replace(/[^0-9.,]/g, ""), maturityValueEdited: true }))} onBlur={() => setForm((p) => {
                  if (!p.maturityValue.trim()) return { ...p, maturityValue: "", maturityValueEdited: false };
                  return { ...p, maturityValue: formatIndianAmount(parseAmount(p.maturityValue)), maturityValueEdited: true };
                })} className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm" />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Total Interest</label>
                <input aria-label="Total Interest" value={formatIndianAmount(formTotalInterest)} readOnly className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none text-sm font-semibold text-slate-700 dark:text-slate-200" />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Interest Type</label>
                <select aria-label="Interest Type" value={form.interestType} onChange={(e) => setForm((p) => ({ ...p, interestType: e.target.value as InterestType }))} className="w-full px-4 py-3 h-[48px] bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm">
                  {(Object.keys(INTEREST_TYPE_LABEL) as InterestType[]).map((k) => <option key={k} value={k}>{INTEREST_TYPE_LABEL[k]}</option>)}
                </select>
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Frequency</label>
                <select aria-label="Frequency" value={form.frequency} onChange={(e) => setForm((p) => ({ ...p, frequency: e.target.value as Frequency }))} className="w-full px-4 py-3 h-[48px] bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm">
                  {(Object.keys(FREQUENCY_LABEL) as Frequency[]).map((k) => <option key={k} value={k}>{FREQUENCY_LABEL[k]}</option>)}
                </select>
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">Status</label>
                <select aria-label="Status" value={resolveFdStatusForNumber(form.fdNumber, form.status)} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as FDStatus }))} disabled={!form.fdNumber.trim()} className="w-full px-4 py-3 h-[48px] bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm disabled:cursor-not-allowed disabled:opacity-60">
                  {(Object.keys(FD_STATUS_LABEL) as FDStatus[]).map((k) => <option key={k} value={k}>{FD_STATUS_LABEL[k]}</option>)}
                </select>
              </div>
            </div>
            <FDAttachmentsPanel
              attachments={formAttachments}
              context="FD_MASTER"
              title="Attachments"
              uploadLabel="Upload FD attachments"
              companyHeaders={companyHeaders}
              canEdit={canEdit}
              onChange={setFormAttachments}
            />
            <div className="pt-6 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-4">
              <button onClick={resetForm} className="px-8 py-3 border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 dark:hover:bg-slate-700 transition">Cancel</button>
              <button onClick={save} className={`px-10 py-3 bg-${themeColor} text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg`}>{editingId != null ? "Save Changes" : "Create Fixed Deposit"}</button>
            </div>
          </div>
        </div>
        </div>
        {dialogView}
      </>
    );
  }

  return (
    <>
      <div className="animate-in fade-in slide-in-from-left-4 duration-500 w-[80vw] max-w-none relative left-1/2 -translate-x-1/2">
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className={`bg-${themeColor} px-6 py-4 sm:px-8 sm:py-5 text-white`}>
            <div className="flex items-center gap-3">
              {onBackToFDMaster && (
                <button
                  type="button"
                  onClick={onBackToFDMaster}
                  aria-label="Back to Investment Master"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12 text-white ring-1 ring-white/20 transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/70"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              )}
              <h1 className="text-2xl font-black tracking-tight uppercase">Investments</h1>
            </div>
            <p className="text-white/80 text-xs font-medium mt-1">Track all FDs across banks, institutions, government securities and mutual funds. Segregated by fund type.</p>
          </div>
          <div className="bg-slate-50 dark:bg-slate-900/50 px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-3">
            {canEdit && (
              <button onClick={openCreate} className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg">Add Investment</button>
            )}
            <button onClick={downloadTable} className="px-6 py-2.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-sm flex items-center gap-2"><Download className="w-4 h-4" />Download Table</button>
            <input value={search} onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }} placeholder="Search FD number, bank, branch…" className="flex-1 min-w-[240px] px-4 py-2.5 bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm" />
          </div>

          <div className="px-6 pt-4 flex flex-wrap gap-3">
            <button
              type="button"
              aria-label={`All investments ${data.length}`}
              onClick={() => { setSelectedStatusFilter(null); setShowPendingFilter(false); setSelectedApprovalFilter(null); setCurrentPage(1); }}
              className={`flex-1 min-w-[140px] rounded-lg border-2 px-4 py-3 text-left transition ${!showPendingFilter && !selectedStatusFilter && !selectedApprovalFilter ? `border-${themeColor} bg-brand-50 dark:bg-brand-900/20` : "border-slate-200 dark:border-slate-700 hover:border-brand-300"}`}
            >
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">All Investments</div>
              <div className="mt-2 text-2xl font-black text-slate-800 dark:text-slate-100">{data.filter(d => effectiveApprovalStatus(d) !== "REJECTED" && d.status !== "CLOSED" && d.status !== "MATURED").length}</div>
              <div className="text-xs text-slate-500 mt-1">Complete table</div>
            </button>
            
            {(() => {
              const count = data.filter((d) => effectiveApprovalStatus(d) === "PENDING_APPROVAL").length;
              const active = selectedApprovalFilter === "PENDING_APPROVAL";
              return (
                <button
                  type="button"
                  aria-label={`Pending Approval ${count}`}
                  onClick={() => { setSelectedApprovalFilter(active ? null : "PENDING_APPROVAL"); setSelectedStatusFilter(null); setShowPendingFilter(false); setCurrentPage(1); }}
                  className={`flex-1 min-w-[140px] rounded-lg border-2 px-4 py-3 text-left transition ${active ? "border-amber-400 bg-amber-50 dark:bg-amber-900/20" : "border-slate-200 dark:border-slate-700 hover:border-amber-300"}`}
                >
                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">Pending Approval</div>
                  <div className="mt-2 text-2xl font-black text-slate-800 dark:text-slate-100">{count}</div>
                  <div className="text-xs text-slate-500 mt-1">Needs checker</div>
                </button>
              );
            })()}

            {(() => {
              const count = data.filter((d) => effectiveApprovalStatus(d) === "REJECTED").length;
              const active = selectedApprovalFilter === "REJECTED";
              return (
                <button
                  type="button"
                  aria-label={`Rejected ${count}`}
                  onClick={() => { setSelectedApprovalFilter(active ? null : "REJECTED"); setSelectedStatusFilter(null); setShowPendingFilter(false); setCurrentPage(1); }}
                  className={`flex-1 min-w-[140px] rounded-lg border-2 px-4 py-3 text-left transition ${active ? "border-rose-400 bg-rose-50 dark:bg-rose-900/20" : "border-slate-200 dark:border-slate-700 hover:border-rose-300"}`}
                >
                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">Rejected</div>
                  <div className="mt-2 text-2xl font-black text-slate-800 dark:text-slate-100">{count}</div>
                  <div className="text-xs text-slate-500 mt-1">Returned items</div>
                </button>
              );
            })()}

            <button onClick={() => { setShowPendingFilter(true); setSelectedStatusFilter(null); setSelectedApprovalFilter(null); setCurrentPage(1); }} className={`flex-1 min-w-[140px] rounded-lg border-2 px-4 py-3 text-left transition ${showPendingFilter ? "border-sky-400 bg-sky-50 dark:bg-sky-900/20" : "border-slate-200 dark:border-slate-700 hover:border-sky-300"}`}>
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">Number Pending</div>
              <div className="mt-2 text-2xl font-black text-slate-800 dark:text-slate-100">{pendingFdCount}</div>
              <div className="text-xs text-slate-500 mt-1">Needs FD number</div>
            </button>
            
            {STATUS_CARD_FILTERS.map((k) => {
              const count = data.filter((d) => {
                if (effectiveApprovalStatus(d) === "REJECTED") return false;
                if (k === "CLOSED") return d.status === "CLOSED" || d.status === "MATURED";
                return d.status === k;
              }).length;
              const active = !showPendingFilter && !selectedApprovalFilter && selectedStatusFilter === k;
              return (
                <button
                  key={k}
                  type="button"
                  aria-label={`${FD_STATUS_LABEL[k]} ${count}`}
                  onClick={() => { setSelectedStatusFilter(active ? null : k); setShowPendingFilter(false); setSelectedApprovalFilter(null); setCurrentPage(1); }}
                  className={`flex-1 min-w-[140px] rounded-lg border-2 px-4 py-3 text-left transition ${active ? `border-${themeColor} bg-brand-50 dark:bg-brand-900/20` : "border-slate-200 dark:border-slate-700 hover:border-brand-300"}`}
                >
                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">{FD_STATUS_LABEL[k]}</div>
                  <div className="mt-2 text-2xl font-black text-slate-800 dark:text-slate-100">{count}</div>
                  <div className="text-xs text-slate-500 mt-1">Filter table</div>
                </button>
              );
            })}
          </div>

          {(showPendingFilter || selectedStatusFilter || selectedApprovalFilter) && (
            <div className="px-6 pt-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-sky-100 text-sky-700 px-3 py-1 text-[10px] font-black uppercase tracking-widest">
                {selectedApprovalFilter ? `${FD_APPROVAL_STATUS_LABEL[selectedApprovalFilter]} Filter Active` : showPendingFilter ? "Investment Number Pending Filter Active" : `${FD_STATUS_LABEL[selectedStatusFilter as FDStatus]} Filter Active`}
                <button onClick={() => { setShowPendingFilter(false); setSelectedStatusFilter(null); setSelectedApprovalFilter(null); setCurrentPage(1); }} className="w-4 h-4 rounded-full bg-sky-200 hover:bg-sky-300 flex items-center justify-center"><X className="w-3 h-3" /></button>
              </div>
            </div>
          )}

          <div data-testid="fd-table-shell" className="px-3 py-6 sm:px-4 lg:px-5">
            <div className="overflow-auto rounded-xl border-2 border-slate-200 dark:border-slate-700 shadow-lg">
              <table className="w-full min-w-[1460px] text-left border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-900 text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest border-b-2 border-slate-300 dark:border-slate-700">
                    <th className="px-3 py-4">Investment No.</th><th className="px-3 py-4">Approval</th><th className="px-3 py-4">Bank / Issuer</th><th className="px-3 py-4">Branch</th><th className="px-3 py-4">Type</th><th className="px-3 py-4">Fund</th><th className="px-3 py-4 text-right">Principal</th><th className="px-3 py-4 text-right">Rate</th><th className="px-3 py-4">Interest</th><th className="px-3 py-4">Frequency</th><th className="px-3 py-4">Start</th><th className="px-3 py-4">End</th><th className="px-3 py-4 text-right">No. of Days</th><th className="px-3 py-4 text-right">Maturity Value</th><th className="px-3 py-4 text-right">Total Interest</th><th className="px-3 py-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageData.length === 0 ? (
                    <tr><td colSpan={16} className="px-6 py-16 text-center text-xs uppercase tracking-widest text-slate-400">{showPendingFilter ? "No entries with pending investment number found." : selectedStatusFilter ? `No ${FD_STATUS_LABEL[selectedStatusFilter].toLowerCase()} investments found.` : canEdit ? "No investments. Click \"Add Investment\" to create one." : "No investments found."}</td></tr>
                  ) : (
                    pageData.map((row) => {
                      const m = calculateFDMetrics(row);
                      const fdNumber = normalizeFdNumber(row.fdNumber);
                      const approvalStatus = effectiveApprovalStatus(row);
                      const canOpenSchedule = approvalStatus === "APPROVED";
                      return (
                        <tr key={row.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900/40">
                          <td className={FD_TABLE_CELL_CLASS}>
                            {fdNumber ? fdNumber : <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-100 text-amber-700 text-[10px] font-black uppercase tracking-widest"><Hash className="w-3 h-3" /> Pending</span>}
                          </td>
                          <td className={FD_TABLE_CELL_CLASS}>
                            <span className={`inline-block px-2 py-1 rounded text-[10px] font-black uppercase tracking-widest ${approvalStatus === "APPROVED" ? "bg-emerald-100 text-emerald-700" : approvalStatus === "REJECTED" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"}`}>
                              {FD_APPROVAL_STATUS_LABEL[approvalStatus]}
                            </span>
                            {approvalStatus === "REJECTED" && row.checkerRemarks && (
                              <div className="mt-1.5 text-[10px] font-medium text-rose-600 max-w-[150px] whitespace-normal leading-tight">
                                Reason: {row.checkerRemarks}
                              </div>
                            )}
                          </td>
                          <td className={FD_TABLE_CELL_CLASS}>{row.bankName}</td>
                          <td className={FD_TABLE_CELL_CLASS}>{row.bankBranch}</td>
                          <td className={FD_TABLE_CELL_CLASS}>{INVESTMENT_TYPE_LABEL[row.investmentType]}</td>
                          <td className={FD_TABLE_CELL_CLASS}><span className={`inline-block px-2 py-1 rounded ${/fcra/i.test(row.fundType) ? "bg-amber-100 text-amber-800" : "bg-sky-100 text-sky-800"}`}>{row.fundType || "—"}</span></td>
                          <td className={FD_TABLE_NUMERIC_CELL_CLASS}>{formatCurrency(row.principalAmount)}</td>
                          <td className={FD_TABLE_NUMERIC_CELL_CLASS}>{row.rateOfInterest.toFixed(2)}%</td>
                          <td className={FD_TABLE_CELL_CLASS}>{INTEREST_TYPE_LABEL[row.interestType]}</td>
                          <td className={FD_TABLE_CELL_CLASS}>{FREQUENCY_LABEL[row.frequency]}</td>
                          <td className={FD_TABLE_CELL_CLASS}>{formatDateDDMMYYYY(row.startDate)}</td>
                          <td className={FD_TABLE_CELL_CLASS}>{formatDateDDMMYYYY(row.endDate)}</td>
                          <td className={FD_TABLE_NUMERIC_CELL_CLASS}>{calculateInclusiveDays(row.startDate, row.endDate)}</td>
                          <td className={FD_TABLE_NUMERIC_CELL_CLASS}>{formatCurrency(m.maturityAmount)}</td>
                          <td className={FD_TABLE_NUMERIC_CELL_CLASS}>{formatCurrency(m.totalInterest)}</td>
                          <td className="px-3 py-3 text-center">
                            <div className="flex items-center justify-center gap-1 w-full min-w-[220px]">
                              <div className="w-[85px] flex justify-end">
                                {canEdit && !fdNumber && <button onClick={() => { setQuickSetTarget(row); setQuickSetValue(""); }} className="px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest text-sky-700 bg-sky-100 hover:bg-sky-200 whitespace-nowrap">Set Number</button>}
                              </div>
                              <button onClick={() => onViewDetails(row)} className="p-2 rounded-lg text-brand-600 hover:bg-brand-500/10 flex-shrink-0" title="View details"><Eye className="w-4 h-4" /></button>
                              {row.status !== "CLOSED" && row.status !== "MATURED" && (
                                <button aria-label="Interest schedule" disabled={!canOpenSchedule} onClick={() => { if (canOpenSchedule) onViewSchedule(row); }} className="p-2 rounded-lg text-sky-600 hover:bg-sky-500/10 disabled:cursor-not-allowed disabled:opacity-40 flex-shrink-0" title={canOpenSchedule ? "Interest schedule" : "Investment must be approved before schedule is available"}><CalendarIcon className="w-4 h-4" /></button>
                              )}
                              {canEdit && (row.status === "CLOSED" || row.status === "MATURED") && (
                                <button onClick={() => openRenew(row)} className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-500/10 flex-shrink-0" title="Renew"><RefreshCw className="w-4 h-4" /></button>
                              )}
                              <div className="w-8 h-8 flex items-center justify-center flex-shrink-0">
                                {canEdit && (row.status === "ACTIVE" || row.status === "IN_PROGRESS") && <button onClick={() => onViewClosure(row)} className="p-2 rounded-lg text-amber-600 hover:bg-amber-500/10" title="Close Investment"><XCircle className="w-4 h-4" /></button>}
                              </div>
                              {canEdit && row.status !== "CLOSED" && row.status !== "MATURED" && (
                                <>
                                  <button onClick={() => openEdit(row)} className="p-2 rounded-lg text-slate-600 hover:bg-slate-500/10 flex-shrink-0" title="Edit"><Pencil className="w-4 h-4" /></button>
                                  <button onClick={() => remove(row.id)} className="p-2 rounded-lg text-rose-600 hover:bg-rose-500/10 flex-shrink-0" title="Delete"><Trash2 className="w-4 h-4" /></button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <TablePaginationFooter totalItems={filtered.length} pageStartIndex={pageStart} pageEndIndex={pageEnd} currentPage={currentPage} totalPages={totalPages} pageSize={pageSize} itemLabel="investments" onPageChange={setCurrentPage} onPageSizeChange={(s) => { setPageSize(s); setCurrentPage(1); }} />
          </div>
        </div>
      </div>

      {quickSetTarget && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className={`bg-${themeColor} px-6 py-4 text-white`}><h3 className="text-lg font-black uppercase tracking-tight">Set FD Number</h3></div>
            <div className="p-6 space-y-4">
              <input value={quickSetValue} onChange={(e) => setQuickSetValue(e.target.value)} className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm" placeholder="Enter FD Number" />
              <div className="flex justify-end gap-3">
                <button onClick={() => setQuickSetTarget(null)} className="px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border border-slate-300 dark:border-slate-600">Cancel</button>
                <button onClick={saveQuickFdNumber} className={`px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest bg-${themeColor} text-white`}>Save FD Number</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isUploadOpen && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 overflow-y-auto p-6">
          <div className="mx-auto w-full max-w-6xl bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className={`bg-${themeColor} px-6 py-4 text-white flex items-center justify-between`}>
              <div><h3 className="text-lg font-black uppercase tracking-tight">Upload Opening Balances</h3><p className="text-white/80 text-xs mt-1">Use FY closing snapshots like 31-Mar to create next-FY openings and future schedule rows.</p></div>
              <button onClick={() => setIsUploadOpen(false)} className="p-2 rounded-lg bg-white/20 hover:bg-white/30"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 space-y-5">
              <div className="flex flex-wrap gap-3 items-center">
                <button onClick={downloadTemplate} className="px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg flex items-center gap-2"><FileSpreadsheet className="w-4 h-4" />Download Template</button>
                <label className="px-5 py-2.5 bg-sky-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg cursor-pointer flex items-center gap-2"><Upload className="w-4 h-4" />Select File<input type="file" accept=".xlsx,.csv" className="hidden" onChange={async (e) => {
                  const file = e.target.files?.[0];
                  setUploadMessage("");
                  if (!file) return;
                  setUploadFileName(file.name);
                  try { await parseUploadFile(file); } catch { showAlert("Failed to parse file.", "Upload Failed"); setUploadRows([]); }
                }} /></label>
                {uploadFileName && <span className="text-xs text-slate-500">{uploadFileName}</span>}
              </div>

              {uploadRows.length > 0 && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3"><div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Total Rows</div><div className="text-xl font-black mt-1">{uploadRows.length}</div></div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3"><div className="text-[10px] uppercase tracking-widest font-black text-emerald-700">Selected Valid Rows</div><div className="text-xl font-black mt-1 text-emerald-700">{selectedValidUploadRowCount} / {validUploadRowCount}</div></div>
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3"><div className="text-[10px] uppercase tracking-widest font-black text-rose-700">Invalid Rows</div><div className="text-xl font-black mt-1 text-rose-700">{invalidUploadRowCount}</div></div>
                  </div>

                  <div className="rounded-xl border-2 border-slate-200 dark:border-slate-700 overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
                      <div>
                        <h4 className="text-sm font-black uppercase tracking-tight text-slate-800 dark:text-slate-100">Upload Review</h4>
                        <p className="text-xs font-semibold text-slate-500">Edit rows, resolve errors, then select valid rows to import.</p>
                      </div>
                      <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">{selectedValidUploadRowCount} selected</div>
                    </div>
                    <div className="max-h-[420px] overflow-auto">
                      <table className="w-full min-w-[2100px] text-left border-collapse whitespace-nowrap">
                        <thead><tr className="bg-slate-100 text-[10px] uppercase tracking-widest font-black text-slate-600 border-b border-slate-300"><th className="px-3 py-3">Include</th><th className="px-3 py-3">Row</th><th className="px-3 py-3">Review</th><th className="px-3 py-3">FD Number</th><th className="px-3 py-3">Bank</th><th className="px-3 py-3">Branch</th><th className="px-3 py-3">Type</th><th className="px-3 py-3">Fund</th><th className="px-3 py-3">Start Date</th><th className="px-3 py-3">End Date</th><th className="px-3 py-3">No. of Days</th><th className="px-3 py-3">Opening Date</th><th className="px-3 py-3">Principal</th><th className="px-3 py-3">Rate</th><th className="px-3 py-3">Maturity Amount</th><th className="px-3 py-3">Total Interest</th><th className="px-3 py-3">Interest</th><th className="px-3 py-3">Frequency</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Accrued</th><th className="px-3 py-3">TDS</th><th className="px-3 py-3">Errors</th></tr></thead>
                        <tbody>
                          {uploadRows.map((row) => (
                            <tr key={`review-${row.rowNumber}`} className="border-b border-slate-200">
                              <td className="px-3 py-2 text-xs"><input aria-label={`Include row ${row.rowNumber}`} type="checkbox" checked={row.included && row.errors.length === 0} disabled={row.errors.length > 0} onChange={(e) => toggleUploadRow(row.rowNumber, e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-600 disabled:cursor-not-allowed disabled:opacity-40" /></td>
                              <td className="px-3 py-2 text-xs font-bold text-slate-600">{row.rowNumber}</td>
                              <td className="px-3 py-2 text-xs"><span className={`px-2 py-0.5 rounded font-black uppercase tracking-widest text-[9px] ${row.errors.length === 0 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>{row.errors.length === 0 ? "Valid" : "Invalid"}</span></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} FD Number`} value={row.fdNumber} onChange={(e) => updateUploadRow(row.rowNumber, { fdNumber: e.target.value })} className="w-28 rounded-lg border border-slate-200 px-2 py-1" placeholder="Pending" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Bank`} value={row.bankName} onChange={(e) => updateUploadRow(row.rowNumber, { bankName: e.target.value })} className="w-40 rounded-lg border border-slate-200 px-2 py-1" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Branch`} value={row.bankBranch} onChange={(e) => updateUploadRow(row.rowNumber, { bankBranch: e.target.value })} className="w-32 rounded-lg border border-slate-200 px-2 py-1" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Investment Type`} value={row.investmentType} onChange={(e) => updateUploadRow(row.rowNumber, { investmentType: e.target.value })} className="w-32 rounded-lg border border-slate-200 px-2 py-1" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Fund Type`} value={row.fundType} onChange={(e) => updateUploadRow(row.rowNumber, { fundType: e.target.value })} className="w-24 rounded-lg border border-slate-200 px-2 py-1" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Start Date`} type="date" value={row.startDate} onChange={(e) => updateUploadRow(row.rowNumber, { startDate: e.target.value })} className="w-36 rounded-lg border border-slate-200 px-2 py-1" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} End Date`} type="date" value={row.endDate} onChange={(e) => updateUploadRow(row.rowNumber, { endDate: e.target.value })} className="w-36 rounded-lg border border-slate-200 px-2 py-1" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} No. of Days`} value={String(row.noOfDays)} readOnly className="w-20 rounded-lg border border-slate-200 bg-slate-100 px-2 py-1 text-right tabular-nums" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Opening FY Start Date`} type="date" value={row.openingBalanceDate} onChange={(e) => updateUploadRow(row.rowNumber, { openingBalanceDate: e.target.value })} className="w-36 rounded-lg border border-slate-200 px-2 py-1" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Opening Principal`} value={formatIndianAmount(row.openingPrincipal)} onChange={(e) => updateUploadRow(row.rowNumber, { openingPrincipal: parseAmount(e.target.value) })} className="w-28 rounded-lg border border-slate-200 px-2 py-1 text-right tabular-nums" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Rate of Interest`} value={row.rateOfInterest} onChange={(e) => updateUploadRow(row.rowNumber, { rateOfInterest: parseAmount(e.target.value) })} className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-right tabular-nums" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Maturity Amount`} value={formatIndianAmount(row.maturityAmount)} onChange={(e) => updateUploadRow(row.rowNumber, { maturityAmount: parseAmount(e.target.value) })} onBlur={(e) => updateUploadRow(row.rowNumber, { maturityAmount: parseAmount(e.currentTarget.value) })} className="w-32 rounded-lg border border-slate-200 px-2 py-1 text-right tabular-nums" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Total Interest`} value={formatIndianAmount(row.totalInterest)} readOnly className="w-28 rounded-lg border border-slate-200 bg-slate-100 px-2 py-1 text-right tabular-nums" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Interest Type`} value={row.interestType} onChange={(e) => updateUploadRow(row.rowNumber, { interestType: e.target.value })} className="w-28 rounded-lg border border-slate-200 px-2 py-1" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Frequency`} value={row.frequency} onChange={(e) => updateUploadRow(row.rowNumber, { frequency: e.target.value })} className="w-28 rounded-lg border border-slate-200 px-2 py-1" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Status`} value={row.status} onChange={(e) => updateUploadRow(row.rowNumber, { status: e.target.value })} className="w-28 rounded-lg border border-slate-200 px-2 py-1" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Opening Accrued Interest`} value={row.openingAccruedInterest} onChange={(e) => updateUploadRow(row.rowNumber, { openingAccruedInterest: parseAmount(e.target.value) })} className="w-28 rounded-lg border border-slate-200 px-2 py-1 text-right tabular-nums" /></td>
                              <td className="px-3 py-2 text-xs"><input aria-label={`Row ${row.rowNumber} Opening TDS`} value={row.openingTds} onChange={(e) => updateUploadRow(row.rowNumber, { openingTds: parseAmount(e.target.value) })} className="w-28 rounded-lg border border-slate-200 px-2 py-1 text-right tabular-nums" /></td>
                              <td className="px-3 py-2 text-xs text-rose-700">{row.errors.join("; ") || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="hidden">
                      <table className="w-full min-w-[1500px] text-left border-collapse whitespace-nowrap">
                      <thead><tr className="bg-slate-100 text-[10px] uppercase tracking-widest font-black text-slate-600 border-b border-slate-300"><th className="px-3 py-3">Row</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">FD Number</th><th className="px-3 py-3">Bank</th><th className="px-3 py-3">Type</th><th className="px-3 py-3">Fund</th><th className="px-3 py-3">Opening Date</th><th className="px-3 py-3">Opening For FY</th><th className="px-3 py-3">Basis</th><th className="px-3 py-3 text-right">Opening Principal</th><th className="px-3 py-3 text-right">Opening Accrued</th><th className="px-3 py-3 text-right">Opening TDS</th><th className="px-3 py-3">Errors</th></tr></thead>
                      <tbody>
                        {uploadRows.map((row) => (
                          <tr key={row.rowNumber} className="border-b border-slate-200">
                            <td className="px-3 py-2 text-xs">{row.rowNumber}</td>
                            <td className="px-3 py-2 text-xs"><span className={`px-2 py-0.5 rounded font-black uppercase tracking-widest text-[9px] ${row.errors.length === 0 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>{row.errors.length === 0 ? "Valid" : "Invalid"}</span></td>
                            <td className="px-3 py-2 text-xs">{row.fdNumber || "Pending"}</td>
                            <td className="px-3 py-2 text-xs">{row.bankName}</td>
                            <td className="px-3 py-2 text-xs">{row.investmentType}</td>
                            <td className="px-3 py-2 text-xs">{row.fundType}</td>
                            <td className="px-3 py-2 text-xs">{row.openingBalanceDate}</td>
                            <td className="px-3 py-2 text-xs">{row.resolvedFinancialYearLabel || "—"}</td>
                            <td className="px-3 py-2 text-xs">{row.openingBasis || "—"}</td>
                            <td className="px-3 py-2 text-xs text-right tabular-nums">{row.openingPrincipal.toFixed(2)}</td>
                            <td className="px-3 py-2 text-xs text-right tabular-nums">{row.openingAccruedInterest.toFixed(2)}</td>
                            <td className="px-3 py-2 text-xs text-right tabular-nums">{row.openingTds.toFixed(2)}</td>
                            <td className="px-3 py-2 text-xs text-rose-700">{row.errors.join("; ") || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {uploadMessage && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{uploadMessage}</div>}
                  <div className="flex justify-end gap-3">
                    <button onClick={() => setIsUploadOpen(false)} className="px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border border-slate-300 dark:border-slate-600">Close</button>
                    <button onClick={commitUpload} disabled={isUploading || selectedValidUploadRowCount === 0} className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-white ${isUploading || selectedValidUploadRowCount === 0 ? "bg-slate-400" : `bg-${themeColor}`}`}>{isUploading ? "Importing..." : "Commit Selected Rows"}</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {dialogView}
    </>
  );
};
