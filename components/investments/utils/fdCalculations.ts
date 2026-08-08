import { FixedDeposit } from "../types";

export const formatCurrency = (amount: number | null | undefined): string => {
  const n = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(n);
};

export const formatIndianAmount = (amount: number | null | undefined): string => {
  const n = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
};

export const parseIndianAmount = (value: string | number | null | undefined): number => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const normalized = String(value ?? "")
    .replace(/,/g, "")
    .replace(/[^\d.-]/g, "")
    .trim();
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
};

const round2 = (value: number): number =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

const BUSINESS_DATE_TIME_ZONE = "Asia/Kolkata";
const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pad2 = (value: string | number): string => String(value).padStart(2, "0");

const getBusinessDateParts = (value: string): { year: string; month: string; day: string } | null => {
  const raw = String(value || "").trim();
  if (!raw) return null;

  const isoDateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateOnly) {
    const [, year, month, day] = isoDateOnly;
    return { year, month, day };
  }

  const ddmmyyyy = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ddmmyyyy) {
    const [, day, month, year] = ddmmyyyy;
    return { year, month: pad2(month), day: pad2(day) };
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: BUSINESS_DATE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const partMap = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  if (!partMap.year || !partMap.month || !partMap.day) return null;
  return { year: partMap.year, month: partMap.month, day: partMap.day };
};

export const formatDateDDMMYYYY = (value: string): string => {
  const parts = getBusinessDateParts(value);
  if (!parts) return value || "";
  const monthIndex = Number(parts.month) - 1;
  const month = MONTH_LABELS[monthIndex];
  if (!month) return value || "";
  return `${parts.day}-${month}-${parts.year}`;
};

export const toIsoDate = (value: string): string => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parts = getBusinessDateParts(raw);
  if (!parts) return "";
  return `${parts.year}-${parts.month}-${parts.day}`;
};

export const daysBetween = (startIso: string, endIso: string): number => {
  if (!startIso || !endIso) return 0;
  const s = new Date(startIso).getTime();
  const e = new Date(endIso).getTime();
  return Math.max(0, Math.ceil((e - s) / (1000 * 60 * 60 * 24)));
};

const parseIsoDateAtUtc = (value: string): number | null => {
  const iso = toIsoDate(value);
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [, year, month, day] = match;
  return Date.UTC(Number(year), Number(month) - 1, Number(day));
};

export const calculateInclusiveDays = (startDate: string, endDate: string): number => {
  const start = parseIsoDateAtUtc(startDate);
  const end = parseIsoDateAtUtc(endDate);
  if (start == null || end == null || end < start) return 0;
  return Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
};

const frequencyDivisor = (frequency: FixedDeposit["frequency"]): number => {
  if (frequency === "MONTHLY") return 12;
  if (frequency === "QUARTERLY") return 4;
  if (frequency === "HALF_YEARLY") return 2;
  return 1;
};

export const calculateAutoMaturityAmount = (
  fd: Pick<FixedDeposit, "principalAmount" | "rateOfInterest" | "startDate" | "endDate" | "interestType" | "frequency">,
): number => {
  const principal = Number(fd.principalAmount || 0);
  const rate = Number(fd.rateOfInterest || 0);
  const noOfDays = calculateInclusiveDays(fd.startDate, fd.endDate);
  if (principal <= 0 || rate < 0 || noOfDays <= 0) return round2(principal);

  const years = noOfDays / 365;
  if (fd.interestType === "CUMULATIVE") {
    const divisor = frequencyDivisor(fd.frequency);
    return round2(principal * Math.pow(1 + rate / 100 / divisor, divisor * years));
  }

  return round2(principal + (principal * rate * noOfDays) / (100 * 365));
};

export const resolveMaturityAmount = (
  fd: Pick<FixedDeposit, "principalAmount" | "rateOfInterest" | "startDate" | "endDate" | "interestType" | "frequency" | "maturityValue">,
): number => {
  const override = Number(fd.maturityValue);
  return Number.isFinite(override) && override > 0 ? round2(override) : calculateAutoMaturityAmount(fd);
};

export const calculateTotalInterest = (
  maturityAmount: number | null | undefined,
  principalAmount: number | null | undefined,
): number => round2(Number(maturityAmount || 0) - Number(principalAmount || 0));

export interface FDMetrics {
  totalInterest: number;
  maturityAmount: number;
  daysCompleted: number;
  daysRemaining: number;
  currentValue: number;
  isMatured: boolean;
}

export const calculateFDMetrics = (fd: FixedDeposit, asOfDate?: string): FDMetrics => {
  const totalDays = calculateInclusiveDays(fd.startDate, fd.endDate);
  const today = asOfDate || new Date().toISOString().split("T")[0];
  const completed = daysBetween(fd.startDate, today);
  const daysCompleted = Math.min(completed, totalDays);
  const daysRemaining = Math.max(0, totalDays - daysCompleted);
  const completedYears = daysCompleted / 365;

  const maturityAmount = resolveMaturityAmount(fd);
  let totalInterest = calculateTotalInterest(maturityAmount, fd.principalAmount);
  let currentValue = fd.principalAmount;

  if (fd.interestType === "SIMPLE") {
    const accrued = (fd.principalAmount * fd.rateOfInterest * completedYears) / 100;
    currentValue = fd.principalAmount + accrued;
  } else {
    const compoundingFrequency = frequencyDivisor(fd.frequency);
    if (completedYears > 0) {
      currentValue = fd.principalAmount * Math.pow(
        1 + fd.rateOfInterest / 100 / compoundingFrequency,
        compoundingFrequency * completedYears,
      );
    }
  }

  const isMatured = new Date(fd.endDate).getTime() <= Date.now();

  return {
    totalInterest: round2(totalInterest),
    maturityAmount: round2(maturityAmount),
    daysCompleted,
    daysRemaining,
    currentValue: round2(currentValue),
    isMatured,
  };
};
