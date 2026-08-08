import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);
const createInvestmentsRouter = require("../../routes/investments.cjs");
const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const createResponse = () => {
  const res: any = {
    status: vi.fn(() => res),
    json: vi.fn(() => res),
    download: vi.fn(() => res),
  };
  return res;
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("investment setup SQL company scoping", () => {
  it("keeps financial report views scoped by company in the base setup script", () => {
    const setupSql = fs.readFileSync(path.join(workspaceRoot, "sql/investments_setup.sql"), "utf8");

    expect(setupSql).toMatch(/CREATE OR REPLACE VIEW vw_inv_fd_summary AS\s+SELECT\s+fd\.company_id/i);
    expect(setupSql).toMatch(/snap\.company_id\s*=\s*fd\.company_id/i);
    expect(setupSql).toMatch(/WHERE s\.company_id\s*=\s*fd\.company_id/i);
    expect(setupSql).toMatch(/CREATE OR REPLACE VIEW vw_inv_fd_interest_ledger AS\s+SELECT\s+s\.company_id/i);
    expect(setupSql).toMatch(/JOIN inv_fixed_deposit fd ON fd\.company_id\s*=\s*s\.company_id AND fd\.id\s*=\s*s\.fd_id/i);
    expect(setupSql).toMatch(/fy\.company_id\s*=\s*s\.company_id/i);
    expect(setupSql).toMatch(/CREATE OR REPLACE VIEW vw_inv_fy_summary AS\s+SELECT\s+c\.id AS company_id/i);
    expect(setupSql).toMatch(/FROM company_master c\s+JOIN financial_year fy\s+ON fy\.company_id\s*=\s*c\.id/i);
    expect(setupSql).toMatch(/ON s\.company_id\s*=\s*c\.id/i);
    expect(setupSql).toMatch(/fy\.company_id\s*=\s*h\.company_id/i);
  });

  it("moves dependent investment rows when correcting swapped company ownership", () => {
    const migrationSql = fs.readFileSync(
      path.join(workspaceRoot, "sql/investment_company_alignment_migration.sql"),
      "utf8",
    );

    expect(migrationSql).toMatch(/upper\(fd\.bank_name\) LIKE 'SBI%'\s+THEN 1/i);
    expect(migrationSql).toMatch(/upper\(fd\.bank_name\) LIKE 'HDFC%'\s+THEN 2/i);
    expect(migrationSql).toMatch(/UPDATE inv_interest_schedule/i);
    expect(migrationSql).toMatch(/UPDATE inv_fy_opening_snapshot/i);
    expect(migrationSql).toMatch(/UPDATE inv_fd_attachment/i);
    expect(migrationSql).toMatch(/target_fy\.fy_label\s*=\s*source_fy\.fy_label/i);
    expect(migrationSql).toMatch(/UPDATE inv_fixed_deposit/i);
  });
});

describe("investment institutions route", () => {
  it("returns institutions without selecting or serializing pincode", async () => {
    const pool = {
      query: vi.fn().mockResolvedValue({
        rows: [
          {
            id: 1,
            institution_type: "BANKS",
            institution_name: "Federal Bank",
            branch_name: "Main",
            city: "Chennai",
            pincode: "600001",
            tan_number: "CHNT00969D",
            created_at: "2026-01-01",
            updated_at: "2026-01-02",
          },
        ],
      }),
      connect: vi.fn(),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/institutions" && item.route?.methods?.get);
    const res = createResponse();

    await layer.route.stack[0].handle({}, res);

    expect(pool.query.mock.calls[0][0]).not.toMatch(/pincode/i);
    expect(res.json.mock.calls[0][0][0]).not.toHaveProperty("pincode");
  });

  it("saves institutions without inserting or updating pincode", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (String(sql).includes("SELECT id FROM inv_institution WHERE company_id = $1 AND id = $2")) {
          return { rowCount: 1, rows: [{ id: 1 }] };
        }
        if (String(sql).includes("INSERT INTO inv_institution")) {
          return { rowCount: 1, rows: [{ id: 1 }] };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = {
      query: vi.fn().mockResolvedValue({
        rows: [
          {
            id: 1,
            institution_type: "BANKS",
            institution_name: "Federal Bank",
            branch_name: "Main",
            city: "Chennai",
            pincode: "600001",
            tan_number: "CHNT00969D",
            created_at: "2026-01-01",
            updated_at: "2026-01-02",
          },
        ],
      }),
      connect: vi.fn().mockResolvedValue(client),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/institutions" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack.at(-1).handle(
      {
        body: [
          {
            id: 1,
            institutionType: "BANKS",
            institutionName: "Federal Bank",
            branchName: "Main",
            city: "Chennai",
            pincode: "600001",
            tanNumber: "CHNT00969D",
          },
        ],
      },
      res,
    );

    const institutionUpsert = client.query.mock.calls.find((call) =>
      String(call[0]).includes("INSERT INTO inv_institution"),
    ) as any;
    expect(institutionUpsert[0]).not.toMatch(/pincode/i);
    expect(institutionUpsert[1]).toEqual([
      1,
      1,
      "BANKS",
      "Federal Bank",
      "Main",
      "Chennai",
      "CHNT00969D",
    ]);
    expect(pool.query.mock.calls[0][0]).not.toMatch(/pincode/i);
    expect(res.json.mock.calls[0][0][0]).not.toHaveProperty("pincode");
  });

  it("creates new institutions with database-assigned ids and scopes conflict updates to the active company", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (String(sql).includes("INSERT INTO inv_institution")) {
          return { rowCount: 1, rows: [{ id: 42 }] };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = {
      query: vi.fn().mockResolvedValue({ rows: [] }),
      connect: vi.fn().mockResolvedValue(client),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/institutions" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack.at(-1).handle(
      {
        body: [
          {
            institutionType: "BANKS",
            institutionName: "State Bank of India",
            branchName: "Main",
            city: "Chennai",
          },
        ],
      },
      res,
    );

    const institutionUpsert = client.query.mock.calls.find((call) =>
      String(call[0]).includes("INSERT INTO inv_institution"),
    ) as any;
    expect(institutionUpsert[0]).toMatch(/COALESCE\(\$1,\s*nextval\(pg_get_serial_sequence\('inv_institution', 'id'\)\)\)/);
    expect(institutionUpsert[0]).toMatch(/WHERE inv_institution\.company_id = EXCLUDED\.company_id/);
    expect(institutionUpsert[1][0]).toBeNull();
    expect(institutionUpsert[1][1]).toBe(1);
  });

  it("treats stale positive institution ids outside the active company as new database rows", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (String(sql).includes("SELECT id FROM inv_institution WHERE company_id")) {
          return { rowCount: 0, rows: [] };
        }
        if (String(sql).includes("INSERT INTO inv_institution")) {
          return { rowCount: 1, rows: [{ id: 43 }] };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = {
      query: vi.fn().mockResolvedValue({ rows: [] }),
      connect: vi.fn().mockResolvedValue(client),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/institutions" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack.at(-1).handle(
      {
        body: [
          {
            id: 99,
            institutionType: "BANKS",
            institutionName: "HDFC Bank",
            branchName: "Indiranagar",
            city: "Bangalore",
            tanNumber: "CDEF12345G",
          },
        ],
      },
      res,
    );

    const institutionUpsert = client.query.mock.calls.find((call) =>
      String(call[0]).includes("INSERT INTO inv_institution"),
    ) as any;
    expect(institutionUpsert[1][0]).toBeNull();
    expect(institutionUpsert[1][1]).toBe(1);
    const deleteMissingRows = client.query.mock.calls.find((call) =>
      String(call[0]).includes("DELETE FROM inv_institution WHERE company_id"),
    ) as any;
    expect(deleteMissingRows[1]).toContain(43);
  });

  it("reuses the active company's existing institution when a stale id matches the natural key", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (String(sql).includes("SELECT id FROM inv_institution WHERE company_id = $1 AND id = $2")) {
          return { rowCount: 0, rows: [] };
        }
        if (String(sql).includes("institution_name = $2")) {
          return { rowCount: 1, rows: [{ id: 43 }] };
        }
        if (String(sql).includes("INSERT INTO inv_institution")) {
          return { rowCount: 1, rows: [{ id: 43 }] };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = {
      query: vi.fn().mockResolvedValue({ rows: [] }),
      connect: vi.fn().mockResolvedValue(client),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/institutions" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack.at(-1).handle(
      {
        body: [
          {
            id: 99,
            institutionType: "BANKS",
            institutionName: "HDFC Bank",
            branchName: "Indiranagar",
            city: "Bangalore",
            tanNumber: "CDEF12345G",
          },
        ],
      },
      res,
    );

    const institutionUpsert = client.query.mock.calls.find((call) =>
      String(call[0]).includes("INSERT INTO inv_institution"),
    ) as any;
    expect(institutionUpsert[1][0]).toBe(43);
    expect(institutionUpsert[1][1]).toBe(1);
  });

  it("rejects institutions with an invalid Indian TAN", async () => {
    const pool = {
      query: vi.fn(),
      connect: vi.fn(),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/institutions" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack.at(-1).handle(
      {
        body: [
          {
            id: 1,
            institutionType: "BANKS",
            institutionName: "Federal Bank",
            branchName: "Main",
            tanNumber: "1234567890",
          },
        ],
      },
      res,
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].error).toMatch(/TAN/i);
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it("rejects duplicate institution names within the same category", async () => {
    const pool = {
      query: vi.fn(),
      connect: vi.fn(),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/institutions" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack.at(-1).handle(
      {
        body: [
          {
            id: 1,
            institutionType: "BANKS",
            institutionName: "Federal Bank",
            branchName: "Main",
          },
          {
            id: 2,
            institutionType: "BANKS",
            institutionName: " federal bank ",
            branchName: "Secondary",
          },
        ],
      },
      res,
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].error).toMatch(/already exists/i);
    expect(pool.connect).not.toHaveBeenCalled();
  });
});

describe("investment fixed deposit route", () => {
  it("persists fixed deposits to inv_fixed_deposit using fund type codes from fund master names", async () => {
    const client = {
      query: vi.fn(async (sql: string, params?: unknown[]) => {
        if (String(sql).includes("FROM fund_type_master")) {
          expect(params).toEqual(["FCRA"]);
          return { rowCount: 1, rows: [{ code: "FC" }] };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = {
      query: vi.fn().mockResolvedValue({
        rows: [
          {
            id: 1,
            fd_number: "FD_HDFC",
            investment_type: "BANKS",
            fund_type: "FC",
            bank_name: "HDFC BANK",
            bank_branch: "NERUL",
            bank_tan: null,
            start_date: "2025-03-01",
            end_date: "2027-06-30",
            principal_amount: "500000",
            rate_of_interest: "5",
            maturity_value: "555000",
            interest_type: "SIMPLE",
            frequency: "QUARTERLY",
            status: "IN_PROGRESS",
            institution_id: null,
          },
        ],
      }),
      connect: vi.fn().mockResolvedValue(client),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/fixed-deposits" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: [
          {
            id: 1,
            fdNumber: "FD_HDFC",
            investmentType: "BANKS",
            fundType: "FCRA",
            bankName: "HDFC BANK",
            bankBranch: "NERUL",
            startDate: "2025-03-01",
            endDate: "2027-06-30",
            principalAmount: 500000,
            rateOfInterest: 5,
            maturityValue: 555000,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
            status: "IN_PROGRESS",
          },
        ],
      },
      res,
    );

    const fdUpsert = client.query.mock.calls.find((call) =>
      String(call[0]).includes("INSERT INTO inv_fixed_deposit"),
    );
    expect(fdUpsert[1][4]).toBe("FC");
    expect(fdUpsert[0]).toMatch(/maturity_value/i);
    expect(fdUpsert[1]).toContain(555000);
    expect(res.json.mock.calls[0][0][0]).toMatchObject({ fdNumber: "FD_HDFC", fundType: "FC", maturityValue: 555000 });
  });

  it("links uploaded attachment references to saved fixed deposits without storing file bytes in the database", async () => {
    const client = {
      query: vi.fn(async (sql: string, params?: unknown[]) => {
        const text = String(sql);
        if (text.includes("FROM fund_type_master")) return { rowCount: 1, rows: [{ code: "FC" }] };
        if (text.includes("INSERT INTO inv_fixed_deposit")) return { rows: [{ id: 7 }] };
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = {
      query: vi.fn().mockResolvedValue({
        rows: [
          {
            id: 7,
            fd_number: "FD-ATT-001",
            investment_type: "BANKS",
            fund_type: "FC",
            bank_name: "HDFC BANK",
            bank_branch: "NERUL",
            start_date: "2025-03-01",
            end_date: "2027-06-30",
            principal_amount: "500000",
            rate_of_interest: "5",
            maturity_value: "555000",
            interest_type: "SIMPLE",
            frequency: "QUARTERLY",
            status: "ACTIVE",
          },
        ],
      }),
      connect: vi.fn().mockResolvedValue(client),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/fixed-deposits" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: [
          {
            id: 7,
            fdNumber: "FD-ATT-001",
            investmentType: "BANKS",
            fundType: "FCRA",
            bankName: "HDFC BANK",
            startDate: "2025-03-01",
            endDate: "2027-06-30",
            principalAmount: 500000,
            rateOfInterest: 5,
            maturityValue: 555000,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
            status: "ACTIVE",
            attachmentIds: [11, 12],
          },
        ],
      },
      res,
    );

    const attachmentLink = client.query.mock.calls.find((call) => String(call[0]).includes("UPDATE inv_fd_attachment"));
    expect(String(attachmentLink[0])).toMatch(/UPDATE inv_fd_attachment/i);
    expect(attachmentLink[1]).toEqual(expect.arrayContaining([[11, 12], "FD_MASTER", 7]));
    expect(String(attachmentLink[0])).not.toMatch(/file_data|bytea/i);
  });

  it("forces fixed deposits without FD numbers to remain In Progress", async () => {
    const client = {
      query: vi.fn(async (sql: string, _params?: unknown[]) => {
        if (String(sql).includes("FROM fund_type_master")) {
          return { rowCount: 0, rows: [] };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = {
      query: vi.fn().mockResolvedValue({
        rows: [
          {
            id: 1,
            fd_number: null,
            investment_type: "BANKS",
            fund_type: "Corpus",
            bank_name: "Federal Bank",
            bank_branch: "Main",
            bank_tan: null,
            start_date: "2025-03-01",
            end_date: "2027-06-30",
            principal_amount: "500000",
            rate_of_interest: "5",
            interest_type: "SIMPLE",
            frequency: "QUARTERLY",
            status: "IN_PROGRESS",
            institution_id: null,
          },
        ],
      }),
      connect: vi.fn().mockResolvedValue(client),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/fixed-deposits" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: [
          {
            id: 1,
            fdNumber: "",
            investmentType: "BANKS",
            fundType: "Corpus",
            bankName: "Federal Bank",
            bankBranch: "Main",
            startDate: "2025-03-01",
            endDate: "2027-06-30",
            principalAmount: 500000,
            rateOfInterest: 5,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
            status: "ACTIVE",
          },
        ],
      },
      res,
    );

    const fdUpsert = client.query.mock.calls.find((call) =>
      String(call[0]).includes("INSERT INTO inv_fixed_deposit"),
    );
    expect(fdUpsert).toBeDefined();
    expect(fdUpsert?.[1]?.[15]).toBe("IN_PROGRESS");
    expect(res.json.mock.calls[0][0][0]).toMatchObject({
      fdNumber: "",
      status: "IN_PROGRESS",
    });
  });

  it("persists and returns fixed deposit approval metadata", async () => {
    const client = {
      query: vi.fn(async (sql: string, _params?: unknown[]) => {
        if (String(sql).includes("FROM fund_type_master")) {
          return { rowCount: 0, rows: [] };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = {
      query: vi.fn().mockResolvedValue({
        rows: [
          {
            id: 1,
            fd_number: "FD-001",
            investment_type: "BANKS",
            fund_type: "LC",
            bank_name: "Federal Bank",
            bank_branch: "Main",
            bank_tan: null,
            start_date: "2026-04-01",
            end_date: "2027-03-31",
            principal_amount: "100000",
            rate_of_interest: "7",
            interest_type: "SIMPLE",
            frequency: "QUARTERLY",
            status: "ACTIVE",
            institution_id: null,
            approval_status: "PENDING_APPROVAL",
            maker_by: "Maker One",
            maker_at: "2026-04-27T10:00:00.000Z",
            checker_by: null,
            checker_at: null,
            checker_remarks: null,
          },
        ],
      }),
      connect: vi.fn().mockResolvedValue(client),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/fixed-deposits" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: [
          {
            id: 1,
            fdNumber: "FD-001",
            investmentType: "BANKS",
            fundType: "LC",
            bankName: "Federal Bank",
            bankBranch: "Main",
            startDate: "2026-04-01",
            endDate: "2027-03-31",
            principalAmount: 100000,
            rateOfInterest: 7,
            interestType: "SIMPLE",
            frequency: "QUARTERLY",
            status: "ACTIVE",
            approvalStatus: "PENDING_APPROVAL",
            makerBy: "Maker One",
            makerAt: "2026-04-27T10:00:00.000Z",
          },
        ],
      },
      res,
    );

    const fdUpsert = client.query.mock.calls.find((call) =>
      String(call[0]).includes("INSERT INTO inv_fixed_deposit"),
    );
    expect(fdUpsert[0]).toMatch(/approval_status/i);
    expect(fdUpsert[1]).toContain("PENDING_APPROVAL");
    expect(fdUpsert[1]).toContain("Maker One");
    expect(res.json.mock.calls[0][0][0]).toMatchObject({
      approvalStatus: "PENDING_APPROVAL",
      makerBy: "Maker One",
    });
  });

  it("rejects same start and end dates in opening balance uploads", async () => {
    const pool = {
      query: vi.fn(async (sql: string) => {
        if (String(sql).includes("FROM financial_year")) {
          return {
            rows: [
              { id: 1, fy_label: "2025-2026", start_date: "2025-04-01", end_date: "2026-03-31", status: "Close" },
              { id: 2, fy_label: "2026-2027", start_date: "2026-04-01", end_date: "2027-03-31", status: "Open" },
            ],
          };
        }
        return { rows: [] };
      }),
      connect: vi.fn(),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/opening-balance/upload" && item.route?.methods?.post);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: {
          rows: [
            {
              rowNumber: 2,
              investmentType: "BANKS",
              fundType: "LC",
              bankName: "Federal Bank",
              startDate: "2025-04-01",
              endDate: "2025-04-01",
              openingBalanceDate: "2026-04-01",
              openingPrincipal: 100000,
              rateOfInterest: 7,
              interestType: "SIMPLE",
              frequency: "QUARTERLY",
            },
          ],
        },
      },
      res,
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0]).toMatchObject({
      error: "No valid rows to import.",
      validationErrors: [
        {
          rowNumber: 2,
          errors: expect.arrayContaining(["startDate and endDate cannot be the same for Excel upload"]),
        },
      ],
    });
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it("rejects opening balance uploads without an FD number", async () => {
    const pool = {
      query: vi.fn(async (sql: string) => {
        if (String(sql).includes("FROM financial_year")) {
          return {
            rows: [
              { id: 1, fy_label: "2025-2026", start_date: "2025-04-01", end_date: "2026-03-31", status: "Close" },
              { id: 2, fy_label: "2026-2027", start_date: "2026-04-01", end_date: "2027-03-31", status: "Open" },
            ],
          };
        }
        return { rows: [] };
      }),
      connect: vi.fn(),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/opening-balance/upload" && item.route?.methods?.post);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: {
          rows: [
            {
              rowNumber: 2,
              investmentType: "BANKS",
              fundType: "LC",
              bankName: "Federal Bank",
              startDate: "2025-04-01",
              endDate: "2027-03-31",
              openingBalanceDate: "2026-04-01",
              openingPrincipal: 100000,
              rateOfInterest: 7,
              interestType: "SIMPLE",
              frequency: "QUARTERLY",
            },
          ],
        },
      },
      res,
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0]).toMatchObject({
      error: "No valid rows to import.",
      validationErrors: [
        {
          rowNumber: 2,
          errors: expect.arrayContaining(["fdNumber is required"]),
        },
      ],
    });
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it("rejects opening balance uploads that use an FY closing date", async () => {
    const pool = {
      query: vi.fn(async (sql: string) => {
        if (String(sql).includes("FROM financial_year")) {
          return {
            rows: [
              { id: 1, fy_label: "2025-2026", start_date: "2025-04-01", end_date: "2026-03-31", status: "Close" },
              { id: 2, fy_label: "2026-2027", start_date: "2026-04-01", end_date: "2027-03-31", status: "Open" },
            ],
          };
        }
        return { rows: [] };
      }),
      connect: vi.fn(),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/opening-balance/upload" && item.route?.methods?.post);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: {
          rows: [
            {
              rowNumber: 2,
              fdNumber: "FD-099",
              investmentType: "BANKS",
              fundType: "LC",
              bankName: "Federal Bank",
              startDate: "2025-04-01",
              endDate: "2027-03-31",
              openingBalanceDate: "2026-03-31",
              openingPrincipal: 100000,
              rateOfInterest: 7,
              interestType: "SIMPLE",
              frequency: "QUARTERLY",
            },
          ],
        },
      },
      res,
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0]).toMatchObject({
      error: "No valid rows to import.",
      validationErrors: [
        {
          rowNumber: 2,
          errors: expect.arrayContaining(["openingBalanceDate must match a financial year start date"]),
        },
      ],
    });
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it("auto-calculates blank opening balance maturity amount before persisting", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        const text = String(sql);
        if (text.includes("FROM fund_type_master")) return { rows: [{ code: "LC" }] };
        if (text.includes("SELECT id FROM inv_fixed_deposit")) return { rowCount: 0, rows: [] };
        if (text.includes("INSERT INTO inv_fixed_deposit")) return { rows: [{ id: 44 }] };
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = {
      query: vi.fn(async (sql: string) => {
        if (String(sql).includes("FROM financial_year")) {
          return {
            rows: [
              { id: 1, fy_label: "2025-2026", start_date: "2025-04-01", end_date: "2026-03-31", status: "Close" },
              { id: 2, fy_label: "2026-2027", start_date: "2026-04-01", end_date: "2027-03-31", status: "Open" },
            ],
          };
        }
        return { rows: [] };
      }),
      connect: vi.fn().mockResolvedValue(client),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/opening-balance/upload" && item.route?.methods?.post);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: {
          rows: [
            {
              rowNumber: 2,
              fdNumber: "FD-100",
              investmentType: "BANKS",
              fundType: "LC",
              bankName: "Federal Bank",
              startDate: "2025-04-01",
              endDate: "2027-03-31",
              openingBalanceDate: "2026-04-01",
              openingPrincipal: 100000,
              rateOfInterest: 7,
              maturityAmount: "",
              interestType: "SIMPLE",
              frequency: "QUARTERLY",
            },
          ],
        },
      },
      res,
    );

    const fdInsert = client.query.mock.calls.find((call) => String(call[0]).includes("INSERT INTO inv_fixed_deposit"));
    expect(fdInsert[1][11]).toBe(114000);
    const scheduleDelete = client.query.mock.calls.find((call) => String(call[0]).includes("DELETE FROM inv_interest_schedule"));
    expect(scheduleDelete[1]).toEqual([44, "2026-04-01", 1]);
    expect(res.json.mock.calls[0][0]).toMatchObject({ importedRows: 1, createdFds: 1 });
  });

  it("persists explicit opening balance maturity amount", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        const text = String(sql);
        if (text.includes("FROM fund_type_master")) return { rows: [{ code: "LC" }] };
        if (text.includes("SELECT id FROM inv_fixed_deposit")) return { rowCount: 0, rows: [] };
        if (text.includes("INSERT INTO inv_fixed_deposit")) return { rows: [{ id: 45 }] };
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = {
      query: vi.fn(async (sql: string) => {
        if (String(sql).includes("FROM financial_year")) {
          return {
            rows: [
              { id: 1, fy_label: "2025-2026", start_date: "2025-04-01", end_date: "2026-03-31", status: "Close" },
              { id: 2, fy_label: "2026-2027", start_date: "2026-04-01", end_date: "2027-03-31", status: "Open" },
            ],
          };
        }
        return { rows: [] };
      }),
      connect: vi.fn().mockResolvedValue(client),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/opening-balance/upload" && item.route?.methods?.post);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: {
          rows: [
            {
              rowNumber: 2,
              fdNumber: "FD-101",
              investmentType: "BANKS",
              fundType: "LC",
              bankName: "Federal Bank",
              startDate: "2025-04-01",
              endDate: "2027-03-31",
              openingBalanceDate: "2026-04-01",
              openingPrincipal: 100000,
              rateOfInterest: 7,
              maturityAmount: 108500,
              interestType: "SIMPLE",
              frequency: "QUARTERLY",
            },
          ],
        },
      },
      res,
    );

    const fdInsert = client.query.mock.calls.find((call) => String(call[0]).includes("INSERT INTO inv_fixed_deposit"));
    expect(fdInsert[1][11]).toBe(108500);
    expect(res.json.mock.calls[0][0]).toMatchObject({ importedRows: 1, createdFds: 1 });
  });

  it("links opening balance attachment references to the persisted FD and resolved opening year", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        const text = String(sql);
        if (text.includes("FROM fund_type_master")) return { rows: [{ code: "LC" }] };
        if (text.includes("SELECT id FROM inv_fixed_deposit")) return { rowCount: 0, rows: [] };
        if (text.includes("INSERT INTO inv_fixed_deposit")) return { rows: [{ id: 46 }] };
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = {
      query: vi.fn(async (sql: string) => {
        if (String(sql).includes("FROM financial_year")) {
          return {
            rows: [
              { id: 1, fy_label: "2025-2026", start_date: "2025-04-01", end_date: "2026-03-31", status: "Close" },
              { id: 2, fy_label: "2026-2027", start_date: "2026-04-01", end_date: "2027-03-31", status: "Open" },
            ],
          };
        }
        return { rows: [] };
      }),
      connect: vi.fn().mockResolvedValue(client),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/opening-balance/upload" && item.route?.methods?.post);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: {
          rows: [
            {
              rowNumber: 2,
              fdNumber: "FD-102",
              investmentType: "BANKS",
              fundType: "LC",
              bankName: "Federal Bank",
              startDate: "2025-04-01",
              endDate: "2027-03-31",
              openingBalanceDate: "2026-04-01",
              openingPrincipal: 100000,
              rateOfInterest: 7,
              maturityAmount: 108500,
              interestType: "SIMPLE",
              frequency: "QUARTERLY",
              attachmentIds: [21],
            },
          ],
        },
      },
      res,
    );

    const attachmentLink = client.query.mock.calls.find((call) => String(call[0]).includes("UPDATE inv_fd_attachment"));
    expect(attachmentLink[1]).toEqual(expect.arrayContaining([[21], "OPENING_BALANCE", 46, 2, "2026-04-01", 1]));
  });
});

