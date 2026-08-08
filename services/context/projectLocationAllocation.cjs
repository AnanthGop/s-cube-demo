const ALLOCATION_VALIDATION_ERROR = "ALLOCATION_VALIDATION_ERROR";
const ALLOCATION_OVERRIDE_REASON_REQUIRED = "ALLOCATION_OVERRIDE_REASON_REQUIRED";

const buildError = (message, code) => {
  const error = new Error(message);
  error.code = code;
  return error;
};

const normalizeAllocationLines = (lines = []) => {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw buildError("At least one allocation line is required.", ALLOCATION_VALIDATION_ERROR);
  }

  const normalized = lines.map((line) => {
    const locationId = Number(line?.locationId ?? line?.location_id);
    const allocationPercent = Number(line?.allocationPercent ?? line?.allocation_percent);

    if (!Number.isInteger(locationId) || locationId <= 0) {
      throw buildError("Each allocation line requires a valid locationId.", ALLOCATION_VALIDATION_ERROR);
    }
    if (!Number.isFinite(allocationPercent) || allocationPercent <= 0 || allocationPercent > 100) {
      throw buildError(
        "Each allocationPercent must be greater than 0 and less than or equal to 100.",
        ALLOCATION_VALIDATION_ERROR,
      );
    }

    return {
      locationId,
      allocationPercent: Number(allocationPercent.toFixed(4)),
    };
  });

  const deduped = new Map();
  for (const row of normalized) {
    if (deduped.has(row.locationId)) {
      throw buildError(
        `Duplicate locationId in allocation lines: ${row.locationId}`,
        ALLOCATION_VALIDATION_ERROR,
      );
    }
    deduped.set(row.locationId, row);
  }

  return [...deduped.values()].sort((a, b) => a.locationId - b.locationId);
};

const assertValidAllocationLines = (lines = []) => {
  const normalized = normalizeAllocationLines(lines);
  const total = Number(
    normalized
      .reduce((sum, row) => sum + row.allocationPercent, 0)
      .toFixed(4),
  );

  if (total !== 100) {
    throw buildError(
      `Allocation percent total must be exactly 100. Current total: ${total}`,
      ALLOCATION_VALIDATION_ERROR,
    );
  }

  return normalized;
};

const calculateAutoSplit = (amount, lines = []) => {
  const normalized = assertValidAllocationLines(lines);
  const amountNum = Number(amount);

  if (!Number.isFinite(amountNum) || amountNum < 0) {
    throw buildError("A valid non-negative amount is required.", ALLOCATION_VALIDATION_ERROR);
  }

  const totalPaise = Math.round(amountNum * 100);
  const computed = normalized.map((row) => {
    const rawPaise = (totalPaise * row.allocationPercent) / 100;
    const floored = Math.floor(rawPaise);
    return {
      ...row,
      rawPaise,
      allocatedPaise: floored,
      remainder: rawPaise - floored,
    };
  });

  let remainderPaise =
    totalPaise - computed.reduce((sum, row) => sum + row.allocatedPaise, 0);
  computed.sort((a, b) => {
    if (b.remainder !== a.remainder) return b.remainder - a.remainder;
    return a.locationId - b.locationId;
  });

  for (let index = 0; index < computed.length && remainderPaise > 0; index += 1) {
    computed[index].allocatedPaise += 1;
    remainderPaise -= 1;
  }

  return computed
    .sort((a, b) => a.locationId - b.locationId)
    .map((row) => ({
      locationId: row.locationId,
      allocationPercent: row.allocationPercent,
      allocatedAmount: Number((row.allocatedPaise / 100).toFixed(2)),
    }));
};

const normalizeSplitRows = (rows = []) =>
  (Array.isArray(rows) ? rows : [])
    .map((row) => ({
      locationId: Number(row?.locationId ?? row?.location_id),
      allocatedAmount: Number(Number(row?.allocatedAmount ?? row?.allocated_amount ?? 0).toFixed(2)),
    }))
    .filter((row) => Number.isInteger(row.locationId) && Number.isFinite(row.allocatedAmount))
    .sort((a, b) => a.locationId - b.locationId);

