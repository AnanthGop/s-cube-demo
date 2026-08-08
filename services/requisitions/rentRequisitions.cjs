const {
  buildRentScheduleRequisitionSeed,
  transitionBaseWorkflowState,
} = require("./requisitionFramework.cjs");

const clean = (value) => String(value ?? "").trim();

const formatMonthKey = (value) => clean(value).slice(0, 7).replace("-", "");

const toAmount = (value) => {
  const numeric = Number(value || 0);
  return Number.isFinite(numeric) ? numeric : 0;
};

const toTitleCase = (value) => {
  const normalized = clean(value).toLowerCase();
  if (!normalized) return "";
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
};

const toIsoDate = (value) => {
  if (!value) return "";
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "";
    return value.toISOString().slice(0, 10);
  }

  const raw = clean(value);
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const isoMatch = raw.match(/^(\d{4}-\d{2}-\d{2})T/);
  if (isoMatch) return isoMatch[1];

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
};

const formatDDMMYYYY = (value) => {
  const iso = toIsoDate(value);
  if (!iso) return "";
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
};

const buildRentRequisitionReqId = ({ scheduleMonth, scheduleId }) => {
  const monthKey = formatMonthKey(scheduleMonth);
  const normalizedScheduleId = clean(scheduleId);
  if (!monthKey || !normalizedScheduleId) {
    throw new Error("A schedule month and schedule id are required to build req_id.");
  }
  return `RNT-${monthKey}-${normalizedScheduleId}`;
};

const buildRentRequisitionUpsertPayload = ({
  scheduleRow,
  rentRow,
  projects = [],
}) => {
  const seed = buildRentScheduleRequisitionSeed({
    scheduleRow,
    rentRow,
    projects,
  });

  const reqId = buildRentRequisitionReqId({
    scheduleMonth: scheduleRow?.schedule_month,
    scheduleId: scheduleRow?.id,
  });

  return {
    reqId,
    base: seed.base,
    submission: {
      ...seed.submission,
      submissionNo: 1,
      reqId,
      approvedAt: toIsoDate(scheduleRow?.approved_at),
      approvedBy: clean(scheduleRow?.approved_by),
      approvalStatus:
        clean(scheduleRow?.approval_status).toUpperCase() === "APPROVED"
          ? "APPROVED"
          : "PENDING",
    },
  };
};

const buildRentReviewRow = (row) => {
  const fundType = clean(row?.fund_type) || "-";
  const amount = toAmount(row?.amount);
  const tdsAmount = toAmount(row?.tds_amount);
  const rawNetAmount = Number(row?.net_amount);
  const netAmount = Number.isFinite(rawNetAmount)
    ? rawNetAmount
    : amount - tdsAmount;
  return {
    sourceType: "Rent",
    reqId: clean(row?.req_id),
    date: formatDDMMYYYY(row?.business_date),
    requestor: clean(row?.requestor_name) || "-",
    project: clean(row?.project_name) || "-",
    fund: fundType,
    grant: clean(row?.grant_name) || "-",
    functionName: clean(row?.function_name) || "-",
    amount,
    tdsAmount,
    netAmount,
    lcFcra: fundType,
    status: toTitleCase(row?.approval_status) || "Pending",
    expenseVoucherCreated: clean(row?.expense_voucher_no) ? "Y" : "-",
    paymentVoucherCreated: clean(row?.bank_payment_voucher_no) ? "Y" : "-",
    expenseVoucherNo: clean(row?.expense_voucher_no),
    paymentVoucherNo: clean(row?.bank_payment_voucher_no),
    attachments: [],
  };
};

