const assert = require("node:assert/strict");

const {
  backfillHistoricalConsultantVouchers,
} = require("./backfillHistoricalConsultantVouchers.cjs");

const runCase = async (name, assertion) => {
  try {
    await assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("backfills consultant historical rows and preserves existing voucher numbers", async () => {
  const queries = [];
  const client = {
    async query(sql, params = []) {
      queries.push({ sql, params });
      if (String(sql).includes("FROM recurring_schedules")) {
        return {
          rows: [
            { id: 209, schedule_month: "2026-03-01" },
            { id: 210, schedule_month: "2026-04-01" },
          ],
        };
      }
      return { rows: [] };
    },
  };

  const result = await backfillHistoricalConsultantVouchers(client, {
    cutoffMonth: "2026-04-01",
  });

  assert.deepEqual(result, { updatedCount: 1 });
  assert.equal(queries.length, 4);
  assert.match(queries[1].sql, /UPDATE recurring_schedules/i);
  assert.deepEqual(queries[1].params, [209, "EV-202603-209", "PV-202603-209"]);
  assert.match(queries[2].sql, /UPDATE requisition_submission rs/i);
  assert.deepEqual(queries[2].params, ["209"]);
  assert.match(queries[3].sql, /UPDATE requisition_base/i);
  assert.deepEqual(queries[3].params, ["209"]);
});
