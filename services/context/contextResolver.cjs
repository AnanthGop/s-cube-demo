const {
  getActiveClassificationConfig,
} = require("./contextConfig.cjs");

const CLASSIFICATION_INCOMPLETE = "CLASSIFICATION_INCOMPLETE";
const CLASSIFICATION_INVALID = "CLASSIFICATION_INVALID";

const IDENTIFIER_RE = /^[a-z_][a-z0-9_]*$/;

const buildError = (message, code) => {
  const error = new Error(message);
  error.code = code;
  return error;
};

const normalizeId = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const assertSafeIdentifier = (identifier, label = "identifier") => {
  const value = String(identifier || "").trim();
  if (!IDENTIFIER_RE.test(value)) {
    throw new Error(`Unsafe ${label}: ${identifier}`);
  }
  return value;
};

const quoteIdentifier = (identifier, label = "identifier") => {
  const safe = assertSafeIdentifier(identifier, label);
  return `"${safe}"`;
};

const pickClassificationFields = (body = {}, dimensions = []) => {
  const context = {};
  for (const dimension of dimensions) {
    const key = `${String(dimension).trim().toLowerCase()}_id`;
    context[key] = normalizeId(body[key]);
  }
  return context;
};

const getClassificationOptions = async (
  pool,
  { companyId, dimensionKey, filters = {} },
) => {
  const key = assertSafeIdentifier(String(dimensionKey || "").trim().toLowerCase(), "dimension key");
  const dimResult = await pool.query(
    `SELECT
       dimension_key,
       master_table,
       master_pk,
       master_label_col,
       depends_on
     FROM context_dimension_master
     WHERE dimension_key = $1
     LIMIT 1`,
    [key],
  );

  if (!dimResult.rows.length) {
    throw buildError(`Unknown classification: ${dimensionKey}`, CLASSIFICATION_INVALID);
  }

  const dim = dimResult.rows[0];
  const masterTable = quoteIdentifier(dim.master_table, "master table");
  const masterPk = quoteIdentifier(dim.master_pk || "id", "master primary key");
  const masterLabel = quoteIdentifier(dim.master_label_col, "master label column");
  const targetColumn = quoteIdentifier(`${key}_id`, "context key column");

  const dependsOn = Array.isArray(dim.depends_on) ? dim.depends_on : [];
  const params = [companyId];
  const clauses = ["ck.company_id = $1", "ck.is_active = true", `ck.${targetColumn} IS NOT NULL`];

  for (const parentDimension of dependsOn) {
    const parentKey = assertSafeIdentifier(parentDimension, "depends_on dimension");
    const filterField = `${parentKey}_id`;
    const value = normalizeId(filters[filterField]);
    if (value === null) continue;
    params.push(value);
    clauses.push(`ck.${quoteIdentifier(filterField, "filter column")} = $${params.length}`);
  }

  const sql = `
    SELECT DISTINCT
      m.${masterPk} AS id,
      m.${masterLabel} AS label
    FROM context_key ck
    JOIN ${masterTable} m
      ON m.${masterPk} = ck.${targetColumn}
    WHERE ${clauses.join(" AND ")}
    ORDER BY label ASC
  `;

  const result = await pool.query(sql, params);
  return result.rows;
};

const validateClassificationContext = async (
  pool,
  { companyId, txnDate = null, context = {}, activeConfig = null },
) => {
  const config = activeConfig || (await getActiveClassificationConfig(pool, companyId, txnDate));
  const dimensions = Array.isArray(config.dimensions) ? config.dimensions : [];

  const missing = dimensions.filter(
    (dimension) => normalizeId(context[`${dimension}_id`]) === null,
  );

  if (missing.length) {
    throw buildError(
      `Missing required classifications: ${missing.join(", ")}`,
      CLASSIFICATION_INCOMPLETE,
    );
  }

  const params = [companyId];
  const clauses = ["company_id = $1", "is_active = true"];

  for (const dimension of dimensions) {
    const field = `${assertSafeIdentifier(dimension, "dimension key")}_id`;
    params.push(normalizeId(context[field]));
    clauses.push(`${quoteIdentifier(field, "context field")} = $${params.length}`);
  }

  const result = await pool.query(
    `SELECT 1
     FROM context_key
     WHERE ${clauses.join(" AND ")}
     LIMIT 1`,
    params,
  );

  if (!result.rows.length) {
    throw buildError(
      "Selected classification combination is not defined in context_key.",
      CLASSIFICATION_INVALID,
    );
  }

  return {
    ok: true,
    config,
  };
};

module.exports = {
  CLASSIFICATION_INCOMPLETE,
  CLASSIFICATION_INVALID,
  assertSafeIdentifier,
  getClassificationOptions,
  normalizeId,
  pickClassificationFields,
  quoteIdentifier,
  validateClassificationContext,
};
