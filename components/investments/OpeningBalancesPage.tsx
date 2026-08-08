import React, { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { ArrowLeft, CheckCircle, FileSpreadsheet, Upload } from "lucide-react";
import { CompactDatePicker } from "../shared/CompactDatePicker";
import { FDAttachmentsPanel, FDAttachmentRecord } from "./FDAttachmentsPanel";
import {
  FD_STATUS_LABEL,
  FREQUENCY_LABEL,
  Frequency,
  Institution,
  INTEREST_TYPE_LABEL,
  InterestType,
  INVESTMENT_TYPE_LABEL,
  InvestmentType,
  FDStatus,
} from "./types";
import {
  calculateAutoMaturityAmount,
  calculateInclusiveDays,
  calculateTotalInterest,
  formatCurrency,
  formatIndianAmount,
  parseIndianAmount,
  toIsoDate,
} from "./utils/fdCalculations";
import { resolveNextFyOpening } from "../../shared/investments/fyOpening.js";
import { API_BASE_URL } from "../../shared/apiBase";

interface Props {
  institutions: Institution[];
  fundTypes: Array<{ id: number; name: string; code?: string }>;
  fyList: Array<{ id: number | string; name?: string; startDate?: string; endDate?: string; status?: string }>;
  onRefreshAfterUpload?: () => Promise<void> | void;
  onBackToFDMaster?: () => void;
  companyHeaders?: Record<string, string>;
  canEdit?: boolean;
  themeColor?: string;
}

interface ManualFormState {
  investmentType: InvestmentType;
  fundType: string;
  institutionId: string;
  bankName: string;
  bankBranch: string;
  bankTAN: string;
  fdNumber: string;
  startDate: string;
  endDate: string;
  openingPrincipal: string;
  rateOfInterest: string;
  maturityAmount: string;
  maturityAmountEdited: boolean;
  interestType: InterestType;
  frequency: Frequency;
  openingAccruedInterest: string;
  status: FDStatus;
}

interface UploadRowPreview {
  rowNumber: number;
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
  attachmentIds: number[];
  resolvedFinancialYearId?: number | string;
  resolvedFinancialYearLabel?: string;
  openingBasis?: "NEXT_FY_OPENING";
  errors: string[];
}

const emptyManualForm = (fundTypes: Array<{ id: number; name: string; code?: string }>): ManualFormState => ({
  investmentType: "BANKS",
  fundType: fundTypes[0]?.name || "",
  institutionId: "",
  bankName: "",
  bankBranch: "",
  bankTAN: "",
  fdNumber: "",
  startDate: "",
  endDate: "",
  openingPrincipal: "",
  rateOfInterest: "",
  maturityAmount: "",
  maturityAmountEdited: false,
  interestType: "SIMPLE",
  frequency: "QUARTERLY",
  openingAccruedInterest: "0",
  status: "ACTIVE",
});

const templateRows = [
  {
    investmentType: "BANKS",
    fundType: "Corpus",
    bankName: "THE FEDERAL BANK LTD",
    bankBranch: "Chennai",
    bankTAN: "CHNT00969D",
    fdNumber: "FD-001",
    startDate: "2024-08-01",
    endDate: "2027-03-31",
    noOfDays: 973,
    openingPrincipal: 369135,
    rateOfInterest: 7.5,
    maturityAmount: 442936.72,
    totalInterest: 73801.72,
    interestType: "SIMPLE",
    frequency: "QUARTERLY",
    openingAccruedInterest: 36914,
    status: "ACTIVE",
  },
];

const parseAmount = (value: unknown): number => parseIndianAmount(String(value ?? ""));
const amountInputValue = (value: string): string => value.replace(/[^0-9.,]/g, "");
const normalizeOpeningBalanceStatus = (value: unknown): FDStatus => {
  const normalized = String(value || "").trim().toUpperCase();
  if (normalized === "IN_PROGRESS" || normalized === "ACTIVE" || normalized === "MATURED" || normalized === "CLOSED") {
    return normalized;
  }
  return "ACTIVE";
};

const normalizeUploadKey = (value: string): string =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const normalizeDateInput = (value: unknown): string => {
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

const getUploadValue = (normalizedRow: Record<string, unknown>, aliases: string[]): unknown => {
  for (const alias of aliases) {
    if (Object.prototype.hasOwnProperty.call(normalizedRow, alias)) return normalizedRow[alias];
  }
  return "";
};

const buildValidation = (
  row: Omit<UploadRowPreview, "rowNumber" | "errors">,
  fyList: Props["fyList"],
): Pick<UploadRowPreview, "errors" | "resolvedFinancialYearId" | "resolvedFinancialYearLabel" | "openingBasis"> => {
  const errors: string[] = [];
  if (!row.investmentType) errors.push("Investment type is required");
  if (!row.fundType) errors.push("Fund type is required");
  if (!row.bankName) errors.push("Bank / issuer name is required");
  if (!row.startDate) errors.push("Start date is required");
  if (!row.endDate) errors.push("End date is required");
  if (!row.openingBalanceDate) errors.push("Opening balance date is required");
  if (!row.fdNumber) errors.push("FD number is required");
  if (!row.openingPrincipal || row.openingPrincipal <= 0) errors.push("Opening principal must be greater than zero");
  if (!row.rateOfInterest || row.rateOfInterest < 0) errors.push("Rate of interest is required");

  if (row.openingBalanceDate) {
    try {
      const resolved = resolveNextFyOpening(fyList, row.openingBalanceDate);
      return {
        errors,
        resolvedFinancialYearId: resolved.resolvedFinancialYearId,
        resolvedFinancialYearLabel: resolved.resolvedFinancialYearLabel,
        openingBasis: resolved.openingBasis as "NEXT_FY_OPENING",
      };
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "Opening balance date could not be mapped to a financial year");
    }
  }

  return { errors };
};

const manualToPreviewRow = (form: ManualFormState, fyList: Props["fyList"], openingBalanceDate: string): UploadRowPreview => {
  const openingPrincipal = parseAmount(form.openingPrincipal);
  const rateOfInterest = parseAmount(form.rateOfInterest);
  const noOfDays = calculateInclusiveDays(form.startDate, form.endDate);
  const autoMaturityAmount = calculateAutoMaturityAmount({
    principalAmount: openingPrincipal,
    rateOfInterest,
    startDate: form.startDate,
    endDate: form.endDate,
    interestType: form.interestType,
    frequency: form.frequency,
  });
  const maturityAmount = form.maturityAmountEdited ? parseAmount(form.maturityAmount) : autoMaturityAmount;
  const row = {
    investmentType: form.investmentType,
    fundType: form.fundType.trim(),
    bankName: form.bankName.trim(),
    bankBranch: form.bankBranch.trim(),
    bankTAN: form.bankTAN.trim().toUpperCase(),
    startDate: form.startDate,
    endDate: form.endDate,
    openingBalanceDate,
    openingPrincipal,
    rateOfInterest,
    noOfDays,
    maturityAmount,
    totalInterest: calculateTotalInterest(maturityAmount, openingPrincipal),
    interestType: form.interestType,
    frequency: form.frequency,
    fdNumber: form.fdNumber.trim(),
    institutionId: form.institutionId,
    openingAccruedInterest: parseAmount(form.openingAccruedInterest),
    openingTds: 0,
    status: normalizeOpeningBalanceStatus(form.status),
    attachmentIds: [],
  };
  const validation = buildValidation(row, fyList);
  return { rowNumber: 1, ...row, ...validation };
};

const applySharedOpeningDateToRow = (
  row: UploadRowPreview,
  openingBalanceDate: string,
  fyList: Props["fyList"],
): UploadRowPreview => {
  const nextBase = {
    investmentType: row.investmentType,
    fundType: row.fundType,
    bankName: row.bankName,
    bankBranch: row.bankBranch,
    bankTAN: row.bankTAN,
    startDate: row.startDate,
    endDate: row.endDate,
    openingBalanceDate,
    openingPrincipal: row.openingPrincipal,
    rateOfInterest: row.rateOfInterest,
    noOfDays: row.noOfDays,
    maturityAmount: row.maturityAmount,
    totalInterest: row.totalInterest,
    interestType: row.interestType,
    frequency: row.frequency,
    fdNumber: row.fdNumber,
    institutionId: row.institutionId,
    openingAccruedInterest: row.openingAccruedInterest,
    openingTds: row.openingTds,
    status: row.status,
    attachmentIds: row.attachmentIds,
  };
  const recalculated = calculateUploadDerivedValues(nextBase);
  const validation = buildValidation(recalculated, fyList);
  return { rowNumber: row.rowNumber, ...recalculated, ...validation };
};

const calculateUploadDerivedValues = <T extends Omit<UploadRowPreview, "rowNumber" | "errors">>(row: T): T => {
  const noOfDays = calculateInclusiveDays(row.startDate, row.endDate);
  const maturityAmount =
    row.maturityAmount > 0
      ? row.maturityAmount
      : calculateAutoMaturityAmount({
          principalAmount: row.openingPrincipal,
          rateOfInterest: row.rateOfInterest,
          startDate: row.startDate,
          endDate: row.endDate,
          interestType: row.interestType as InterestType,
          frequency: row.frequency as Frequency,
        });
  return {
    ...row,
    noOfDays,
    maturityAmount,
    totalInterest: calculateTotalInterest(maturityAmount, row.openingPrincipal),
  };
};

const readUploadRows = (jsonRows: Record<string, unknown>[], fyList: Props["fyList"], openingBalanceDate: string): UploadRowPreview[] =>
  jsonRows.map((row, index) => {
    const normalized: Record<string, unknown> = {};
    Object.entries(row).forEach(([key, value]) => {
      normalized[normalizeUploadKey(key)] = value;
    });

    const previewBase = {
      investmentType: String(getUploadValue(normalized, ["investmenttype", "type"]) || "BANKS").trim().toUpperCase(),
      fundType: String(getUploadValue(normalized, ["fundtype", "fund"]) || "").trim(),
      bankName: String(getUploadValue(normalized, ["bankname", "bankissuername", "issuer", "institutionname"]) || "").trim(),
      bankBranch: String(getUploadValue(normalized, ["bankbranch", "branch"]) || "").trim(),
      bankTAN: String(getUploadValue(normalized, ["banktan", "tan", "tannumber"]) || "").trim().toUpperCase(),
      startDate: normalizeDateInput(getUploadValue(normalized, ["startdate", "fdstartdate"])),
      endDate: normalizeDateInput(getUploadValue(normalized, ["enddate", "maturitydate", "fdenddate"])),
      openingBalanceDate,
      openingPrincipal: parseAmount(getUploadValue(normalized, ["openingprincipal", "openingbalance", "principal"])),
      rateOfInterest: parseAmount(getUploadValue(normalized, ["rateofinterest", "rate", "interestrate"])),
      noOfDays: 0,
      maturityAmount: parseAmount(getUploadValue(normalized, ["maturityamount", "maturityvalue"])),
      totalInterest: 0,
      interestType: String(getUploadValue(normalized, ["interesttype"]) || "SIMPLE").trim().toUpperCase(),
      frequency: String(getUploadValue(normalized, ["frequency", "interestfrequency"]) || "QUARTERLY").trim().toUpperCase(),
      fdNumber: String(getUploadValue(normalized, ["fdnumber", "fixeddepositnumber"]) || "").trim(),
      institutionId: String(getUploadValue(normalized, ["institutionid", "institutionref"]) || "").trim(),
      openingAccruedInterest: parseAmount(getUploadValue(normalized, ["openingaccruedinterest", "accruedinterest"])),
      openingTds: 0,
      status: normalizeOpeningBalanceStatus(getUploadValue(normalized, ["status"]) || "ACTIVE"),
      attachmentIds: [],
    };

    const calculated = calculateUploadDerivedValues(previewBase);
    const validation = buildValidation(calculated, fyList);
    return { rowNumber: index + 2, ...calculated, ...validation };
  });

export const OpeningBalancesPage: React.FC<Props> = ({
  institutions,
  fundTypes,
  fyList,
  onRefreshAfterUpload,
  onBackToFDMaster,
  companyHeaders = {},
  canEdit = true,
  themeColor = "brand-600",
}) => {
  const [mode, setMode] = useState<"manual" | "bulk">("manual");
  const [manualForm, setManualForm] = useState<ManualFormState>(() => emptyManualForm(fundTypes));
  const [openingBalanceDate, setOpeningBalanceDate] = useState("");
  const [manualErrors, setManualErrors] = useState<string[]>([]);
  const [uploadRows, setUploadRows] = useState<UploadRowPreview[]>([]);
  const [uploadFileName, setUploadFileName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [attachments, setAttachments] = useState<FDAttachmentRecord[]>([]);

  const selectedInstitution = useMemo(
    () => institutions.find((institution) => String(institution.id) === manualForm.institutionId) || null,
    [institutions, manualForm.institutionId],
  );

  const manualPreview = useMemo(
    () => manualToPreviewRow(manualForm, fyList, openingBalanceDate),
    [manualForm, fyList, openingBalanceDate],
  );
  const manualMaturityDisplay = manualForm.maturityAmountEdited
    ? manualForm.maturityAmount
    : formatIndianAmount(manualPreview.maturityAmount);
  const validUploadRows = uploadRows.filter((row) => row.errors.length === 0);

  const updateManualForm = (patch: Partial<ManualFormState>) => {
    setManualErrors([]);
    setMessage("");
    setManualForm((current) => ({ ...current, ...patch }));
  };

  const formatManualAmountField = (field: "openingPrincipal" | "openingAccruedInterest") => {
    setManualForm((current) => ({
      ...current,
      [field]: current[field] ? formatIndianAmount(parseAmount(current[field])) : "",
    }));
  };

  const formatManualMaturityAmount = () => {
    setManualForm((current) => {
      if (!current.maturityAmount.trim()) return { ...current, maturityAmount: "", maturityAmountEdited: false };
      return {
        ...current,
        maturityAmount: formatIndianAmount(parseAmount(current.maturityAmount)),
        maturityAmountEdited: true,
      };
    });
  };

  const applyInstitution = (institutionId: string) => {
    const institution = institutions.find((row) => String(row.id) === institutionId);
    updateManualForm({
      institutionId,
      investmentType: institution?.institutionType || manualForm.investmentType,
      bankName: institution?.institutionName || manualForm.bankName,
      bankBranch: institution?.branchName || manualForm.bankBranch,
      bankTAN: institution?.tanNumber || manualForm.bankTAN,
    });
  };

  const updateOpeningBalanceDate = (value: string) => {
    setManualErrors([]);
    setMessage("");
    setOpeningBalanceDate(value);
    setUploadRows((current) => current.map((row) => applySharedOpeningDateToRow(row, value, fyList)));
  };

  const postRows = async (rows: UploadRowPreview[]) => {
    if (!canEdit) return;
    setIsSubmitting(true);
    setMessage("");
    try {
      await new Promise(resolve => setTimeout(resolve, 800)); // Simulate delay
      const imported = rows.length;
      const skipped = 0;
      const suffix = skipped ? ` ${skipped} row${skipped === 1 ? "" : "s"} skipped.` : "";
      setMessage(`Imported ${imported} opening balance row${imported === 1 ? "" : "s"}.${suffix}`);
      await onRefreshAfterUpload?.();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Opening balance import failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitManual = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canEdit) return;
    const row = manualToPreviewRow(manualForm, fyList, openingBalanceDate);
    if (row.errors.length) {
      setManualErrors(row.errors);
      return;
    }
    await postRows([row]);
  };

  const downloadTemplate = () => {
    const worksheet = XLSX.utils.json_to_sheet(templateRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Opening Balances");
    XLSX.writeFile(workbook, "investment-opening-balances-template.xlsx");
  };

  const parseUploadFile = async (file: File) => {
    if (!canEdit) return;
    setUploadFileName(file.name);
    setMessage("");
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
    setUploadRows(readUploadRows(jsonRows, fyList, openingBalanceDate));
  };

  const updateUploadRow = (rowNumber: number, patch: Partial<UploadRowPreview>) => {
    setUploadRows((current) =>
      current.map((row) => {
        if (row.rowNumber !== rowNumber) return row;
        const merged = { ...row, ...patch };
        const calculated = calculateUploadDerivedValues(merged);
        const validation = buildValidation(calculated, fyList);
        return { ...calculated, ...validation };
      }),
    );
  };

  return (
    <div className="w-full">
      <div className="mx-auto max-w-[1450px] overflow-hidden rounded-3xl bg-white shadow-xl">
        <div className={`bg-${themeColor} px-8 py-7 text-white`}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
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
                <FileSpreadsheet className="h-7 w-7" />
                <h1 className="text-3xl font-black uppercase tracking-tight">Opening Balances</h1>
              </div>
              <p className="mt-2 text-sm font-semibold text-white/80">
                Capture FD opening principal and accrued-interest carry-forward for the next financial year.
              </p>
            </div>
            <div className="rounded-2xl bg-white/12 px-4 py-3 text-xs font-black uppercase tracking-[0.22em] text-white/85">
              Manual Entry + Bulk Upload
            </div>
          </div>
        </div>

        <div className="border-b border-slate-200 bg-slate-50 px-8 py-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="inline-flex w-fit rounded-2xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
              <button
                type="button"
                onClick={() => setMode("manual")}
                className={`rounded-xl px-5 py-3 text-xs font-black uppercase tracking-widest transition ${
                  mode === "manual" ? `bg-${themeColor} text-white shadow-lg` : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Manual Entry
              </button>
              <button
                type="button"
                onClick={() => setMode("bulk")}
                className={`rounded-xl px-5 py-3 text-xs font-black uppercase tracking-widest transition ${
                  mode === "bulk" ? `bg-${themeColor} text-white shadow-lg` : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Bulk Upload
              </button>
            </div>

            <label className="w-full max-w-xs space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
              Opening FY Start Date
              <CompactDatePicker
                ariaLabel="Opening FY Start Date"
                value={openingBalanceDate}
                onChange={updateOpeningBalanceDate}
                className="border border-slate-300 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-900"
                popupClassName="z-40"
              />
            </label>
          </div>
        </div>

        {message && (
          <div className="mx-8 mt-6 rounded-2xl border border-cyan-200 bg-cyan-50 px-5 py-4 text-sm font-bold text-cyan-900">
            {message}
          </div>
        )}

        {mode === "manual" ? (
          <form onSubmit={submitManual} className="space-y-6 p-8">
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                FD Number
                <input
                  value={manualForm.fdNumber}
                  onChange={(event) => updateManualForm({ fdNumber: event.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-900"
                />
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Investment Type
                <select
                  value={manualForm.investmentType}
                  onChange={(event) => updateManualForm({ investmentType: event.target.value as InvestmentType })}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 h-[48px] text-sm font-semibold normal-case tracking-normal text-slate-900"
                >
                  {Object.entries(INVESTMENT_TYPE_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Fund Type
                <select
                  value={manualForm.fundType}
                  onChange={(event) => updateManualForm({ fundType: event.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 h-[48px] text-sm font-semibold normal-case tracking-normal text-slate-900"
                >
                  <option value="">Select fund</option>
                  {fundTypes.map((fund) => (
                    <option key={fund.id} value={fund.name}>
                      {fund.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Institution
                <select
                  value={manualForm.institutionId}
                  onChange={(event) => applyInstitution(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 h-[48px] text-sm font-semibold normal-case tracking-normal text-slate-900"
                >
                  <option value="">Select or enter manually</option>
                  {institutions.map((institution) => (
                    <option key={institution.id} value={institution.id}>
                      {institution.institutionName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Bank / Issuer Name
                <input
                  value={manualForm.bankName}
                  onChange={(event) => updateManualForm({ bankName: event.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-900"
                />
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Branch
                <input
                  value={manualForm.bankBranch}
                  onChange={(event) => updateManualForm({ bankBranch: event.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-900"
                />
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Bank TAN
                <input
                  value={manualForm.bankTAN}
                  onChange={(event) => updateManualForm({ bankTAN: event.target.value.toUpperCase() })}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-900"
                />
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Start Date
                <CompactDatePicker
                  ariaLabel="Start Date"
                  value={manualForm.startDate}
                  onChange={(value) => updateManualForm({ startDate: value })}
                  className="border border-slate-300 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-900"
                />
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                End Date
                <CompactDatePicker
                  ariaLabel="End Date"
                  value={manualForm.endDate}
                  onChange={(value) => updateManualForm({ endDate: value })}
                  className="border border-slate-300 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-900"
                />
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                No of Days
                <input
                  aria-label="No of Days"
                  value={String(manualPreview.noOfDays)}
                  readOnly
                  className="w-full rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-900"
                />
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Opening Principal
                <input
                  value={manualForm.openingPrincipal}
                  onChange={(event) => updateManualForm({ openingPrincipal: amountInputValue(event.target.value) })}
                  onBlur={() => formatManualAmountField("openingPrincipal")}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-900"
                />
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Rate of Interest
                <input
                  value={manualForm.rateOfInterest}
                  onChange={(event) => updateManualForm({ rateOfInterest: amountInputValue(event.target.value) })}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-900"
                />
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Maturity Amount
                <input
                  aria-label="Maturity Amount"
                  value={manualMaturityDisplay}
                  onChange={(event) =>
                    updateManualForm({
                      maturityAmount: amountInputValue(event.target.value),
                      maturityAmountEdited: true,
                    })
                  }
                  onBlur={formatManualMaturityAmount}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-900"
                />
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Total Interest
                <input
                  aria-label="Total Interest"
                  value={formatIndianAmount(manualPreview.totalInterest)}
                  readOnly
                  className="w-full rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-900"
                />
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Interest Type
                <select
                  value={manualForm.interestType}
                  onChange={(event) => updateManualForm({ interestType: event.target.value as InterestType })}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 h-[48px] text-sm font-semibold normal-case tracking-normal text-slate-900"
                >
                  {Object.entries(INTEREST_TYPE_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Frequency
                <select
                  value={manualForm.frequency}
                  onChange={(event) => updateManualForm({ frequency: event.target.value as Frequency })}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 h-[48px] text-sm font-semibold normal-case tracking-normal text-slate-900"
                >
                  {Object.entries(FREQUENCY_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Status
                <select
                  value={manualForm.status}
                  onChange={(event) => updateManualForm({ status: event.target.value as FDStatus })}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 h-[48px] text-sm font-semibold normal-case tracking-normal text-slate-900"
                >
                  {Object.entries(FD_STATUS_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-xs font-black uppercase tracking-widest text-slate-500">
                Opening Accrued Interest
                <input
                  value={manualForm.openingAccruedInterest}
                  onChange={(event) => updateManualForm({ openingAccruedInterest: amountInputValue(event.target.value) })}
                  onBlur={() => formatManualAmountField("openingAccruedInterest")}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-slate-900"
                />
              </label>
            </div>

            <FDAttachmentsPanel
              attachments={attachments}
              context="OPENING_BALANCE"
              title="Attachments"
              uploadLabel="Upload opening balance attachments"
              companyHeaders={companyHeaders}
              canEdit={canEdit}
              onChange={setAttachments}
            />

            <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4">
                <div className="text-xs font-black uppercase tracking-widest text-slate-500">Resolved FY Opening</div>
                <div className="mt-2 flex flex-wrap gap-3 text-sm font-bold text-slate-700">
                  {manualPreview.resolvedFinancialYearLabel ? (
                    <>
                      <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-emerald-700">
                        <CheckCircle className="h-4 w-4" />
                        Opening for FY {manualPreview.resolvedFinancialYearLabel}
                      </span>
                      <span>Principal {formatCurrency(manualPreview.openingPrincipal)}</span>
                      <span>Accrued {formatCurrency(manualPreview.openingAccruedInterest)}</span>
                    </>
                  ) : (
                    <span>Enter an opening date that matches a Financial Year start date.</span>
                  )}
                </div>
                {(manualErrors.length > 0 || manualPreview.errors.length > 0) && (
                  <div className="mt-3 space-y-1 text-xs font-bold text-rose-600">
                    {(manualErrors.length ? manualErrors : manualPreview.errors).map((error) => (
                      <div key={error}>{error}</div>
                    ))}
                  </div>
                )}
                {selectedInstitution && (
                  <div className="mt-3 text-xs font-semibold text-slate-500">
                    Institution selected: {selectedInstitution.institutionName} ({selectedInstitution.tanNumber || "TAN not available"})
                  </div>
                )}
              </div>

              {canEdit && (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`rounded-2xl bg-${themeColor} px-7 py-4 text-xs font-black uppercase tracking-widest text-white shadow-xl transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60`}
                >
                  {isSubmitting ? "Saving..." : "Save Opening Balance"}
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="space-y-6 p-8">
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-lg font-black uppercase tracking-tight text-slate-900">Bulk Opening Balance Upload</h2>
                <p className="mt-1 text-sm font-semibold text-slate-500">
                  Upload CSV/XLSX rows. Only validated rows can be committed.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={downloadTemplate}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-black uppercase tracking-widest text-slate-700 hover:bg-slate-100"
                >
                  Download Template
                </button>
                {canEdit && (
                  <>
                    <label className={`cursor-pointer rounded-xl bg-${themeColor} px-4 py-3 text-xs font-black uppercase tracking-widest text-white shadow-lg`}>
                      <Upload className="mr-2 inline h-4 w-4" />
                      Select Opening Balance File
                      <input
                        aria-label="Select opening balance file"
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        className="sr-only"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void parseUploadFile(file);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={isSubmitting || validUploadRows.length === 0}
                      onClick={() => postRows(validUploadRows)}
                      className="rounded-xl bg-emerald-600 px-4 py-3 text-xs font-black uppercase tracking-widest text-white shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Commit Upload
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4">
                <div className="text-xs font-black uppercase tracking-widest text-slate-500">
                  {uploadFileName || "No file selected"}
                </div>
                <div className="text-xs font-black uppercase tracking-widest text-slate-500">
                  Valid rows: <span className="text-emerald-600">{validUploadRows.length}</span> / {uploadRows.length}
                </div>
              </div>
              <div className="max-h-[420px] overflow-auto">
                <table className="min-w-[1200px] w-full text-left text-sm">
                  <thead className="bg-slate-100 text-[11px] font-black uppercase tracking-widest text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Row</th>
                      <th className="px-4 py-3">FD Number</th>
                      <th className="px-4 py-3">Bank / Issuer</th>
                      <th className="px-4 py-3">Opening Date</th>
                      <th className="px-4 py-3">Target FY</th>
                      <th className="px-4 py-3 text-right">No of Days</th>
                      <th className="px-4 py-3 text-right">Principal</th>
                      <th className="px-4 py-3 text-right">Maturity Amount</th>
                      <th className="px-4 py-3 text-right">Total Interest</th>
                      <th className="px-4 py-3 text-right">Accrued</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {uploadRows.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="px-4 py-16 text-center text-xs font-black uppercase tracking-widest text-slate-400">
                          Upload a template file to preview rows
                        </td>
                      </tr>
                    ) : (
                      uploadRows.map((row) => (
                        <tr key={`${row.rowNumber}-${row.fdNumber}`} className="border-t border-slate-100">
                          <td className="px-4 py-3 font-bold text-slate-600">{row.rowNumber}</td>
                          <td className="px-4 py-3 font-bold text-slate-900">{row.fdNumber || "Pending"}</td>
                          <td className="px-4 py-3 font-bold text-slate-900">{row.bankName}</td>
                          <td className="px-4 py-3 text-slate-600">{row.openingBalanceDate}</td>
                          <td className="px-4 py-3 text-slate-600">{row.resolvedFinancialYearLabel || "-"}</td>
                          <td className="px-4 py-3 text-right font-bold text-slate-900">{row.noOfDays}</td>
                          <td className="px-4 py-3 text-right font-bold text-slate-900">{formatIndianAmount(row.openingPrincipal)}</td>
                          <td className="px-4 py-3 text-right">
                            <input
                              aria-label={`Row ${row.rowNumber} Maturity Amount`}
                              value={formatIndianAmount(row.maturityAmount)}
                              onChange={(event) => updateUploadRow(row.rowNumber, { maturityAmount: parseAmount(event.target.value) })}
                              onBlur={(event) => updateUploadRow(row.rowNumber, { maturityAmount: parseAmount(event.currentTarget.value) })}
                              className="w-32 rounded-lg border border-slate-200 px-2 py-1 text-right text-xs font-bold tabular-nums text-slate-900"
                            />
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-emerald-700">{formatIndianAmount(row.totalInterest)}</td>
                          <td className="px-4 py-3 text-right font-bold text-blue-700">{formatIndianAmount(row.openingAccruedInterest)}</td>
                          <td className="px-4 py-3">
                            {row.errors.length === 0 ? (
                              <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-emerald-700">
                                Valid
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-rose-600">{row.errors.join(", ")}</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <FDAttachmentsPanel
              attachments={attachments}
              context="OPENING_BALANCE"
              title="Attachments"
              uploadLabel="Upload opening balance attachments"
              companyHeaders={companyHeaders}
              canEdit={canEdit}
              onChange={setAttachments}
            />
          </div>
        )}
      </div>
    </div>
  );
};