const hasSplitChanged = ({ baseline = [], edited = [] }) => {
  const baseRows = normalizeSplitRows(baseline);
  const editedRows = normalizeSplitRows(edited);
  if (baseRows.length !== editedRows.length) return true;

  for (let index = 0; index < baseRows.length; index += 1) {
    if (baseRows[index].locationId !== editedRows[index].locationId) return true;
    if (baseRows[index].allocatedAmount !== editedRows[index].allocatedAmount) return true;
  }

  return false;
};

const validateOverrideReason = ({ baseline = [], edited = [], overrideReason = "" }) => {
  if (!hasSplitChanged({ baseline, edited })) return;

  const reason = String(overrideReason || "").trim();
  if (!reason) {
    throw buildError(
      "Override reason is mandatory whenever allocation split is edited.",
      ALLOCATION_OVERRIDE_REASON_REQUIRED,
    );
  }
};

const getActiveProjectLocationAllocation = async (pool, { companyId, projectId }) => {
  const setResult = await pool.query(
    `SELECT
       id,
       company_id,
       project_id,
       status,
       created_by,
       created_at
     FROM project_location_allocation_set
     WHERE company_id = $1
       AND project_id = $2
       AND status = 'Active'
     ORDER BY id DESC
     LIMIT 1`,
    [companyId, projectId],
  );

  if (!setResult.rows.length) return null;
  const setRow = setResult.rows[0];

  const lineResult = await pool.query(
    `SELECT
       l.location_id,
       l.allocation_percent,
       m.location_name
     FROM project_location_allocation_line l
     JOIN location_master m ON m.id = l.location_id
     WHERE l.allocation_set_id = $1
     ORDER BY l.location_id ASC`,
    [setRow.id],
  );

  return {
    id: Number(setRow.id),
    companyId: Number(setRow.company_id),
    projectId: Number(setRow.project_id),
    status: setRow.status,
    createdBy: setRow.created_by || null,
    createdAt: setRow.created_at || null,
    lines: lineResult.rows.map((row) => ({
      locationId: Number(row.location_id),
      locationName: row.location_name,
      allocationPercent: Number(row.allocation_percent),
    })),
  };
};

const setActiveProjectLocationAllocation = async (
  pool,
  { companyId, projectId, lines = [], changedBy = null },
) => {
  const normalizedLines = assertValidAllocationLines(lines);
  const locationIds = normalizedLines.map((row) => row.locationId);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const coverage = await client.query(
      `SELECT DISTINCT location_id
       FROM context_key
       WHERE company_id = $1
         AND project_id = $2
         AND is_active = true
         AND grantor_id IS NULL
         AND fund_type_id IS NULL
         AND location_id = ANY($3::bigint[])`,
      [companyId, projectId, locationIds],
    );
    const coveredIds = new Set(coverage.rows.map((row) => Number(row.location_id)));
    const missingIds = locationIds.filter((locationId) => !coveredIds.has(locationId));
    if (missingIds.length) {
      throw buildError(
        `Allocation lines include locations not mapped in active project-location context: ${missingIds.join(", ")}`,
        ALLOCATION_VALIDATION_ERROR,
      );
    }

    await client.query(
      `UPDATE project_location_allocation_set
       SET status = 'Inactive',
           deactivated_at = NOW()
       WHERE company_id = $1
         AND project_id = $2
         AND status = 'Active'`,
      [companyId, projectId],
    );

    const insertedSet = await client.query(
      `INSERT INTO project_location_allocation_set (
         company_id,
         project_id,
         status,
         created_by
       ) VALUES (
         $1, $2, 'Active', $3
       )
       RETURNING id`,
      [companyId, projectId, changedBy],
    );

    const allocationSetId = Number(insertedSet.rows[0].id);
    for (const line of normalizedLines) {
      await client.query(
        `INSERT INTO project_location_allocation_line (
           allocation_set_id,
           location_id,
           allocation_percent
         ) VALUES (
           $1, $2, $3
         )`,
        [allocationSetId, line.locationId, line.allocationPercent],
      );
    }

    await client.query("COMMIT");
    return getActiveProjectLocationAllocation(pool, { companyId, projectId });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  ALLOCATION_OVERRIDE_REASON_REQUIRED,
  ALLOCATION_VALIDATION_ERROR,
  assertValidAllocationLines,
  calculateAutoSplit,
  getActiveProjectLocationAllocation,
  hasSplitChanged,
  normalizeAllocationLines,
  setActiveProjectLocationAllocation,
  validateOverrideReason,
};
