const {
  transitionBaseWorkflowState,
  buildRentScheduleRequisitionSeed,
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

const buildConsultantRequisitionReqId = ({ scheduleMonth, scheduleId }) => {
  const monthKey = formatMonthKey(scheduleMonth);
  const normalizedScheduleId = clean(scheduleId);
  if (!monthKey || !normalizedScheduleId) {
    throw new Error("A schedule month and schedule id are required to build req_id.");
  }
  return `CON-${monthKey}-${normalizedScheduleId}`;
};

const buildConsultantScheduleRequisitionSeed = ({
  scheduleRow,
  consultantRow,
  projects = [],
}) => {
  const seed = buildRentScheduleRequisitionSeed({
    scheduleRow,
    rentRow: {
      id: consultantRow?.id || consultantRow?.consultant_id || scheduleRow?.identifier,
      landlord_name: consultantRow?.vendor_name || consultantRow?.vendorName,
      centre: consultantRow?.location_name || consultantRow?.location || consultantRow?.centre,
      fund_type: consultantRow?.fund_type || consultantRow?.fundType,
    },
    projects,
  });

  return {
    base: {
      ...seed.base,
      sourceType: "consultant",
      metadata: {
        ...seed.base.metadata,
        sourceConsultantId: Number(
          consultantRow?.id || consultantRow?.consultant_id || scheduleRow?.identifier || 0,
        ),
        vendorName: clean(consultantRow?.vendor_name || consultantRow?.vendorName),
      },
    },
    submission: {
      ...seed.submission,
      submissionType: "STANDARD",
      requestorName: clean(consultantRow?.vendor_name || consultantRow?.vendorName) || "-",
      metadata: {
        ...seed.submission.metadata,
        remarks: "",
      },
    },
  };
};

const buildConsultantRequisitionUpsertPayload = ({
  scheduleRow,
  consultantRow,
  projects = [],
}) => {
  const seed = buildConsultantScheduleRequisitionSeed({
    scheduleRow,
    consultantRow,
    projects,
  });

  const reqId = buildConsultantRequisitionReqId({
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
          : "DRAFT",
    },
  };
};

const parseAttachments = (value) =>
  Array.isArray(value) ? value.map(clean).filter(Boolean) : [];

const buildConsultantDraftRow = (row) => ({
  scheduleId: clean(row?.schedule_id),
  reqId: clean(row?.req_id),
  date: formatDDMMYYYY(row?.business_date),
  postingDate: formatDDMMYYYY(row?.posting_date),
  requestor: clean(row?.requestor_name) || "-",
  project: clean(row?.project_name) || "-",
  functionName: clean(row?.function_name) || "-",
  fund: clean(row?.fund_type) || "-",
  amount: toAmount(row?.amount),
  tdsAmount: toAmount(row?.tds_amount),
  netAmount: toAmount(row?.amount) - toAmount(row?.tds_amount),
  status: toTitleCase(row?.approval_status) || "Draft",
  remarks: clean(row?.remarks),
  attachments: parseAttachments(row?.attachments),
});

const buildConsultantReviewRow = (row) => {
  const fundType = clean(row?.fund_type) || "-";
  const tdsAmount = toAmount(row?.tds_amount);
  const amount = toAmount(row?.amount);
  return {
    sourceType: "Consultant",
    reqId: clean(row?.req_id),
    date: formatDDMMYYYY(row?.business_date),
    requestor: clean(row?.requestor_name) || "-",
    project: clean(row?.project_name) || "-",
    fund: fundType,
    grant: "-",
    functionName: clean(row?.function_name) || "-",
    amount,
    tdsAmount,
    netAmount: amount - tdsAmount,
    lcFcra: fundType,
    status: toTitleCase(row?.approval_status) || "Pending",
    expenseVoucherCreated: clean(row?.expense_voucher_no) ? "Y" : "-",
    paymentVoucherCreated: clean(row?.bank_payment_voucher_no) ? "Y" : "-",
    expenseVoucherNo: clean(row?.expense_voucher_no),
    paymentVoucherNo: clean(row?.bank_payment_voucher_no),
    attachments: parseAttachments(row?.attachments),
  };
};

const buildVisibleConsultantReviewQuery = () => `
  SELECT
    rsub.req_id,
    TO_CHAR(rs.posting_date, 'YYYY-MM-DD') AS business_date,
    COALESCE(NULLIF(TRIM(cm.vendor_name), ''), rsub.requestor_name, '') AS requestor_name,
    COALESCE(project_match.project_name, '') AS project_name,
    COALESCE(NULLIF(TRIM(cm.fund_type), ''), '') AS fund_type,
    COALESCE(rsub.function_name, '') AS function_name,
    rs.amount,
    rs.tds_amount,
    rsub.approval_status,
    rs.expense_voucher_no,
    rs.bank_payment_voucher_no,
    COALESCE(supportings.attachments, ARRAY[]::text[]) AS attachments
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
   AND rb.source_type = 'consultant'
   AND rs.schedule_type = 'consultant'
  JOIN vw_consultant_master cm
    ON cm.id = rs.identifier::BIGINT
   AND LOWER(COALESCE(cm.status, 'active')) = 'active'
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
        WHERE LOWER(TRIM(location_name)) = LOWER(TRIM(cm.location_name))
      )
    ORDER BY vpl.project_name ASC
    LIMIT 1
  ) project_match ON TRUE
  LEFT JOIN LATERAL (
    SELECT array_agg(document_name ORDER BY uploaded_at ASC) AS attachments
    FROM requisition_supporting
    WHERE requisition_submission_id = rsub.id
  ) supportings ON TRUE
  WHERE rb.source_type = 'consultant'
    AND rsub.visible_from_date <= (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE
    AND rsub.approval_status <> 'CANCELLED'
    AND rsub.approval_status <> 'DRAFT'
    AND rb.workflow_state <> 'CANCELLED'
  ORDER BY rs.schedule_month DESC, rsub.req_id ASC
`;

const buildVisibleConsultantDraftQuery = () => `
  SELECT
    rs.id AS schedule_id,
    rsub.req_id,
    TO_CHAR(rs.schedule_month, 'YYYY-MM-DD') AS business_date,
    TO_CHAR(rs.posting_date, 'YYYY-MM-DD') AS posting_date,
    COALESCE(NULLIF(TRIM(cm.vendor_name), ''), rsub.requestor_name, '') AS requestor_name,
    COALESCE(project_match.project_name, '') AS project_name,
    COALESCE(rsub.function_name, '') AS function_name,
    COALESCE(NULLIF(TRIM(cm.fund_type), ''), '') AS fund_type,
    rs.amount,
    rs.tds_amount,
    rsub.approval_status,
    COALESCE(rsub.metadata->>'remarks', '') AS remarks,
    COALESCE(supportings.attachments, ARRAY[]::text[]) AS attachments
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
   AND rb.source_type = 'consultant'
   AND rs.schedule_type = 'consultant'
  JOIN vw_consultant_master cm
    ON cm.id = rs.identifier::BIGINT
   AND LOWER(COALESCE(cm.status, 'active')) = 'active'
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
        WHERE LOWER(TRIM(location_name)) = LOWER(TRIM(cm.location_name))
      )
    ORDER BY vpl.project_name ASC
    LIMIT 1
  ) project_match ON TRUE
  LEFT JOIN LATERAL (
    SELECT array_agg(document_name ORDER BY uploaded_at ASC) AS attachments
    FROM requisition_supporting
    WHERE requisition_submission_id = rsub.id
  ) supportings ON TRUE
  WHERE rb.source_type = 'consultant'
    AND rsub.approval_status = 'DRAFT'
    AND rs.schedule_month >= DATE_TRUNC('month', NOW() AT TIME ZONE 'Asia/Kolkata')::DATE
    AND rs.posting_date <= (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE
    AND COALESCE(NULLIF(TRIM(rs.expense_voucher_no), ''), NULL) IS NULL
    AND COALESCE(NULLIF(TRIM(rs.bank_payment_voucher_no), ''), NULL) IS NULL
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

const loadConsultantSchedulesWithContext = async (client, consultantId) => {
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
       cm.id AS consultant_id,
       cm.vendor_name,
       cm.location_name,
       cm.fund_type
     FROM vw_recurring_schedules rs
     JOIN vw_consultant_master cm
       ON cm.id = rs.identifier::BIGINT
     WHERE rs.schedule_type = 'consultant'
       AND cm.id = $1
     ORDER BY rs.schedule_month ASC`,
    [consultantId],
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

const resolveNextConsultantSubmissionStatus = (requestedStatus, existingStatus) => {
  const requested = clean(requestedStatus).toUpperCase();
  const existing = clean(existingStatus).toUpperCase();
  if (requested === "APPROVED" || existing === "APPROVED") return "APPROVED";
  if (requested === "PENDING" || existing === "PENDING") return "PENDING";
  return "DRAFT";
};

const upsertConsultantSubmission = async (client, requisitionBaseId, payload) => {
  const existing = await client.query(
    `SELECT id, approval_status, approved_by, approved_at
     FROM requisition_submission
     WHERE requisition_base_id = $1
       AND submission_no = $2`,
    [requisitionBaseId, payload.submissionNo],
  );

  const nextStatus = resolveNextConsultantSubmissionStatus(
    payload.approvalStatus,
    existing.rows[0]?.approval_status,
  );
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

const cancelMissingConsultantRequisitions = async (
  client,
  consultantId,
  activeScheduleIds,
) => {
  const result = await client.query(
    `SELECT id, source_record_id
     FROM requisition_base
     WHERE source_type = 'consultant'
       AND metadata->>'sourceConsultantId' = $1`,
    [String(consultantId)],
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

const syncConsultantRequisitionsForConsultant = async (client, consultantId) => {
  const [scheduleRows, projects] = await Promise.all([
    loadConsultantSchedulesWithContext(client, consultantId),
    loadActiveProjectListing(client),
  ]);

  const activeScheduleIds = new Set(scheduleRows.map((row) => clean(row.id)));
  await cancelMissingConsultantRequisitions(client, consultantId, activeScheduleIds);

  const synced = [];
  for (const scheduleRow of scheduleRows) {
    const payload = buildConsultantRequisitionUpsertPayload({
      scheduleRow,
      consultantRow: scheduleRow,
      projects,
    });

    const requisitionBaseId = await upsertRequisitionBase(client, {
      ...payload.base,
      createdBy: null,
    });

    const requisitionSubmissionId = await upsertConsultantSubmission(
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

const syncConsultantRequisitionApprovalByScheduleId = async (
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
     WHERE rb.source_type = 'consultant'
       AND rb.source_record_id = $1
     ORDER BY rs.submission_no DESC
     LIMIT 1`,
    [String(scheduleId)],
  );

  if (!result.rows.length) return null;

  const {
    requisition_base_id: requisitionBaseId,
    requisition_submission_id: requisitionSubmissionId,
  } = result.rows[0];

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

const loadVisibleConsultantReviewRows = async (poolOrClient) => {
  const result = await poolOrClient.query(buildVisibleConsultantReviewQuery());
  return result.rows.map(buildConsultantReviewRow);
};

const loadVisibleConsultantDraftRows = async (poolOrClient) => {
  const result = await poolOrClient.query(buildVisibleConsultantDraftQuery());
  return result.rows.map(buildConsultantDraftRow);
};

const loadLatestConsultantSubmissionByScheduleId = async (client, scheduleId) => {
  const result = await client.query(
    `SELECT rs.id, rs.metadata
     FROM requisition_base rb
     JOIN requisition_submission rs
       ON rs.requisition_base_id = rb.id
     WHERE rb.source_type = 'consultant'
       AND rb.source_record_id = $1
     ORDER BY rs.submission_no DESC
     LIMIT 1`,
    [String(scheduleId)],
  );
  return result.rows[0] || null;
};

const replaceConsultantDraftSupportings = async (
  client,
  requisitionSubmissionId,
  attachments,
) => {
  await client.query(
    `DELETE FROM requisition_supporting
     WHERE requisition_submission_id = $1`,
    [requisitionSubmissionId],
  );

  for (const attachment of attachments) {
    const name = clean(attachment);
    if (!name) continue;
    await client.query(
      `INSERT INTO requisition_supporting (
         requisition_submission_id,
         document_name,
         document_type,
         file_reference,
         mime_type,
         metadata
       ) VALUES ($1, $2, '', $3, '', '{}'::jsonb)`,
      [requisitionSubmissionId, name, `upload://${name}`],
    );
  }
};

const saveConsultantDraftByScheduleId = async (
  client,
  scheduleId,
  { remarks = "", attachments = [] },
) => {
  const latest = await loadLatestConsultantSubmissionByScheduleId(client, scheduleId);
  if (!latest) return null;

  const metadata = {
    ...(latest.metadata || {}),
    remarks: clean(remarks),
  };
  await client.query(
    `UPDATE requisition_submission
     SET metadata = $2::jsonb,
         updated_at = NOW()
     WHERE id = $1`,
    [latest.id, JSON.stringify(metadata)],
  );
  await replaceConsultantDraftSupportings(client, Number(latest.id), attachments);
  return Number(latest.id);
};

const submitConsultantDraftByScheduleId = async (client, scheduleId) => {
  const latest = await loadLatestConsultantSubmissionByScheduleId(client, scheduleId);
  if (!latest) return null;

  const metadata = {
    ...(latest.metadata || {}),
    submittedAt: new Date().toISOString(),
  };
  await client.query(
    `UPDATE requisition_submission
     SET approval_status = 'PENDING',
         metadata = $2::jsonb,
         updated_at = NOW()
     WHERE id = $1`,
    [latest.id, JSON.stringify(metadata)],
  );
  const baseResult = await client.query(
    `SELECT requisition_base_id
     FROM requisition_submission
     WHERE id = $1`,
    [latest.id],
  );
  if (baseResult.rows.length) {
    await refreshBaseSummary(client, Number(baseResult.rows[0].requisition_base_id));
  }
  return Number(latest.id);
};

module.exports = {
  buildConsultantDraftRow,
  buildConsultantRequisitionReqId,
  buildConsultantRequisitionUpsertPayload,
  buildConsultantReviewRow,
  buildVisibleConsultantDraftQuery,
  buildVisibleConsultantReviewQuery,
  loadVisibleConsultantDraftRows,
  loadVisibleConsultantReviewRows,
  saveConsultantDraftByScheduleId,
  submitConsultantDraftByScheduleId,
  syncConsultantRequisitionApprovalByScheduleId,
  syncConsultantRequisitionsForConsultant,
};
