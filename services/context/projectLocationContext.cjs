const normalizeName = (value) => String(value ?? "").trim();

const normalizeNameKey = (value) => normalizeName(value).toLowerCase();

const quoteArrayValue = (values = []) =>
  values
    .map((value) => normalizeName(value))
    .filter(Boolean)
    .map((value) => `'${value.replace(/'/g, "''")}'`);

const uniqueLocationNames = (locationNames = []) => {
  const seen = new Set();
  const result = [];

  for (const raw of Array.isArray(locationNames) ? locationNames : []) {
    const normalized = normalizeName(raw);
    if (!normalized) continue;
    const key = normalizeNameKey(normalized);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(normalized);
  }

  return result;
};

const buildLocationNameMap = (rows = []) => {
  const map = new Map();
  for (const row of rows) {
    const key = normalizeNameKey(row?.location_name);
    if (!key) continue;
    map.set(key, Number(row.id));
  }
  return map;
};

const loadLocationsByNames = async (poolOrClient, locationNames) => {
  const normalized = uniqueLocationNames(locationNames);
  if (!normalized.length) return [];

  const result = await poolOrClient.query(
    `SELECT id, location_name
     FROM location_master
     WHERE LOWER(location_name) = ANY($1::text[])`,
    [normalized.map((name) => normalizeNameKey(name))],
  );

  return result.rows;
};

const syncProjectLocationContext = async (
  poolOrClient,
  { companyId, projectId, locationNames = [] },
) => {
  const normalizedCompanyId = Number(companyId);
  const normalizedProjectId = Number(projectId);
  if (!Number.isInteger(normalizedCompanyId) || normalizedCompanyId <= 0) {
    throw new Error("A valid companyId is required.");
  }
  if (!Number.isInteger(normalizedProjectId) || normalizedProjectId <= 0) {
    throw new Error("A valid projectId is required.");
  }

  const selectedNames = uniqueLocationNames(locationNames);
  const locationRows = await loadLocationsByNames(poolOrClient, selectedNames);
  const locationNameMap = buildLocationNameMap(locationRows);

  const locationIds = [];
  const missingLocationNames = [];
  for (const name of selectedNames) {
    const locationId = locationNameMap.get(normalizeNameKey(name));
    if (!locationId) {
      missingLocationNames.push(name);
      continue;
    }
    locationIds.push(locationId);
  }

  await poolOrClient.query(
    `UPDATE context_key
     SET is_active = false
     WHERE company_id = $1
       AND project_id = $2
       AND grantor_id IS NULL
       AND fund_type_id IS NULL`,
    [normalizedCompanyId, normalizedProjectId],
  );

  for (const locationId of locationIds) {
    await poolOrClient.query(
      `INSERT INTO context_key (
         company_id,
         location_id,
         project_id,
         grantor_id,
         fund_type_id,
         is_active
       ) VALUES (
         $1, $2, $3, NULL, NULL, true
       )
       ON CONFLICT (company_id, location_id, project_id, grantor_id, fund_type_id)
       DO UPDATE SET
         is_active = EXCLUDED.is_active`,
      [normalizedCompanyId, locationId, normalizedProjectId],
    );
  }

  return {
    companyId: normalizedCompanyId,
    projectId: normalizedProjectId,
    locationIds,
    missingLocationNames,
    selectedLocationNames: selectedNames,
  };
};

module.exports = {
  buildLocationNameMap,
  quoteArrayValue,
  syncProjectLocationContext,
  uniqueLocationNames,
};
