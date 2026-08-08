const SINGLE_TDS_RULE = Object.freeze({
  type: "Interest other than Interest on Securities",
  section: "194A",
  rate: 10,
  threshold: 40000,
  applicableSource: "all",
  status: "Active",
});

const parseDdMmYyyyToIso = (value) => {
  const parts = String(value || "").split("/");
  if (parts.length !== 3) return "";
  const [dd, mm, yyyy] = parts;
  if (!dd || !mm || !yyyy) return "";
  return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
};

const normalizeDate = (value) => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const text = String(value || "").trim();
  if (!text) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  return parseDdMmYyyyToIso(text);
};

const buildSingleRuleSeedForFinancialYears = (financialYears = []) =>
  financialYears.map((fy, index) => ({
    id: Number(fy.id || index + 1),
    fy: fy.name || fy.fy || fy.fyLabel || "",
    ...SINGLE_TDS_RULE,
    effectiveFrom: normalizeDate(fy.startDate || fy.start_date),
    effectiveTo: normalizeDate(fy.endDate || fy.end_date),
  }));

const validateTdsRuleVersions = (rules = []) => {
  const errors = [];
  const grouped = new Map();

  rules.forEach((rule, index) => {
    const label = `Rule ${index + 1}`;
    const fy = String(rule.fy || "").trim();
    const applicableSource = String(rule.applicableSource || "all").trim() || "all";
    const type = String(rule.type || "").trim();
    const section = String(rule.section || "").trim();
    const rate = Number(rule.rate);
    const threshold = Number(rule.threshold || 0);
    const effectiveFrom = normalizeDate(rule.effectiveFrom);
    const effectiveTo = normalizeDate(rule.effectiveTo);

    if (!fy) errors.push(`${label}: financial year is required.`);
    if (!type) errors.push(`${label}: payment type is required.`);
    if (!section) errors.push(`${label}: section is required.`);
    if (!Number.isFinite(rate) || rate < 0) errors.push(`${label}: rate must be zero or greater.`);
    if (!Number.isFinite(threshold) || threshold < 0) errors.push(`${label}: threshold must be zero or greater.`);
    if (!effectiveFrom) errors.push(`${label}: effective from date is required.`);
    if (effectiveFrom && effectiveTo && effectiveTo < effectiveFrom) {
      errors.push(`${label}: effective to date must be on or after effective from date.`);
    }

    const key = `${fy}::${applicableSource}`;
    const rows = grouped.get(key) || [];
    rows.push({
      label,
      start: effectiveFrom,
      end: effectiveTo || "9999-12-31",
    });
    grouped.set(key, rows);
  });

  grouped.forEach((rows, key) => {
    const sorted = rows
      .filter((row) => row.start)
      .sort((left, right) => left.start.localeCompare(right.start));
    for (let index = 1; index < sorted.length; index += 1) {
      if (sorted[index].start <= sorted[index - 1].end) {
        errors.push(`${sorted[index].label}: effective date range overlaps another TDS rule for ${key}.`);
      }
    }
  });

  return { valid: errors.length === 0, errors };
};

module.exports = {
  SINGLE_TDS_RULE,
  buildSingleRuleSeedForFinancialYears,
  normalizeDate,
  validateTdsRuleVersions,
};
