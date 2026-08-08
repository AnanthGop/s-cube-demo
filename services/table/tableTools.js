import * as XLSX from "xlsx";

const clean = (value) => String(value ?? "").trim();

const flattenSearchValue = (value) => {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) {
    return value.map((item) => flattenSearchValue(item)).filter(Boolean).join(" ");
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : value.toISOString();
  }
  if (typeof value === "object") {
    return Object.values(value)
      .map((item) => flattenSearchValue(item))
      .filter(Boolean)
      .join(" ");
  }
  return clean(value);
};

const normalizeSearchText = (value) =>
  flattenSearchValue(value).toLowerCase().replace(/\s+/g, " ").trim();

export const filterRowsByQuery = (rows, query, projector) => {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return rows;

  const queryTerms = normalizedQuery.split(" ");
  return (rows || []).filter((row) => {
    const haystack = normalizeSearchText(
      typeof projector === "function" ? projector(row) : row,
    );
    return queryTerms.every((term) => haystack.includes(term));
  });
};

export const buildWorksheetRows = (rows, columns) =>
  (rows || []).map((row) => {
    const next = {};
    (columns || []).forEach((column) => {
      const rawValue =
        typeof column.value === "function" ? column.value(row) : row?.[column.value];
      next[column.header] = Array.isArray(rawValue)
        ? rawValue.map((item) => flattenSearchValue(item)).filter(Boolean).join(", ")
        : flattenSearchValue(rawValue);
    });
    return next;
  });

export const sanitizeExcelFileName = (value) => {
  const normalized = clean(value)
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const base = normalized || "export";
  return base.toLowerCase().endsWith(".xlsx") ? base : `${base}.xlsx`;
};

export const exportRowsToExcel = ({
  rows,
  columns,
  fileName,
  sheetName = "Sheet1",
}) => {
  const worksheetRows = buildWorksheetRows(rows, columns);
  const worksheet = XLSX.utils.json_to_sheet(worksheetRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, clean(sheetName) || "Sheet1");
  XLSX.writeFile(workbook, sanitizeExcelFileName(fileName));
};