const buildVisibleRentReviewQuery = () => `
  SELECT
    rsub.req_id,
    TO_CHAR(rs.posting_date, 'YYYY-MM-DD') AS business_date,
    COALESCE(NULLIF(TRIM(rm.landlord_name), ''), rsub.requestor_name, '') AS requestor_name,
    COALESCE(project_match.project_name, '') AS project_name,
    COALESCE(NULLIF(TRIM(rm.fund_type), ''), '') AS fund_type,
    '' AS grant_name,
    '' AS function_name,
    rs.amount,
    rs.tds_amount,
    rs.net_amount,
    rsub.approval_status,
    rs.expense_voucher_no,
    rs.bank_payment_voucher_no
  FROM requisition_base rb
  JOIN LATERAL (
    SELECT *
    FROM requisition_submission
    WHERE requisition_base_id = rb.id
    ORDER BY submission_no DESC
    LIMIT 1
  ) rsub ON TRUE
  JOIN recurring_schedules rs
    ON rs.id = rb.source_record_id::BIGINT
   AND rb.source_type = 'rent'
   AND rs.schedule_type = 'rent'
  JOIN vw_rent_master rm
    ON rm.id = rs.identifier::BIGINT
   AND LOWER(COALESCE(rm.status, 'active')) = 'active'
  LEFT JOIN LATERAL (
    SELECT vpl.project_name
    FROM vw_project_master_listing vpl
    WHERE COALESCE(vpl.status, 'Active') = 'Active'
      AND EXISTS (
        SELECT 1
        FROM unnest(
          regexp_split_to_array(
            regexp_replace(COALESCE(vpl.locations, ''), '^[{]|[}]$', '', 'g'),
            '\\s*[,;|]\\s*'
          )
        ) AS location_name
        WHERE LOWER(TRIM(location_name)) = LOWER(TRIM(rm.location_name))
      )
    ORDER BY vpl.project_name ASC
    LIMIT 1
  ) project_match ON TRUE
  WHERE rb.source_type = 'rent'
    AND rsub.visible_from_date <= (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE
    AND rsub.approval_status <> 'CANCELLED'
    AND rb.workflow_state <> 'CANCELLED'
  ORDER BY rs.schedule_month DESC, rsub.req_id ASC
`;

const loadActiveProjectListing = async (client) => {
  const result = await client.query(
    `SELECT
       project_name,
       project_code,
       locations,
       status
     FROM vw_project_master_listing
     WHERE COALESCE(status, 'Active') = 'Active'
     ORDER BY project_name ASC`,
  );

  return result.rows;
};

const loadRentSchedulesWithContext = async (client, rentId) => {
  const result = await client.query(
    `SELECT
       rs.id,
       rs.identifier,
       TO_CHAR(rs.posting_date, 'YYYY-MM-DD') AS posting_date,
       TO_CHAR(rs.schedule_month, 'YYYY-MM-DD') AS schedule_month,
       rs.amount,
       rs.tds_amount,
       rs.net_amount,
       rs.approval_status,
       rs.approved_by,
       rs.approved_at,
       rs.expense_voucher_no,
       rs.bank_payment_voucher_no,
       rs.financial_year_label,
       rm.id AS rent_id,
       rm.landlord_name,
       rm.location_name AS centre,
       rm.fund_type
     FROM vw_recurring_schedules rs
     JOIN vw_rent_master rm
       ON rm.id = rs.identifier::BIGINT
     WHERE rs.schedule_type = 'rent'
       AND rm.id = $1
     ORDER BY rs.schedule_month ASC`,
    [rentId],
  );

  return result.rows;
};

const upsertRequisitionBase = async (client, payload) => {
  const result = await client.query(
    `INSERT INTO requisition_base (
       source_type,
       source_record_id,
       identifier,
       workflow_state,
       metadata,
       created_by
     ) VALUES ($1, $2, $3, $4, $5::jsonb, $6)
     ON CONFLICT (source_type, source_record_id)
     DO UPDATE SET
       identifier = EXCLUDED.identifier,
       metadata = EXCLUDED.metadata,
       updated_at = NOW()
     RETURNING id`,
    [
      payload.sourceType,
      payload.sourceRecordId,
      payload.identifier,
      payload.workflowState,
      JSON.stringify(payload.metadata || {}),
      payload.createdBy || null,
    ],
  );

  return Number(result.rows[0].id);
};

