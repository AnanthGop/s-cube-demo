/**
 * Shared per-financial-year TDS resolver used by the rent and consultant
 * voucher-schedule generators.
 *
 * Encodes the rule: for a given FY, if that FY's total for the payee crosses the
 * section threshold, TDS is applicable for that FY. The rate/threshold come from
 * the `admin_tds` rules for that FY + section, with:
 *   - a fallback to the most-recent prior-FY rule of the same section (so a FY
 *     that has no rule yet still deducts), then to a statutory default; and
 *   - the payee record's own rate (rent `tds` / consultant `tdsPercent`) taking
 *     precedence over the rule rate when it is set.
 */

export interface TDSRuleItem {
  id?: number | string;
  fy?: string;
  type?: string;
  section?: string;
  rate?: number;
  threshold?: number;
  status?: string;
}

export type TdsSection = "194I" | "194J" | "194C";

const SECTION_DEFAULT_THRESHOLD: Record<TdsSection, number> = {
  "194I": 240000,
  "194J": 30000,
  "194C": 30000,
};

const SECTION_DEFAULT_RATE: Record<TdsSection, number> = {
  "194I": 10,
  "194J": 10,
  "194C": 1,
};

const isActiveRule = (rule: TDSRuleItem) => {
  const status = String(rule.status || "")
    .trim()
    .toLowerCase();
  return status === "" || status === "active" || status === "open";
};

const fyStartYear = (fyName: string): number => {
  const match = String(fyName || "").match(/(\d{4})/);
  return match ? Number(match[1]) : NaN;
};

/** Does a TDS rule belong to the requested section (by section code or type text)? */
const matchesSection = (rule: TDSRuleItem, section: TdsSection): boolean => {
  const sectionCode = String(rule.section || "")
    .toUpperCase()
    .replace(/\s+/g, "");
  if (sectionCode.includes(section)) return true;

  const type = String(rule.type || "").toLowerCase();
  if (section === "194I") {
    return (
      type.includes("rent") &&
      (type.includes("land") ||
        type.includes("bldg") ||
        type.includes("building"))
    );
  }
  if (section === "194J") {
    return type.includes("professional") || type.includes("technical");
  }
  if (section === "194C") {
    return type.includes("contract");
  }
  return false;
};

export interface ResolveFyTdsArgs {
  fyName: string;
  /** The payee's total scheduled amount within this FY. */
  fyTotal: number;
  section: TdsSection;
  /** The payee record's own TDS rate (rent `tds` / consultant `tdsPercent`). */
  recordRate?: number | null;
  tdsRules?: TDSRuleItem[];
}

export interface FyTdsResult {
  applies: boolean;
  rate: number;
  threshold: number;
}

export const resolveFyTds = ({
  fyName,
  fyTotal,
  section,
  recordRate,
  tdsRules = [],
}: ResolveFyTdsArgs): FyTdsResult => {
  const candidates = tdsRules.filter(
    (rule) => isActiveRule(rule) && matchesSection(rule, section),
  );

  // Exact FY match, else fall back to the most-recent prior/available rule.
  let rule =
    candidates.find(
      (r) => String(r.fy || "").trim() === String(fyName || "").trim(),
    ) || null;

  if (!rule && candidates.length > 0) {
    const targetYear = fyStartYear(fyName);
    const sorted = candidates
      .map((r) => ({ rule: r, year: fyStartYear(String(r.fy || "")) }))
      .filter((x) => Number.isFinite(x.year))
      .sort((a, b) => a.year - b.year);
    const priorOrEqual = Number.isFinite(targetYear)
      ? sorted.filter((x) => x.year <= targetYear)
      : [];
    const pick =
      priorOrEqual.length > 0
        ? priorOrEqual[priorOrEqual.length - 1]
        : sorted[sorted.length - 1];
    rule = pick?.rule || null;
  }

  const threshold =
    rule && Number.isFinite(Number(rule.threshold))
      ? Number(rule.threshold)
      : SECTION_DEFAULT_THRESHOLD[section];

  const ruleRate =
    rule && Number(rule.rate) > 0
      ? Number(rule.rate)
      : SECTION_DEFAULT_RATE[section];

  // Record's own rate wins when set; otherwise the FY rule / default rate.
  const effectiveRate =
    Number(recordRate) > 0 ? Number(recordRate) : ruleRate;

  const applies = fyTotal > threshold && effectiveRate > 0;

  return { applies, rate: effectiveRate, threshold };
};
