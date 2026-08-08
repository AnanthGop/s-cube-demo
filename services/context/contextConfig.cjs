const CLASSIFICATION_CONFIG_INVALID = "CLASSIFICATION_CONFIG_INVALID";
const CLASSIFICATION_CONFIG_NOT_FOUND = "CLASSIFICATION_CONFIG_NOT_FOUND";

const buildError = (message, code) => {
  const error = new Error(message);
  error.code = code;
  return error;
};

const normalizeTimestampInput = (value) => {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return value.toISOString();
  }

  const raw = String(value || "").trim();
  if (!raw) return null;

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
};

const normalizeDimensionKeys = (dimensions) => {
  if (!Array.isArray(dimensions)) return [];

  const normalized = dimensions
    .map((value) => String(value || "").trim().toLowerCase())
    .filter(Boolean);

  return [...new Set(normalized)];
};

const normalizeConfigRow = (row) => ({
  id: Number(row.id),
  companyId: Number(row.company_id),
  dimensions: Array.isArray(row.dimensions) ? row.dimensions : [],
  primaryAxis: String(row.primary_axis || ""),
  autoResolve: Boolean(row.auto_resolve),
  effectiveFromDate: row.effective_from_date || null,
  effectiveFromTs: row.effective_from_ts || null,
  effectiveToDate: row.effective_to_date || null,
  effectiveToTs: row.effective_to_ts || null,
  createdBy: row.created_by || null,
  createdAt: row.created_at || null,
});

const getPrimaryCompanyId = async (pool) => {
  const active = await pool.query(
    `SELECT id
     FROM company_master
     WHERE LOWER(COALESCE(status, 'active')) = 'active'
     ORDER BY id ASC
     LIMIT 1`,
  );

  if (active.rows.length) return Number(active.rows[0].id);

  const fallback = await pool.query(
    `SELECT id
     FROM company_master
     ORDER BY id ASC
     LIMIT 1`,
  );

  if (fallback.rows.length) return Number(fallback.rows[0].id);

  throw buildError(
    "No company row exists in company_master. Create a company before configuring classifications.",
    CLASSIFICATION_CONFIG_NOT_FOUND,
  );
};

const getActiveClassificationConfig = async (pool, companyId, asOf = null) => {
  const effectiveAt = normalizeTimestampInput(asOf || new Date());
  if (!effectiveAt) {
    throw buildError(
      "A valid as-of date/time is required to load the active classification config.",
      CLASSIFICATION_CONFIG_INVALID,
    );
  }

  const result = await pool.query(
    `SELECT
       id,
       company_id,
       dimensions,
       primary_axis,
       auto_resolve,
       effective_from_date,
       effective_from_ts,
       effective_to_date,
       effective_to_ts,
       created_by,
       created_at
     FROM company_context_config
     WHERE company_id = $1
       AND effective_from_ts <= $2::timestamptz
       AND (effective_to_ts IS NULL OR effective_to_ts > $2::timestamptz)
     ORDER BY effective_from_ts DESC
     LIMIT 1`,
    [companyId, effectiveAt],
  );

  if (!result.rows.length) {
    throw buildError(
      `No active classification config exists for company ${companyId} at ${effectiveAt}.`,
      CLASSIFICATION_CONFIG_NOT_FOUND,
    );
  }

  return normalizeConfigRow(result.rows[0]);
};

const updateActiveClassificationConfig = async (
  pool,
  { companyId, dimensions, primaryAxis, autoResolve = true, changedBy = null, effectiveAt = null },
) => {
  const normalizedDimensions = normalizeDimensionKeys(dimensions);
  const normalizedPrimary = String(primaryAxis || "").trim().toLowerCase();

  if (!normalizedDimensions.length) {
    throw buildError(
      "At least one classification is required in the active mix.",
      CLASSIFICATION_CONFIG_INVALID,
    );
  }

  if (!normalizedPrimary || !normalizedDimensions.includes(normalizedPrimary)) {
    throw buildError(
      "primaryAxis must be one of the selected classifications.",
      CLASSIFICATION_CONFIG_INVALID,
    );
  }

  const effectiveTs = normalizeTimestampInput(effectiveAt || new Date());
  if (!effectiveTs) {
    throw buildError(
      "A valid effective timestamp is required.",
      CLASSIFICATION_CONFIG_INVALID,
    );
  }

  const effectiveDate = effectiveTs.slice(0, 10);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const active = await client.query(
      `SELECT id, effective_from_ts
       FROM company_context_config
       WHERE company_id = $1
         AND effective_to_ts IS NULL
       FOR UPDATE`,
      [companyId],
    );

    if (active.rows.length) {
      const activeFromTs = normalizeTimestampInput(active.rows[0].effective_from_ts);
      if (activeFromTs && effectiveTs < activeFromTs) {
        throw buildError(
          `effectiveAt (${effectiveTs}) cannot be before the active config start (${activeFromTs}).`,
          CLASSIFICATION_CONFIG_INVALID,
        );
      }

      await client.query(
        `UPDATE company_context_config
         SET effective_to_date = $2::date,
             effective_to_ts = $3::timestamptz
         WHERE id = $1`,
        [active.rows[0].id, effectiveDate, effectiveTs],
      );
    }

    const inserted = await client.query(
      `INSERT INTO company_context_config (
         company_id,
         dimensions,
         primary_axis,
         auto_resolve,
         effective_from_date,
         effective_from_ts,
         created_by
       ) VALUES (
         $1, $2::text[], $3, $4, $5::date, $6::timestamptz, $7
       )
       RETURNING
         id,
         company_id,
         dimensions,
         primary_axis,
         auto_resolve,
         effective_from_date,
         effective_from_ts,
         effective_to_date,
         effective_to_ts,
         created_by,
         created_at`,
      [
        companyId,
        normalizedDimensions,
        normalizedPrimary,
        autoResolve,
        effectiveDate,
        effectiveTs,
        changedBy,
      ],
    );

    await client.query("COMMIT");
    return normalizeConfigRow(inserted.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  CLASSIFICATION_CONFIG_INVALID,
  CLASSIFICATION_CONFIG_NOT_FOUND,
  getActiveClassificationConfig,
  getPrimaryCompanyId,
  normalizeConfigRow,
  normalizeDimensionKeys,
  normalizeTimestampInput,
  updateActiveClassificationConfig,
};