const upsertRentSubmission = async (client, requisitionBaseId, payload) => {
  const existing = await client.query(
    `SELECT id, approval_status, approved_by, approved_at
     FROM requisition_submission
     WHERE requisition_base_id = $1
       AND submission_no = $2`,
    [requisitionBaseId, payload.submissionNo],
  );

  const nextStatus =
    payload.approvalStatus === "APPROVED"
      ? "APPROVED"
      : clean(existing.rows[0]?.approval_status).toUpperCase() === "APPROVED"
        ? "APPROVED"
        : "PENDING";

  const nextApprovedBy =
    nextStatus === "APPROVED"
      ? payload.approvedBy || existing.rows[0]?.approved_by || "System"
      : null;
  const nextApprovedAt =
    nextStatus === "APPROVED"
      ? payload.approvedAt || existing.rows[0]?.approved_at || new Date().toISOString()
      : null;

  if (!existing.rows.length) {
    const inserted = await client.query(
      `INSERT INTO requisition_submission (
         requisition_base_id,
         submission_no,
         submission_type,
         req_id,
         business_date,
         visible_from_date,
         requestor_name,
         project_name,
         fund_type,
         grant_name,
         function_name,
         amount,
         tds_amount,
         approval_status,
         approved_by,
         approved_at,
         metadata,
         created_by
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
         $12, $13, $14, $15, $16, $17::jsonb, $18
       )
       RETURNING id`,
      [
        requisitionBaseId,
        payload.submissionNo,
        payload.submissionType,
        payload.reqId,
        payload.businessDate,
        payload.visibleFromDate,
        payload.requestorName,
        payload.projectName,
        payload.fundType,
        payload.grantName,
        payload.functionName,
        payload.amount,
        payload.tdsAmount,
        nextStatus,
        nextApprovedBy,
        nextApprovedAt,
        JSON.stringify(payload.metadata || {}),
        payload.createdBy || null,
      ],
    );

    return Number(inserted.rows[0].id);
  }

  const updated = await client.query(
    `UPDATE requisition_submission
     SET submission_type = $3,
         req_id = $4,
         business_date = $5,
         visible_from_date = $6,
         requestor_name = $7,
         project_name = $8,
         fund_type = $9,
         grant_name = $10,
         function_name = $11,
         amount = $12,
         tds_amount = $13,
         approval_status = $14,
         approved_by = $15,
         approved_at = $16,
         metadata = $17::jsonb,
         updated_at = NOW()
     WHERE requisition_base_id = $1
       AND submission_no = $2
     RETURNING id`,
    [
      requisitionBaseId,
      payload.submissionNo,
      payload.submissionType,
      payload.reqId,
      payload.businessDate,
      payload.visibleFromDate,
      payload.requestorName,
      payload.projectName,
      payload.fundType,
      payload.grantName,
      payload.functionName,
      payload.amount,
      payload.tdsAmount,
      nextStatus,
      nextApprovedBy,
      nextApprovedAt,
      JSON.stringify(payload.metadata || {}),
    ],
  );

  return Number(updated.rows[0].id);
};

const refreshBaseSummary = async (client, requisitionBaseId) => {
  const latest = await client.query(
    `SELECT submission_no, submission_type, approval_status
     FROM requisition_submission
     WHERE requisition_base_id = $1
     ORDER BY submission_no DESC
     LIMIT 1`,
    [requisitionBaseId],
  );

  if (!latest.rows.length) {
    await client.query(
      `UPDATE requisition_base
       SET workflow_state = 'OPEN',
           latest_submission_no = 0,
           latest_submission_type = NULL,
           latest_submission_status = NULL,
           updated_at = NOW()
       WHERE id = $1`,
      [requisitionBaseId],
    );
    return;
  }

  const row = latest.rows[0];
  const workflowState = transitionBaseWorkflowState({
    currentState: "OPEN",
    submissionType: row.submission_type,
    approvalStatus: row.approval_status,
  });

  await client.query(
    `UPDATE requisition_base
     SET workflow_state = $2,
         latest_submission_no = $3,
         latest_submission_type = $4,
         latest_submission_status = $5,
         updated_at = NOW()
     WHERE id = $1`,
    [
      requisitionBaseId,
      workflowState,
      Number(row.submission_no || 0),
      row.submission_type,
      row.approval_status,
    ],
  );
};

