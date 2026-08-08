import { FixedDeposit, Frequency, InterestScheduleRow, InterestType } from "../types";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

const addMonths = (date: Date, months: number): Date => {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
};

const daysDiff = (a: Date, b: Date): number =>
  Math.ceil((b.getTime() - a.getTime()) / MS_PER_DAY);

const toIsoDate = (d: Date): string => d.toISOString().split("T")[0];

const normalizeDate = (value: unknown): string => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return toIsoDate(value);
  }
  const text = String(value || "").trim();
  if (!text) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const ddMmYyyy = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ddMmYyyy) {
    const [, dd, mm, yyyy] = ddMmYyyy;
    return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? "" : toIsoDate(parsed);
};

const roundCurrency = (amount: number): number =>
  Math.round((amount + Number.EPSILON) * 100) / 100;

const financialYearLabel = (fy: any): string =>
  String(fy?.name || fy?.fyLabel || fy?.fy || fy?.label || "").trim();

const frequencyIncrementMonths = (f: Frequency): number => {
  switch (f) {
    case "MONTHLY": return 1;
    case "QUARTERLY": return 3;
    case "HALF_YEARLY": return 6;
    case "ANNUAL": return 12;
    default: return 0;
  }
};

const frequencyDivisor = (f: Frequency): number => {
  switch (f) {
    case "MONTHLY": return 12;
    case "QUARTERLY": return 4;
    case "HALF_YEARLY": return 2;
    case "ANNUAL": return 1;
    default: return 1;
  }
};

export const generatePaymentSchedule = (fd: FixedDeposit): InterestScheduleRow[] => {
  if (!fd.startDate || !fd.endDate || fd.principalAmount <= 0) return [];
  const start = new Date(fd.startDate);
  const end = new Date(fd.endDate);
  const principal = fd.principalAmount;
  const rate = fd.rateOfInterest;
  const rows: InterestScheduleRow[] = [];
  let nextId = 1;

  if (fd.interestType === "SIMPLE") {
    if (fd.frequency === "MATURITY") {
      let yearStart = new Date(start);
      let yearEnd = addMonths(yearStart, 12);
      let dayNumber = 1;
      while (yearStart < end) {
        if (yearEnd > end) yearEnd = new Date(end);
        const periodDays = daysDiff(yearStart, yearEnd);
        const interest = (principal * rate * periodDays) / (100 * 365);
        rows.push({
          id: nextId++,
          fdId: fd.id,
          calculationDate: toIsoDate(yearEnd),
          beginningBalance: principal,
          dailyInterest: interest,
          endingBalance: principal,
          interestEarned: interest,
          interestPaid: null,
          tdsAmount: null,
          netInterest: null,
          paymentReceived: false,
          interestType: "SIMPLE",
          rowKind: "PERIODIC",
          dayNumber: dayNumber++,
          isPaymentDate: true,
        });
        yearStart = new Date(yearEnd);
        yearEnd = addMonths(yearStart, 12);
      }
      return rows;
    }

    const incrementMonths = frequencyIncrementMonths(fd.frequency);
    const requiredDays = incrementMonths * 30;
    let periodStart = new Date(start);
    let periodEnd = addMonths(periodStart, incrementMonths);
    let dayNumber = 1;

    while (periodStart < end) {
      let incomplete = false;
      if (periodEnd > end) {
        const diffDays = Math.abs(daysDiff(end, periodEnd));
        if (diffDays > 2) incomplete = true;
        periodEnd = new Date(end);
      }
      const periodDays = daysDiff(periodStart, periodEnd);
      const annualInterest = (principal * rate) / 100;
      const divisor = frequencyDivisor(fd.frequency);
      const interest = incomplete
        ? (principal * rate * periodDays) / (100 * 365)
        : annualInterest / divisor;

      rows.push({
        id: nextId++,
        fdId: fd.id,
        calculationDate: toIsoDate(periodEnd),
        beginningBalance: principal,
        dailyInterest: interest,
        endingBalance: principal,
        interestEarned: interest,
        interestPaid: null,
        tdsAmount: null,
        netInterest: null,
        paymentReceived: false,
        interestType: "SIMPLE",
        rowKind: "PERIODIC",
        dayNumber: dayNumber++,
        isPaymentDate: true,
      });

      periodStart = new Date(periodEnd);
      periodEnd = addMonths(periodStart, incrementMonths);
      if (requiredDays === 0) break;
    }
    return rows;
  }

  // CUMULATIVE: compound at the configured frequency, but only show FY-boundary or maturity rows.
  const divisor = frequencyDivisor(fd.frequency);
  const totalYears = daysDiff(start, end) / 365;
  const maturityValue = principal * Math.pow(1 + rate / 100 / divisor, divisor * totalYears);
  rows.push({
    id: nextId++,
    fdId: fd.id,
    calculationDate: toIsoDate(end),
    beginningBalance: principal,
    dailyInterest: maturityValue - principal,
    endingBalance: maturityValue,
    interestEarned: maturityValue - principal,
    interestPaid: null,
    tdsAmount: null,
    netInterest: null,
    paymentReceived: false,
    interestType: "CUMULATIVE",
    rowKind: "PERIODIC",
    dayNumber: 1,
    isPaymentDate: true,
  });
  return rows;
};