describe("investment attachment routes", () => {
  it("stores uploaded attachment files on disk and saves only database references", async () => {
    vi.stubEnv("FD_ATTACHMENT_DIR", "D:\\FD\\FD attachments\\test");
    const pool = {
      query: vi.fn(async (sql: string, params?: unknown[]) => {
        if (String(sql).includes("INSERT INTO inv_fd_attachment")) {
          expect(String(sql)).not.toMatch(/file_data|bytea/i);
          expect(params?.[0]).toBe(1);
          expect(params?.[2]).toBe("fd-copy.pdf");
          expect(String(params?.[4])).toContain("FD attachments\\test");
          return {
            rows: [
              {
                id: 31,
                company_id: 1,
                context: "FD_MASTER",
                original_file_name: "fd-copy.pdf",
                stored_file_name: "stored-fd-copy.pdf",
                file_path: "D:\\FD\\FD attachments\\test\\stored-fd-copy.pdf",
                mime_type: "application/pdf",
                file_size: 7,
                uploaded_at: "2026-06-05T10:00:00.000Z",
              },
            ],
          };
        }
        return { rows: [] };
      }),
      connect: vi.fn(),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/attachments" && item.route?.methods?.post);
    const res = createResponse();

    await layer.route.stack[1].handle(
      {
        body: { context: "FD_MASTER" },
        files: [{ originalname: "fd-copy.pdf", mimetype: "application/pdf", size: 7, buffer: Buffer.from("content") }],
      },
      res,
    );

    expect(res.json.mock.calls[0][0][0]).toMatchObject({
      id: 31,
      fileName: "fd-copy.pdf",
      downloadUrl: "/api/investments/attachments/31/download?companyId=1",
    });
  });

  it("downloads and deletes attachment references while cleaning up the stored file path", async () => {
    const pool = {
      query: vi.fn(async (sql: string) => {
        if (String(sql).includes("SELECT * FROM inv_fd_attachment")) {
          return {
            rows: [
              {
                id: 31,
                original_file_name: "fd-copy.pdf",
                file_path: "D:\\FD\\FD attachments\\stored-fd-copy.pdf",
                stored_file_name: "stored-fd-copy.pdf",
              },
            ],
          };
        }
        if (String(sql).includes("DELETE FROM inv_fd_attachment")) return { rows: [] };
        if (String(sql).includes("COUNT(*)")) return { rows: [{ ref_count: "0" }] };
        return { rows: [] };
      }),
      connect: vi.fn(),
    };
    const router = createInvestmentsRouter(pool);
    const downloadLayer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/attachments/:id/download" && item.route?.methods?.get);
    const deleteLayer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/attachments/:id" && item.route?.methods?.delete);
    const downloadRes = createResponse();
    const deleteRes = createResponse();

    await downloadLayer.route.stack[0].handle({ params: { id: "31" } }, downloadRes);
    await deleteLayer.route.stack[0].handle({ params: { id: "31" } }, deleteRes);

    expect(downloadRes.download).toHaveBeenCalledWith("D:\\FD\\FD attachments\\stored-fd-copy.pdf", "fd-copy.pdf");
    expect(deleteRes.json.mock.calls[0][0]).toMatchObject({ deleted: true });
  });
});

describe("investment financial reports routes", () => {
  it("removes the legacy FY analysis route", () => {
    const pool = {
      query: vi.fn().mockResolvedValue({ rows: [] }),
      connect: vi.fn(),
    };
    const router = createInvestmentsRouter(pool);

    expect(
      router.stack.find((item: any) => item.route?.path === "/fy-analysis"),
    ).toBeUndefined();
  });

  it("returns report rows and normalizes opening accrued from immediate previous FY accrued only", async () => {
    const pool = {
      query: vi.fn(async (sql: string) => {
        const text = String(sql);
        if (text.includes("FROM financial_year") && text.includes("ORDER BY start_date ASC")) {
          return {
            rows: [
              { id: 1, fy_label: "2024-2025", start_date: "2024-04-01", end_date: "2025-03-31", status: "Open" },
              { id: 2, fy_label: "2025-2026", start_date: "2025-04-01", end_date: "2026-03-31", status: "Open" },
              { id: 3, fy_label: "2026-2027", start_date: "2026-04-01", end_date: "2027-03-31", status: "Open" },
            ],
          };
        }
        if (text.includes("FROM vw_inv_fd_summary")) {
          return {
            rows: [
              {
                financial_year_id: 2,
                year_label: "2025-2026",
                fd_id: 10,
                fd_number: "FD-001",
                bank_name: "ABC Bank",
                institution_id: 20,
                fund_type: "LC",
                principal_amount: "500000",
                rate_of_interest: "7.5",
                start_date: "2025-04-01",
                end_date: "2027-03-31",
                status: "ACTIVE",
                opening_principal: "500000",
                opening_accrued_interest: "0",
                opening_tds: "0",
                opening_net_interest: "0",
                gross: "1000",
                paid: "1000",
                tds: "100",
                net: "900",
                accrued_interest: "4500",
                tds_on_accrued_interest: "450",
                net_accrued_interest: "4050",
                locked: false,
              },
              {
                financial_year_id: 3,
                year_label: "2026-2027",
                fd_id: 10,
                fd_number: "FD-001",
                bank_name: "ABC Bank",
                institution_id: 20,
                fund_type: "LC",
                principal_amount: "500000",
                rate_of_interest: "7.5",
                start_date: "2025-04-01",
                end_date: "2027-03-31",
                status: "ACTIVE",
                opening_principal: "500000",
                opening_accrued_interest: "9999",
                opening_tds: "999",
                opening_net_interest: "9000",
                gross: "0",
                paid: "0",
                tds: "0",
                net: "0",
                accrued_interest: "0",
                tds_on_accrued_interest: "0",
                net_accrued_interest: "0",
                locked: false,
              },
            ],
          };
        }
        if (text.includes("FROM vw_inv_fd_interest_ledger")) {
          return {
            rows: [
              {
                schedule_id: 501,
                financial_year_id: 3,
                year_label: "2026-2027",
                fd_id: 10,
                fd_number: "FD-001",
                bank_name: "ABC Bank",
                fund_type: "LC",
                calculation_date: "2026-04-30",
                gross: "100",
                paid: "100",
                tds: "10",
                net: "90",
                received: true,
              },
            ],
          };
        }
        if (text.includes("FROM vw_inv_fy_summary")) {
          return {
            rows: [
              {
                financial_year_id: 3,
                year_label: "2026-2027",
                start_date: "2026-04-01",
                end_date: "2027-03-31",
                status: "Open",
                gross: "100",
                paid: "100",
                tds: "10",
                net: "90",
              },
            ],
          };
        }
        return { rows: [] };
      }),
      connect: vi.fn(),
    };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/financial-reports" && item.route?.methods?.get);
    const res = createResponse();

    await layer.route.stack[0].handle({}, res);

    const response = res.json.mock.calls[0][0];
    const fy202627 = response.fdSummaryRows.find((row: any) => row.financialYearId === "3");
    expect(fy202627.openingAccruedInterest).toBe(4500);
    expect(fy202627.openingTds).toBe(450);
    expect(fy202627.openingNetInterest).toBe(4050);
    expect(response.fdInterestRows[0]).toMatchObject({
      id: 501,
      financialYearId: "3",
      fdNumber: "FD-001",
      gross: 100,
      received: true,
    });
    expect(response.fySummaryRows[0]).toMatchObject({
      id: "3",
      label: "2026-2027",
      period: "2026-04-01 -> 2027-03-31",
      net: 90,
    });
  });

  it("upserts current FY accrual and carries only current-year accrual into next FY opening", async () => {
    const client = {
      query: vi.fn(async (sql: string, params?: unknown[]) => {
        const text = String(sql);
        if (text.includes("FROM financial_year") && text.includes("ORDER BY start_date ASC")) {
          return {
            rows: [
              { id: 1, fy_label: "2024-2025", start_date: "2024-04-01", end_date: "2025-03-31", status: "Open" },
              { id: 2, fy_label: "2025-2026", start_date: "2025-04-01", end_date: "2026-03-31", status: "Open" },
            ],
          };
        }
        if (text.includes("FROM inv_fixed_deposit")) {
          expect(params).toEqual([10, 1]);
          return { rowCount: 1, rows: [{ id: 10, principal_amount: "100000" }] };
        }
        if (text.includes("FROM inv_fy_opening_snapshot")) {
          return {
            rowCount: 1,
            rows: [
              {
                opening_principal: "100000",
                opening_accrued_interest: "1000",
                opening_tds: "100",
                opening_net_accrued: "900",
              },
            ],
          };
        }
        return { rowCount: 1, rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = { query: vi.fn(), connect: vi.fn().mockResolvedValue(client) };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/financial-reports/accruals" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: {
          fdId: 10,
          financialYearId: 1,
          accruedInterest: 5000,
          tdsOnAccruedInterest: 500,
          netAccruedInterest: 4500,
        },
      },
      res,
    );

    const snapshotUpserts = client.query.mock.calls.filter((call) =>
      String(call[0]).includes("INSERT INTO inv_fy_opening_snapshot"),
    );
    expect(snapshotUpserts).toHaveLength(2);
    expect(snapshotUpserts[0][1]).toEqual([1, 10, 1, "2024-04-01", 100000, 1000, 100, 900, 5000, 500, 4500]);
    expect(snapshotUpserts[1][1]).toEqual([1, 10, 2, "2025-04-01", 100000, 5000, 500, 4500, null, null, null]);
    expect(res.json.mock.calls[0][0]).toMatchObject({
      fdId: 10,
      financialYearId: "1",
      nextFinancialYearId: "2",
      netAccruedInterest: 4500,
    });
  });

  it("rejects TDS greater than accrued interest", async () => {
    const pool = { query: vi.fn(), connect: vi.fn() };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/financial-reports/accruals" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: {
          fdId: 10,
          financialYearId: 1,
          accruedInterest: 100,
          tdsOnAccruedInterest: 200,
        },
      },
      res,
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].error).toMatch(/TDS/i);
  });

  it("rejects negative accrued values", async () => {
    const pool = { query: vi.fn(), connect: vi.fn() };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/financial-reports/accruals" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: {
          fdId: 10,
          financialYearId: 1,
          accruedInterest: -1,
          tdsOnAccruedInterest: 0,
        },
      },
      res,
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].error).toMatch(/negative/i);
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it("blocks Add Accrual when the selected FY is closed", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (String(sql).includes("FROM financial_year")) {
          return {
            rows: [
              { id: 1, fy_label: "2024-2025", start_date: "2024-04-01", end_date: "2025-03-31", status: "Close" },
              { id: 2, fy_label: "2025-2026", start_date: "2025-04-01", end_date: "2026-03-31", status: "Open" },
            ],
          };
        }
        return { rowCount: 1, rows: [] };
      }),
      release: vi.fn(),
    };
    const pool = { query: vi.fn(), connect: vi.fn().mockResolvedValue(client) };
    const router = createInvestmentsRouter(pool);
    const layer = router.stack
      .toReversed()
      .find((item: any) => item.route?.path === "/financial-reports/accruals" && item.route?.methods?.put);
    const res = createResponse();

    await layer.route.stack[0].handle(
      {
        body: {
          fdId: 10,
          financialYearId: 1,
          accruedInterest: 5000,
          tdsOnAccruedInterest: 500,
        },
      },
      res,
    );

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json.mock.calls[0][0].error).toMatch(/closed/i);
  });
});