const cancelMissingRentRequisitions = async (client, rentId, activeScheduleIds) => {
  const result = await client.query(
    `SELECT id, source_record_id
     FROM requisition_base
     WHERE source_type = 'rent'
       AND metadata->>'sourceRentId' = $1`,
    [String(rentId)],
  );

  for (const row of result.rows) {
    const sourceRecordId = clean(row.source_record_id);
    if (activeScheduleIds.has(sourceRecordId)) continue;

    await client.query(
      `UPDATE requisition_submission
       SET approval_status = 'CANCELLED',
           approved_by = NULL,
           approved_at = NULL,
           updated_at = NOW()
       WHERE requisition_base_id = $1
         AND approval_status IN ('DRAFT', 'PENDING')`,
      [row.id],
    );

    await refreshBaseSummary(client, Number(row.id));
  }
};

const syncRentRequisitionsForRent = async (client, rentId) => {
  const [scheduleRows, projects] = await Promise.all([
    loadRentSchedulesWithContext(client, rentId),
    loadActiveProjectListing(client),
  ]);

  const activeScheduleIds = new Set(
    scheduleRows.map((row) => clean(row.id)),
  );

  await cancelMissingRentRequisitions(client, rentId, activeScheduleIds);

  const synced = [];
  for (const scheduleRow of scheduleRows) {
    const payload = buildRentRequisitionUpsertPayload({
      scheduleRow,
      rentRow: scheduleRow,
      projects,
    });

    const requisitionBaseId = await upsertRequisitionBase(client, {
      ...payload.base,
      createdBy: null,
    });

    const requisitionSubmissionId = await upsertRentSubmission(
      client,
      requisitionBaseId,
      {
        ...payload.submission,
        createdBy: null,
      },
    );

    await refreshBaseSummary(client, requisitionBaseId);

    synced.push({
      requisitionBaseId,
      requisitionSubmissionId,
      reqId: payload.reqId,
      scheduleId: Number(scheduleRow.id),
    });
  }

  return synced;
};

const loadVisibleRentReviewRows = async (poolOrClient) => {
  const result = await poolOrClient.query(buildVisibleRentReviewQuery());

  return result.rows.map(buildRentReviewRow);
};

const syncRentRequisitionApprovalByScheduleId = async (
  client,
  scheduleId,
  action,
) => {
  const result = await client.query(
    `SELECT
       rb.id AS requisition_base_id,
       rs.id AS requisition_submission_id
     FROM requisition_base rb
     JOIN requisition_submission rs
       ON rs.requisition_base_id = rb.id
     WHERE rb.source_type = 'rent'
       AND rb.source_record_id = $1
     ORDER BY rs.submission_no DESC
     LIMIT 1`,
    [String(scheduleId)],
  );

  if (!result.rows.length) return null;

  const { requisition_base_id: requisitionBaseId, requisition_submission_id: requisitionSubmissionId } =
    result.rows[0];

  if (clean(action).toLowerCase() === "approve") {
    await client.query(
      `UPDATE requisition_submission
       SET approval_status = 'APPROVED',
           approved_at = NOW(),
           approved_by = COALESCE(NULLIF(TRIM(approved_by), ''), 'System'),
           updated_at = NOW()
       WHERE id = $1`,
      [requisitionSubmissionId],
    );
  } else {
    await client.query(
      `UPDATE requisition_submission
       SET approval_status = 'PENDING',
           approved_at = NULL,
           approved_by = NULL,
           updated_at = NOW()
       WHERE id = $1`,
      [requisitionSubmissionId],
    );
  }

  await refreshBaseSummary(client, Number(requisitionBaseId));
  return {
    requisitionBaseId: Number(requisitionBaseId),
    requisitionSubmissionId: Number(requisitionSubmissionId),
  };
};

module.exports = {
  buildVisibleRentReviewQuery,
  buildRentRequisitionReqId,
  buildRentRequisitionUpsertPayload,
  buildRentReviewRow,
  loadVisibleRentReviewRows,
  syncRentRequisitionApprovalByScheduleId,
  syncRentRequisitionsForRent,
};
