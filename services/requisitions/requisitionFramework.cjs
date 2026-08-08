/**
 * Requisition Framework
 *
 * This module defines the reusable domain rules for persisted requisitions.
 * It does not write to the database yet. Instead, it gives us a single place
 * to keep the approval-workflow rules that future route/service integration
 * will depend on.
 */

const WORKFLOW_STATES = Object.freeze([
  "OPEN",
  "UNDER_REVIEW",
  "PARTIALLY_APPROVED",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
  "CLOSED",
]);

const SUBMISSION_TYPES = Object.freeze([
  "INITIAL",
  "FINAL",
  "REVISION",
  "SUPPORTING",
  "STANDARD",
]);

const APPROVAL_STATUSES = Object.freeze([
  "DRAFT",
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
]);

const clean = (value) => String(value ?? "").trim();

const normalizeIsoDate = (value) => {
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

const parseIsoDate = (value) => {
  const normalized = normalizeIsoDate(value);
  if (!normalized) return null;
  const parsed = new Date(`${normalized}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const toAmount = (value) => {
  const numeric = Number(value || 0);
  return Number.isFinite(numeric) ? numeric : 0;
};

const normalizeProjectRow = (row) => ({
  name: clean(row?.name || row?.project_name),
  code: clean(row?.code || row?.project_code),
  locations:
    Array.isArray(row?.locations)
      ? row.locations.map(clean).filter(Boolean)
      : clean(row?.locations)
        ? clean(row?.locations)
            .replace(/^\{|\}$/g, "")
            .split(/[|,;]+/)
            .map(clean)
            .filter(Boolean)
        : [],
});

const resolveProjectFromLocation = (projects = [], locationRaw) => {
  const location = clean(locationRaw).toLowerCase();
  if (!location) return "";

  const match =
    projects
      .map(normalizeProjectRow)
      .find((project) =>
        project.locations.some((entry) => entry.toLowerCase() === location),
      ) || null;

  return match?.name || match?.code || "";
};

const buildRentScheduleRequisitionSeed = ({
  scheduleRow,
  rentRow,
  projects = [],
}) => {
  const scheduleId = Number(scheduleRow?.id || 0);
  const sourceRentId = Number(rentRow?.id || scheduleRow?.identifier || 0);
  const scheduleMonth = normalizeIsoDate(scheduleRow?.schedule_month);
  const postingDate = normalizeIsoDate(scheduleRow?.posting_date);

  if (!scheduleId || !scheduleMonth || !postingDate) {
    throw new Error(
      "A valid recurring schedule row with schedule id, schedule month, and posting date is required.",
    );
  }

  const identifier = clean(scheduleRow?.identifier || sourceRentId);
  if (!identifier) {
    throw new Error("A stable requisition identifier is required.");
  }

  const landlordName = clean(rentRow?.landlord_name || rentRow?.landlordName) || "-";
  const location = clean(
    rentRow?.centre || rentRow?.location || rentRow?.location_name,
  );
  const projectName = resolveProjectFromLocation(projects, location);
  const amount = toAmount(scheduleRow?.amount);
  const tdsAmount = toAmount(scheduleRow?.tds_amount);

  return {
    base: {
      sourceType: "rent",
      sourceRecordId: String(scheduleId),
      identifier,
      workflowState: "OPEN",
      metadata: {
        scheduleType: "rent",
        sourceScheduleId: scheduleId,
        sourceRentId,
        landlordName,
        scheduleMonth,
        financialYearLabel: clean(scheduleRow?.financial_year_label),
      },
    },
    submission: {
      submissionType: "FINAL",
      businessDate: scheduleMonth,
      visibleFromDate: postingDate,
      requestorName: landlordName,
      projectName,
      fundType: clean(rentRow?.fund_type || rentRow?.fundType),
      grantName: "",
      functionName: "",
      amount,
      tdsAmount,
      netAmount: amount - tdsAmount,
      approvalStatus: "PENDING",
      metadata: {
        sourceScheduleId: scheduleId,
        sourceRentId,
        location,
        financialYearLabel: clean(scheduleRow?.financial_year_label),
      },
    },
  };
};

const isApprovedStatus = (status) => clean(status).toUpperCase() === "APPROVED";

const validateSubmissionTransition = ({
  submissionType,
  predecessorSubmission,
}) => {
  const normalizedType = clean(submissionType).toUpperCase();

  if (!SUBMISSION_TYPES.includes(normalizedType)) {
    return {
      ok: false,
      reason: `Unsupported submission type: ${submissionType}`,
    };
  }

  if (normalizedType === "FINAL") {
    if (!predecessorSubmission || !isApprovedStatus(predecessorSubmission.approvalStatus)) {
      return {
        ok: false,
        reason:
          "A FINAL submission requires an approved predecessor submission.",
      };
    }
  }

  if (["REVISION", "SUPPORTING"].includes(normalizedType) && !predecessorSubmission) {
    return {
      ok: false,
      reason: `${normalizedType} submissions must point to a predecessor submission.`,
    };
  }

  return { ok: true, reason: "" };
};

const isSubmissionVisible = ({ visibleFromDate, asOfDate = new Date() }) => {
  const visibleDate = parseIsoDate(visibleFromDate);
  const compareDate = parseIsoDate(asOfDate);
  if (!visibleDate || !compareDate) return false;
  return compareDate.getTime() >= visibleDate.getTime();
};

const transitionBaseWorkflowState = ({
  currentState,
  submissionType,
  approvalStatus,
}) => {
  const normalizedCurrent = clean(currentState).toUpperCase() || "OPEN";
  const normalizedType = clean(submissionType).toUpperCase();
  const normalizedStatus = clean(approvalStatus).toUpperCase();

  if (!WORKFLOW_STATES.includes(normalizedCurrent)) {
    throw new Error(`Unsupported workflow state: ${currentState}`);
  }

  if (!SUBMISSION_TYPES.includes(normalizedType)) {
    throw new Error(`Unsupported submission type: ${submissionType}`);
  }

  if (!APPROVAL_STATUSES.includes(normalizedStatus)) {
    throw new Error(`Unsupported approval status: ${approvalStatus}`);
  }

  if (normalizedStatus === "REJECTED") return "REJECTED";
  if (normalizedStatus === "CANCELLED") return "CANCELLED";
  if (normalizedStatus === "DRAFT" || normalizedStatus === "PENDING") {
    return "UNDER_REVIEW";
  }

  if (normalizedType === "INITIAL") return "PARTIALLY_APPROVED";
  if (normalizedType === "FINAL" || normalizedType === "STANDARD") {
    return "APPROVED";
  }

  return normalizedCurrent;
};

module.exports = {
  APPROVAL_STATUSES,
  SUBMISSION_TYPES,
  WORKFLOW_STATES,
  buildRentScheduleRequisitionSeed,
  isSubmissionVisible,
  resolveProjectFromLocation,
  transitionBaseWorkflowState,
  validateSubmissionTransition,
};