export interface FYWindow {
  yearLabel: string;
  startIso: string;
  endIso: string;
}

export const buildFYWindows = (
  startMonth: number,
  endMonth: number,
  fromYear: number,
  toYear: number,
): FYWindow[] => {
  const windows: FYWindow[] = [];
  for (let y = fromYear; y <= toYear; y += 1) {
    let startDate: Date;
    let endDate: Date;
    if (startMonth <= endMonth) {
      startDate = new Date(y, startMonth - 1, 1);
      endDate = new Date(y, endMonth, 0);
      windows.push({
        yearLabel: `${y}`,
        startIso: toIsoDate(startDate),
        endIso: toIsoDate(endDate),
      });
    } else {
      startDate = new Date(y, startMonth - 1, 1);
      endDate = new Date(y + 1, endMonth, 0);
      windows.push({
        yearLabel: `${y}-${String((y + 1) % 100).padStart(2, "0")}`,
        startIso: toIsoDate(startDate),
        endIso: toIsoDate(endDate),
      });
    }
  }
  return windows;
};

export const sumInterestInWindow = (
  rows: InterestScheduleRow[],
  startIso: string,
  endIso: string,
): { gross: number; tds: number; net: number; paid: number } => {
  let gross = 0;
  let tds = 0;
  let paid = 0;
  rows.forEach((r) => {
    if (r.rowKind === "OPENING") return;
    if (r.calculationDate >= startIso && r.calculationDate <= endIso) {
      gross += r.interestEarned || 0;
      tds += r.tdsAmount || 0;
      paid += r.interestPaid || 0;
    }
  });
  return { gross, tds, net: paid - tds, paid };
};

export const getFinancialYearFromDate = (
  dateIso: string,
  fyList: any[]
): any | null => {
  const normalizedDate = normalizeDate(dateIso);
  if (!normalizedDate) return null;
  for (const fy of fyList) {
    const startDate = normalizeDate(fy.startDate || fy.start_date);
    const endDate = normalizeDate(fy.endDate || fy.end_date);
    if (startDate && endDate && normalizedDate >= startDate && normalizedDate <= endDate) {
      return fy;
    }
  }
  return null;
};

export const applyTdsToSchedule = (
  rows: InterestScheduleRow[],
  tdsRules: any[],
  fyList: any[]
): InterestScheduleRow[] => {
  const rowFyLabels = new Map<number, string>();
  const fyGrossTotals: Record<string, number> = {};

  rows.forEach((row, index) => {
    if (row.rowKind === "OPENING") return;
    const fy = getFinancialYearFromDate(row.calculationDate, fyList);
    const fyName = financialYearLabel(fy);
    if (!fyName) return;
    rowFyLabels.set(index, fyName);
    fyGrossTotals[fyName] = (fyGrossTotals[fyName] || 0) + (Number(row.interestEarned) || 0);
  });

  return rows.map((row, index) => {
    if (row.rowKind === "OPENING") return row;

    const paidAmount = Number(row.interestPaid);
    if (!Number.isFinite(paidAmount) || paidAmount <= 0) {
      return {
        ...row,
        tdsAmount: null,
        netInterest: null,
      };
    }

    const fyName = rowFyLabels.get(index) || "";
    const rule = tdsRules.find(
      (r) =>
        String(r.fy || "").trim() === fyName &&
        String(r.status || "Active").trim().toLowerCase() === "active",
    );
    const rate = Number(rule?.rate);
    const threshold = Number(rule?.threshold);
    const fyGross = fyGrossTotals[fyName] || 0;
    const isTdsApplicable =
      rule && Number.isFinite(rate) && Number.isFinite(threshold) && fyGross > threshold;
    const tdsAmount = isTdsApplicable ? roundCurrency(paidAmount * (rate / 100)) : 0;

    return {
      ...row,
      tdsAmount,
      netInterest: roundCurrency(paidAmount - tdsAmount),
    };
  });
};
