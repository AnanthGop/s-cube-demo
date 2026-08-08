/**
 * Single, shared voucher-numbering utility.
 *
 * Replaces the 5+ ad-hoc conventions that used to coexist (EV-###, EV-DMY-###,
 * TEV-###, EV-YYYYMM-CODE, buildVoucherRef, ...). Every voucher number is now
 * `${prefix}-YYYYMM-####`, e.g. `EV-202604-0001` / `PV-202604-0001`, where the
 * 4-digit sequence is unique within that prefix+month across `existingIds`.
 */

export type VoucherPrefix = "EV" | "PV" | "BV";

/** Convert a DD/MM/YYYY (or ISO YYYY-MM-DD) date string to `YYYYMM`. */
export const toYearMonth = (date: string): string => {
  const raw = String(date || "").trim();

  // DD/MM/YYYY
  const slash = raw.split("/");
  if (slash.length === 3) {
    const [dd, mm, yyyy] = slash;
    if (yyyy && yyyy.length === 4 && mm) {
      return `${yyyy}${mm.padStart(2, "0")}`;
    }
  }

  // ISO YYYY-MM-DD
  const dash = raw.split("-");
  if (dash.length === 3 && dash[0].length === 4) {
    return `${dash[0]}${dash[1].padStart(2, "0")}`;
  }

  return "000000";
};

/**
 * Mint the next voucher number for a given prefix + date, unique across the
 * supplied existing ids (typically the current ledger's ids).
 */
export const mintVoucherNo = (
  prefix: VoucherPrefix,
  date: string,
  existingIds: Array<string | undefined | null> = [],
): string => {
  const ym = toYearMonth(date);
  const stem = `${prefix}-${ym}-`;

  let max = 0;
  for (const id of existingIds) {
    if (typeof id !== "string" || !id.startsWith(stem)) continue;
    const seq = parseInt(id.slice(stem.length), 10);
    if (!Number.isNaN(seq) && seq > max) max = seq;
  }

  return `${stem}${String(max + 1).padStart(4, "0")}`;
};

/** Extract ids from an array of ledger rows (defensive against non-arrays). */
export const idsOf = (rows: unknown): string[] =>
  Array.isArray(rows)
    ? rows
        .map((r) => (r && typeof r === "object" ? (r as any).id : undefined))
        .filter((v): v is string => typeof v === "string")
    : [];
