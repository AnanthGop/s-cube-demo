import { createRequire } from "node:module";
import { describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);
const createInvestmentsRouter = require("../../routes/investments.cjs");

const createResponse = () => {
  const res: any = {
    status: vi.fn(() => res),
    json: vi.fn(() => res),
  };
  return res;
};

describe("investment bank balances routes", () => {
  it("returns all COA bank account ledgers merged with saved date values and snapshot corpus", async () => {
    const pool = {
      query: vi
        .fn()
        .mockResolvedValueOnce({
          rows: [{ corpus_funds_lc: "7500", corpus_funds_fc: "1250" }],
        })
        .mockResolvedValueOnce({
          rows: [
            {
              ledger_id: 10,
              ledger_name: "Axis Bank",
              group_name: "Bank Accounts",
            },
            {
              ledger_id: 20,
              ledger_name: "HDFC Bank",
              group_name: "Bank Accounts",
            },
          ],
        })
        .mockResolvedValueOnce({
          rows: [
            {
              id: 99,
              entry_date: "2026-04-01",
              bank_account_name: "Axis Bank",
              balance_as_on_date: "1000",
              float_amount: "100",
              balance_for_fd: "900",
              coa_bank_account_ledger_id: 10,
            },
          ],
        }),
      connect: vi.fn(),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/bank-balances" && item.route?.methods?.get);
    const res = createResponse();

    await layer.route.stack[0].handle({ query: { date: "2026-04-01" } }, res);

    expect(res.json).toHaveBeenCalled();
    const payload = res.json.mock.calls[0][0];
    expect(payload.snapshot).toEqual({
      corpusFundsLc: 7500,
      corpusFundsFc: 1250,
      totalCorpus: 8750,
    });
    expect(payload.rows).toHaveLength(2);
    expect(payload.rows[0]).toEqual(expect.objectContaining({
      id: 99,
      entryDate: "2026-04-01",
      coaBankAccountLedgerId: 10,
      bankAccount: "Axis Bank",
      balanceAsOnDate: 1000,
      float: 100,
      balanceForFd: 900,
    }));
    expect(payload.rows[1]).toEqual(expect.objectContaining({
      id: undefined,
      entryDate: "2026-04-01",
      coaBankAccountLedgerId: 20,
      bankAccount: "HDFC Bank",
      balanceAsOnDate: 0,
      float: 0,
      balanceForFd: 0,
    }));
  });

  it("overwrites COA bank balance entries for the same date and ledger", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql.includes("WITH RECURSIVE bank_groups")) {
          return { rows: [{ ledger_id: 10 }, { ledger_id: 20 }] };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = {
      query: vi.fn(),
      connect: vi.fn().mockResolvedValue(client),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/bank-balances/entries" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack.at(-1).handle(
      {
        body: {
          entryDate: "2026-04-01",
          rows: [
            { coaBankAccountLedgerId: 10, bankAccount: "Axis", balanceAsOnDate: 1000, float: 100 },
            { coaBankAccountLedgerId: 20, bankAccount: "HDFC", balanceAsOnDate: 500, float: 50 },
          ],
        },
      },
      res,
    );

    expect(client.query).toHaveBeenCalled();
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining("BEGIN"));
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining("COMMIT"));
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("ON CONFLICT (company_id, entry_date, coa_bank_account_ledger_id)"),
      [1, "2026-04-01", 10, "Axis", 1000, 100, 900],
    );
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("ON CONFLICT (company_id, entry_date, coa_bank_account_ledger_id)"),
      [1, "2026-04-01", 20, "HDFC", 500, 50, 450],
    );
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ ok: true }));
  });

  it("saves independent corpus LC and FC snapshot values by date", async () => {
    const pool = {
      query: vi.fn().mockResolvedValue({
        rows: [{
          corpus_funds_lc: "7000",
          corpus_funds_fc: "1200",
        }],
      }),
      connect: vi.fn(),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/bank-balances/snapshot" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack.at(-1).handle(
      { body: { entryDate: "2026-04-01", corpusFundsLc: 7000, corpusFundsFc: 1200 } },
      res,
    );

    const payload = res.json.mock.calls[0][0];
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("ON CONFLICT (company_id, entry_date)"),
      [1, "2026-04-01", 7000, 1200],
    );
    expect(payload.snapshot.totalCorpus).toBe(8200);
  });
});
