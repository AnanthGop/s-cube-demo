const normalizePageSize = (pageSize) => {
  const parsed = Number(pageSize || 0);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 10;
};

const clampPage = (currentPage, totalPages) => {
  const parsed = Number(currentPage || 0);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, Math.max(1, totalPages));
};

export const buildPaginationState = ({
  rows = [],
  currentPage = 1,
  pageSize = 10,
  disablePagination = false,
}) => {
  const safeRows = Array.isArray(rows) ? rows : [];
  if (disablePagination) {
    return {
      currentPage: 1,
      pageSize: normalizePageSize(pageSize),
      totalPages: 1,
      pageStartIndex: 0,
      pageEndIndex: safeRows.length,
      paginatedRows: safeRows,
    };
  }

  const safePageSize = normalizePageSize(pageSize);
  const totalPages = Math.max(1, Math.ceil(safeRows.length / safePageSize));
  const safeCurrentPage = clampPage(currentPage, totalPages);
  const pageStartIndex = safeRows.length === 0 ? 0 : (safeCurrentPage - 1) * safePageSize;
  const pageEndIndex = Math.min(safeRows.length, safeCurrentPage * safePageSize);

  return {
    currentPage: safeCurrentPage,
    pageSize: safePageSize,
    totalPages,
    pageStartIndex,
    pageEndIndex,
    paginatedRows: safeRows.slice(pageStartIndex, pageEndIndex),
  };
};

export const buildSoftDeleteConfirmationMessage = ({
  count,
  nounSingular,
  nounPlural,
  subjectSingular,
  subjectPlural,
}) => {
  const safeCount = Number.isFinite(Number(count)) ? Number(count) : 0;
  const isPlural = safeCount !== 1;
  const noun = isPlural ? nounPlural : nounSingular;
  const subject = isPlural ? subjectPlural : subjectSingular;
  return `Are you sure you want to delete ${safeCount} selected ${noun}? This will mark the selected ${subject} inactive and remove only unposted recurring schedule rows.`;
};

export const toggleVisibleColumn = ({
  visibleKeys,
  key,
  lockedKeys = new Set(),
}) => {
  const next = new Set(visibleKeys || []);
  const normalizedKey = String(key || "");
  if (!normalizedKey) return next;

  if (next.has(normalizedKey)) {
    if (lockedKeys.has(normalizedKey)) return next;
    next.delete(normalizedKey);
    return next;
  }

  next.add(normalizedKey);
  return next;
};

export const getVisibleColumns = ({ columns = [], visibleKeys = new Set() }) =>
  (Array.isArray(columns) ? columns : []).filter((column) =>
    visibleKeys.has(column?.key),
  );
