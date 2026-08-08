/**
 * Historical rent voucher backfill
 *
 * Applies dummy voucher numbers and approved status to rent schedule rows
 * before a cutoff month so the review queue can focus on the current
 * approval period while still showing historical months as already posted.
 */

const {
  buildHistoricalRentVoucherNumbers,
  shouldBackfillHistoricalRentVoucher,
} = require("./rentVoucherBackfill.cjs");

const backfillHistoricalRentVouchers = async (
  client,
  { cutoffMonth = "2026-04-01" } = {},
) => {
  const result = await client.query(
    `SELECT
       id,
       TO_CHAR(schedule_month, 'YYYY-MM-DD') AS schedule_month
     FROM recurring_schedules
     WHERE schedule_type = 'rent'
     ORDER BY schedule_month ASC, id ASC`,
  );

  let updatedCount = 0;

  for (const row of result.rows) {
    if (
      !shouldBackfillHistoricalRentVoucher({
        scheduleMonth: row.schedule_month,
        cutoffMonth,
      })
    ) {
      continue;
    }

    const { expenseVoucherNo, bankPaymentVoucherNo } =
      buildHistoricalRentVoucherNumbers({
        scheduleId: row.id,
        scheduleMonth: row.schedule_month,
      });

    await client.query(
      `UPDATE recurring_schedules
       SET approval_status = 'Approved',
           approved_at = COALESCE(approved_at, NOW()),
           approved_by = COALESCE(NULLIF(TRIM(approved_by), ''), 'System'),
           expense_voucher_no = COALESCE(NULLIF(TRIM(expense_voucher_no), ''), $2),
           bank_payment_voucher_no = COALESCE(NULLIF(TRIM(bank_payment_voucher_no), ''), $3),
           updated_at = NOW()
       WHERE id = $1`,
      [row.id, expenseVoucherNo, bankPaymentVoucherNo],
    );

    await client.query(
      `UPDATE requisition_submission rs
       SET approval_status = 'APPROVED',
           approved_at = COALESCE(rs.approved_at, NOW()),
           approved_by = COALESCE(NULLIF(TRIM(rs.approved_by), ''), 'System'),
           updated_at = NOW()
       FROM requisition_base rb
       WHERE rs.requisition_base_id = rb.id
         AND rb.source_type = 'rent'
         AND rb.source_record_id = $1`,
      [String(row.id)],
    );

    await client.query(
      `UPDATE requisition_base
       SET workflow_state = 'APPROVED',
           latest_submission_status = 'APPROVED',
           latest_submission_type = COALESCE(latest_submission_type, 'FINAL'),
           latest_submission_no = CASE
             WHEN latest_submission_no <= 0 THEN 1
             ELSE latest_submission_no
           END,
           updated_at = NOW()
       WHERE source_type = 'rent'
         AND source_record_id = $1`,
      [String(row.id)],
    );

    updatedCount += 1;
  }

  return { updatedCount };
};

module.exports = {
  backfillHistoricalRentVouchers,
};
