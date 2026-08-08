const assert = require("node:assert/strict");

const {
  getActiveClassificationConfig,
  getPrimaryCompanyId,
  updateActiveClassificationConfig,
} = require("./contextConfig.cjs");

const runCase = async (name, assertion) => {
  try {
    await assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("loads the primary active company id", async () => {
  const pool = {
    query: async () => ({
      rows: [{ id: 7 }],
    }),
  };

  const companyId = await getPrimaryCompanyId(pool);
  assert.equal(companyId, 7);
});

runCase("returns active classification config for a company", async () => {
  const pool = {
    query: async () => ({
      rows: [
        {
          id: 11,
          company_id: 1,
          dimensions: ["location", "project"],
          primary_axis: "location",
          auto_resolve: true,
          effective_from_date: "2026-04-14",
          effective_from_ts: "2026-04-14T09:30:00.000Z",
          effective_to_date: null,
          effective_to_ts: null,
        },
      ],
    }),
  };

  const config = await getActiveClassificationConfig(pool, 1, "2026-04-14T10:00:00.000Z");
  assert.deepEqual(config.dimensions, ["location", "project"]);
  assert.equal(config.primaryAxis, "location");
  assert.equal(config.companyId, 1);
});

runCase("rejects invalid classification mix updates", async () => {
  const pool = {
    connect: async () => {
      throw new Error("should not connect for invalid payload");
    },
  };

  await assert.rejects(
    () =>
      updateActiveClassificationConfig(pool, {
        companyId: 1,
        dimensions: ["location", "project"],
        primaryAxis: "grantor",
        changedBy: "test",
      }),
    (error) => error.code === "CLASSIFICATION_CONFIG_INVALID",
  );
});

runCase("closes active config and inserts a new version atomically", async () => {
  const statements = [];
  let released = false;

  const client = {
    query: async (sql, params) => {
      statements.push({ sql: String(sql), params });

      if (String(sql).includes("SELECT id, effective_from_ts")) {
        return {
          rows: [
            {
              id: 18,
              effective_from_ts: "2026-04-14T08:00:00.000Z",
            },
          ],
        };
      }

      if (String(sql).includes("INSERT INTO company_context_config")) {
        return {
          rows: [
            {
              id: 19,
              company_id: 1,
              dimensions: ["location", "project"],
              primary_axis: "location",
              auto_resolve: true,
              effective_from_date: "2026-04-14",
              effective_from_ts: "2026-04-14T10:00:00.000Z",
              effective_to_date: null,
              effective_to_ts: null,
            },
          ],
        };
      }

      return { rows: [] };
    },
    release: () => {
      released = true;
    },
  };

  const pool = {
    connect: async () => client,
  };

  const updated = await updateActiveClassificationConfig(pool, {
    companyId: 1,
    dimensions: ["location", "project"],
    primaryAxis: "location",
    changedBy: "admin",
    effectiveAt: "2026-04-14T10:00:00.000Z",
  });

  assert.equal(updated.id, 19);
  assert.equal(released, true);
  assert.equal(
    statements.some((entry) => entry.sql.includes("BEGIN")),
    true,
  );
  assert.equal(
    statements.some((entry) => entry.sql.includes("UPDATE company_context_config")),
    true,
  );
  assert.equal(
    statements.some((entry) => entry.sql.includes("INSERT INTO company_context_config")),
    true,
  );
  assert.equal(
    statements.some((entry) => entry.sql.includes("COMMIT")),
    true,
  );
});
