const ACTIVE_CONSULTANT_STATUS = "Active";
const INACTIVE_CONSULTANT_STATUS = "Inactive";

const normalizeConsultantStatus = (value) =>
  String(value || "").trim().toLowerCase() === "inactive"
    ? INACTIVE_CONSULTANT_STATUS
    : ACTIVE_CONSULTANT_STATUS;

const isActiveConsultantStatus = (value) =>
  normalizeConsultantStatus(value) === ACTIVE_CONSULTANT_STATUS;

module.exports = {
  ACTIVE_CONSULTANT_STATUS,
  INACTIVE_CONSULTANT_STATUS,
  isActiveConsultantStatus,
  normalizeConsultantStatus,
};
