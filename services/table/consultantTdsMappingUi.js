export const buildConsultantTdsMappingPayload = ({
  selectedRule,
  selectedFinancialYear,
  existingMappings = [],
  appliedOn,
}) => {
  const financialYearId = Number(selectedFinancialYear?.id || 0);
  const financialYearLabel = String(selectedFinancialYear?.name || "").trim();
  const tdsMasterId = Number(selectedRule?.id || 0);

  if (!selectedRule || !financialYearId || !financialYearLabel || !tdsMasterId) {
    return null;
  }

  const nextItem = {
    financialYearId,
    financialYearLabel,
    tdsMasterId,
    accountName: `TDS Account (${String(selectedRule.section || "194J")})`,
    type: String(selectedRule.type || ""),
    section: String(selectedRule.section || ""),
    rate: Number(selectedRule.rate || 0),
    appliedOn,
  };

  return [
    nextItem,
    ...existingMappings.filter(
      (item) => Number(item?.financialYearId || 0) !== financialYearId,
    ),
  ].sort((left, right) =>
    String(right?.financialYearLabel || "").localeCompare(
      String(left?.financialYearLabel || ""),
    ),
  );
};
