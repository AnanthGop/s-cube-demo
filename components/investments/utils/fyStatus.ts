export type FinancialYearStatus = "OPEN" | "CLOSE";

interface FinancialYearLike {
  status?: string | null;
}

/**
 * Financial Year master status is the only source of truth.
 * Missing/unknown values default to OPEN.
 */
export const resolveFinancialYearStatus = (fy: FinancialYearLike): FinancialYearStatus => {
  const normalized = String(fy.status || "").trim().toLowerCase();

  if (normalized === "close" || normalized === "closed") {
    return "CLOSE";
  }

  if (normalized === "open" || normalized === "active") {
    return "OPEN";
  }

  return "OPEN";
};

