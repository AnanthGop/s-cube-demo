const clean = (value: unknown) => String(value ?? "").trim();

export const toIsoDate = (value: unknown): string => {
  if (!value) return "";
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "";
    return value.toISOString().slice(0, 10);
  }

  const raw = clean(value);
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    const [day, month, year] = raw.split("/");
    return `${year}-${month}-${day}`;
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
};

export const getFinancialYearLabelForDate = (value: unknown): string => {
  const isoDate = toIsoDate(value);
  if (!isoDate) return "";
  const [yearText, monthText] = isoDate.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return "";
  const startYear = month >= 4 ? year : year - 1;
  return `${startYear}-${startYear + 1}`;
};

const normalizeFinancialYearLabel = (row?: {
  fy_label?: string;
  label?: string;
  name?: string;
  financialYearLabel?: string;
}) =>
  clean(row?.fy_label || row?.label || row?.name || row?.financialYearLabel);

export const formatMonthKeyLabel = (
  monthKey: string,
  format: "short" | "long" = "short",
) => {
  const match = clean(monthKey).match(/^(\d{4})-(\d{2})$/);
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = new Date(year, month - 1, 1);
  if (Number.isNaN(date.getTime())) return "";

  if (format === "long") {
    return date.toLocaleString("en-US", {
      month: "long",
      year: "numeric",
    });
  }

  return date.toLocaleString("en-US", {
    month: "short",
    year: "2-digit",
  });
};

export const buildFinancialYearOptions = (
  financialYears: Array<{
    fy_label?: string;
    label?: string;
    name?: string;
    financialYearLabel?: string;
  }> = [],
): Array<{ value: string; label: string }> => {
  const seen = new Set<string>();
  return financialYears
    .map((row) => normalizeFinancialYearLabel(row))
    .filter((label) => {
      if (!label || seen.has(label)) return false;
      seen.add(label);
      return true;
    })
    .map((label) => ({
      value: label,
      label,
    }));
};

export const buildFinancialYearMonthOptions = (
  financialYearLabel: string,
): Array<{ monthKey: string; label: string; longLabel: string }> => {
  const match = clean(financialYearLabel).match(/^(\d{4})-(\d{4})$/);
  if (!match) return [];

  const startYear = Number(match[1]);
  const labels = [
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
    "Jan",
    "Feb",
    "Mar",
  ];
  const monthDefs = [
    { month: 4, year: startYear },
    { month: 5, year: startYear },
    { month: 6, year: startYear },
    { month: 7, year: startYear },
    { month: 8, year: startYear },
    { month: 9, year: startYear },
    { month: 10, year: startYear },
    { month: 11, year: startYear },
    { month: 12, year: startYear },
    { month: 1, year: startYear + 1 },
    { month: 2, year: startYear + 1 },
    { month: 3, year: startYear + 1 },
  ];

  return monthDefs.map((entry, index) => {
    const monthKey = `${entry.year}-${String(entry.month).padStart(2, "0")}`;
    return {
      monthKey,
      label:
        formatMonthKeyLabel(monthKey, "short") ||
        `${labels[index]} ${String(entry.year).slice(-2)}`,
      longLabel: formatMonthKeyLabel(monthKey, "long"),
    };
  });
};

export const getDefaultMonthKeyForFinancialYear = (
  financialYearLabel: string,
  asOfDate: Date | string = new Date(),
) => {
  const monthOptions = buildFinancialYearMonthOptions(financialYearLabel);
  if (!monthOptions.length) return "";

  const todayMonthKey = toIsoDate(asOfDate).slice(0, 7);
  const matchingOption = monthOptions.find(
    (option) => option.monthKey === todayMonthKey,
  );

  return matchingOption?.monthKey || monthOptions[0].monthKey;
};

export const filterReviewRowsBySelection = (
  rows: Array<{ date?: string }> = [],
  selection?: {
    selectedFinancialYear?: string;
    selectedMonthKey?: string;
  },
) => {
  const selectedFinancialYear = clean(selection?.selectedFinancialYear);
  const selectedMonthKey = clean(selection?.selectedMonthKey);

  return rows.filter((row) => {
    const isoDate = toIsoDate(row?.date);
    if (!isoDate) return false;
    const monthKey = isoDate.slice(0, 7);
    const financialYearLabel = getFinancialYearLabelForDate(isoDate);
    if (
      selectedFinancialYear &&
      financialYearLabel !== selectedFinancialYear
    ) {
      return false;
    }
    if (selectedMonthKey && monthKey !== selectedMonthKey) return false;
    return true;
  });
};

export const getReviewQueueDefaultSelection = ({
  financialYears = [],
  asOfDate = new Date(),
}: {
  financialYears?: Array<{
    fy_label?: string;
    label?: string;
    name?: string;
    financialYearLabel?: string;
  }>;
  asOfDate?: Date;
}) => {
  const todayFy = getFinancialYearLabelForDate(asOfDate);
  const monthKey = toIsoDate(asOfDate).slice(0, 7);
  const availableLabels = new Set(
    financialYears.map(normalizeFinancialYearLabel).filter(Boolean),
  );

  const selectedFinancialYear =
    (todayFy && availableLabels.has(todayFy) && todayFy) ||
    normalizeFinancialYearLabel(financialYears[0]) ||
    "";

  return {
    selectedFinancialYear,
    selectedMonthKey: monthKey,
  };
};

export const getResolvedReviewQueueSelection = ({
  financialYears = [],
  selectedFinancialYear = "",
  selectedMonthKey = "",
  asOfDate = new Date(),
}: {
  financialYears?: Array<{
    fy_label?: string;
    label?: string;
    name?: string;
    financialYearLabel?: string;
  }>;
  selectedFinancialYear?: string;
  selectedMonthKey?: string;
  asOfDate?: Date | string;
}) => {
  const financialYearOptions = buildFinancialYearOptions(financialYears);
  const defaultSelection = getReviewQueueDefaultSelection({
    financialYears,
    asOfDate: new Date(asOfDate),
  });

  const validFinancialYears = new Set(
    financialYearOptions.map((option) => option.value),
  );

  const nextFinancialYear =
    (clean(selectedFinancialYear) &&
      validFinancialYears.has(clean(selectedFinancialYear)) &&
      clean(selectedFinancialYear)) ||
    defaultSelection.selectedFinancialYear ||
    financialYearOptions[0]?.value ||
    "";

  const monthOptions = buildFinancialYearMonthOptions(nextFinancialYear);
  const validMonths = new Set(monthOptions.map((option) => option.monthKey));
  const defaultMonth = getDefaultMonthKeyForFinancialYear(
    nextFinancialYear,
    asOfDate,
  );

  const nextMonthKey =
    (clean(selectedMonthKey) &&
      validMonths.has(clean(selectedMonthKey)) &&
      clean(selectedMonthKey)) ||
    defaultMonth;

  return {
    selectedFinancialYear: nextFinancialYear,
    selectedMonthKey: nextMonthKey,
  };
};
