const pad = (value) => String(value).padStart(2, "0");

export const normalizeDateValue = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const match = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return "";
  const [, dd, mm, yyyy] = match;
  return `${yyyy}-${pad(mm)}-${pad(dd)}`;
};

const addDays = (isoDate, days) => {
  const normalized = normalizeDateValue(isoDate);
  if (!normalized) return "";
  const date = new Date(`${normalized}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  date.setUTCDate(date.getUTCDate() + days);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

const normalizeFinancialYear = (row) => {
  const startDate = normalizeDateValue(row?.startDate || row?.start_date);
  const endDate = normalizeDateValue(row?.endDate || row?.end_date);
  return {
    id: row?.id ?? null,
    label: String(row?.name || row?.fyLabel || row?.fy_label || row?.label || row?.id || "").trim(),
    startDate,
    endDate,
  };
};

export const getOpeningScheduleStartDate = (openingBalanceDate) => normalizeDateValue(openingBalanceDate);

export const resolveNextFyOpening = (financialYears, openingBalanceDate) => {
  const asOnDate = normalizeDateValue(openingBalanceDate);
  if (!asOnDate) {
    throw new Error("openingBalanceDate is required");
  }

  const normalizedYears = (Array.isArray(financialYears) ? financialYears : [])
    .map(normalizeFinancialYear)
    .filter((row) => row.startDate && row.endDate)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  const openingYear = normalizedYears.find((row) => row.startDate === asOnDate);
  if (!openingYear) {
    throw new Error("openingBalanceDate must match a financial year start date");
  }

  const snapshotDate = addDays(asOnDate, -1);
  const snapshotYear = normalizedYears.find((row) => row.endDate === snapshotDate);
  if (!snapshotYear) {
    throw new Error("No previous financial year found for the provided openingBalanceDate");
  }

  return {
    openingBasis: "NEXT_FY_OPENING",
    resolvedFinancialYearId: openingYear.id,
    resolvedFinancialYearLabel: openingYear.label,
    snapshotFinancialYearId: snapshotYear.id,
    snapshotFinancialYearLabel: snapshotYear.label,
    snapshotDate,
    scheduleStartDate: asOnDate,
  };
};
