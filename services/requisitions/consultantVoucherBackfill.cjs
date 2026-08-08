const clean = (value) => String(value ?? "").trim();

const toIsoDate = (value) => {
  if (!value) return "";
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "";
    return value.toISOString().slice(0, 10);
  }

  const raw = clean(value);
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
};

const shouldBackfillHistoricalConsultantVoucher = ({
  scheduleMonth,
  cutoffMonth = "2026-04-01",
}) => {
  const normalizedScheduleMonth = toIsoDate(scheduleMonth);
  const normalizedCutoff = toIsoDate(cutoffMonth);
  if (!normalizedScheduleMonth || !normalizedCutoff) return false;
  return normalizedScheduleMonth < normalizedCutoff;
};

const buildHistoricalConsultantVoucherNumbers = ({
  scheduleId,
  scheduleMonth,
}) => {
  const normalizedScheduleId = clean(scheduleId);
  const monthKey = toIsoDate(scheduleMonth).slice(0, 7).replace("-", "");

  if (!normalizedScheduleId || !monthKey) {
    throw new Error(
      "A valid schedule id and schedule month are required for historical consultant voucher backfill.",
    );
  }

  return {
    expenseVoucherNo: `EV-${monthKey}-${normalizedScheduleId}`,
    bankPaymentVoucherNo: `PV-${monthKey}-${normalizedScheduleId}`,
  };
};

module.exports = {
  buildHistoricalConsultantVoucherNumbers,
  shouldBackfillHistoricalConsultantVoucher,
};
