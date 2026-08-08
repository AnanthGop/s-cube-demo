/**
 * Rent lifecycle helpers.
 *
 * Keeps the Active/Inactive agreement rules explicit so route and UI logic do
 * not drift when renewals and soft-delete behavior evolve.
 */

const ACTIVE_RENT_STATUS = "Active";
const INACTIVE_RENT_STATUS = "Inactive";

const normalizeRentStatus = (value) =>
  String(value || "").trim().toLowerCase() === "inactive"
    ? INACTIVE_RENT_STATUS
    : ACTIVE_RENT_STATUS;

const isActiveRentStatus = (value) =>
  normalizeRentStatus(value) === ACTIVE_RENT_STATUS;

module.exports = {
  ACTIVE_RENT_STATUS,
  INACTIVE_RENT_STATUS,
  isActiveRentStatus,
  normalizeRentStatus,
};
