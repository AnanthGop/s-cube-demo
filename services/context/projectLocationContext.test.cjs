const assert = require("node:assert/strict");

const {
  buildLocationNameMap,
  syncProjectLocationContext,
} = require("./projectLocationContext.cjs");

const runCase = async (name, assertion) => {
  try {
    await assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("buildLocationNameMap normalizes and de-duplicates location names", () => {
  const map = buildLocationNameMap([
    { id: 1, location_name: "Mumbai Office" },
    { id: 2, location_name: "Bangalore Office" },
  ]);

  assert.equal(map.get("mumbai office"), 1);
  assert.equal(map.get("bangalore office"), 2);
});

runCase("syncProjectLocationContext deactivates old mappings and upserts selected rows", async () => {
  const statements = [];
  const poolOrClient = {
    query: async (sql, params) => {
      statements.push({
        sql: String(sql).replace(/\s+/g, " ").trim(),
        params,
      });

      if (String(sql).includes("FROM location_master")) {
        return {
          rows: [
            { id: 10, location_name: "Mumbai Office" },
            { id: 11, location_name: "Bangalore Office" },
          ],
        };
      }

      return { rows: [] };
    },
  };

  const result = await syncProjectLocationContext(poolOrClient, {
    companyId: 1,
    projectId: 99,
    locationNames: ["Mumbai Office", "Bangalore Office", "Mumbai Office"],
  });

  assert.equal(result.projectId, 99);
  assert.equal(result.companyId, 1);
  assert.deepEqual(result.missingLocationNames, []);
  assert.deepEqual(result.locationIds, [10, 11]);

  assert.equal(
    statements.some((entry) => entry.sql.includes("UPDATE context_key SET is_active = false")),
    true,
  );
  assert.equal(
    statements.filter((entry) => entry.sql.includes("INSERT INTO context_key")).length,
    2,
  );
});

runCase("syncProjectLocationContext reports missing names without failing", async () => {
  const poolOrClient = {
    query: async (sql) => {
      if (String(sql).includes("FROM location_master")) {
        return {
          rows: [{ id: 10, location_name: "Mumbai Office" }],
        };
      }
      return { rows: [] };
    },
  };

  const result = await syncProjectLocationContext(poolOrClient, {
    companyId: 1,
    projectId: 77,
    locationNames: ["Mumbai Office", "Unknown Location"],
  });

  assert.deepEqual(result.locationIds, [10]);
  assert.deepEqual(result.missingLocationNames, ["Unknown Location"]);
});
