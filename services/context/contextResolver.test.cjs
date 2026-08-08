const assert = require("node:assert/strict");

const {
  getClassificationOptions,
  pickClassificationFields,
  validateClassificationContext,
} = require("./contextResolver.cjs");

const runCase = async (name, assertion) => {
  try {
    await assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("extracts only configured classification fields from payload", () => {
  const picked = pickClassificationFields(
    {
      location_id: 10,
      project_id: "21",
      vendor_name: "Acme",
    },
    ["location", "project"],
  );

  assert.deepEqual(picked, {
    location_id: 10,
    project_id: 21,
  });
});

runCase("filters options by parent classifications only", async () => {
  let optionsQuery = null;
  const pool = {
    query: async (sql, params) => {
      if (String(sql).includes("FROM context_dimension_master")) {
        return {
          rows: [
            {
              dimension_key: "project",
              master_table: "project_master",
              master_pk: "id",
              master_label_col: "project_name",
              depends_on: ["location"],
            },
          ],
        };
      }

      optionsQuery = { sql: String(sql), params };
      return {
        rows: [{ id: 33, label: "Project A" }],
      };
    },
  };

  const options = await getClassificationOptions(pool, {
    companyId: 1,
    dimensionKey: "project",
    filters: {
      location_id: 5,
      project_id: 100,
    },
  });

  assert.equal(options.length, 1);
  assert.deepEqual(optionsQuery.params, [1, 5]);
  assert.equal(optionsQuery.sql.includes('ck."location_id" = $2'), true);
  assert.equal(optionsQuery.sql.includes("ck.project_id ="), false);
});

runCase("throws CLASSIFICATION_INCOMPLETE for missing required fields", async () => {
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
          effective_from_ts: "2026-04-14T09:00:00.000Z",
          effective_to_date: null,
          effective_to_ts: null,
        },
      ],
    }),
  };

  await assert.rejects(
    () =>
      validateClassificationContext(pool, {
        companyId: 1,
        txnDate: "2026-04-14",
        context: {
          location_id: 9,
          project_id: null,
        },
      }),
    (error) => error.code === "CLASSIFICATION_INCOMPLETE",
  );
});

runCase("throws CLASSIFICATION_INVALID when combination is absent in context_key", async () => {
  let callCount = 0;
  const pool = {
    query: async () => {
      callCount += 1;
      if (callCount === 1) {
        return {
          rows: [
            {
              id: 11,
              company_id: 1,
              dimensions: ["location", "project"],
              primary_axis: "location",
              auto_resolve: true,
              effective_from_date: "2026-04-14",
              effective_from_ts: "2026-04-14T09:00:00.000Z",
              effective_to_date: null,
              effective_to_ts: null,
            },
          ],
        };
      }

      return { rows: [] };
    },
  };

  await assert.rejects(
    () =>
      validateClassificationContext(pool, {
        companyId: 1,
        txnDate: "2026-04-14",
        context: {
          location_id: 9,
          project_id: 13,
        },
      }),
    (error) => error.code === "CLASSIFICATION_INVALID",
  );
});
