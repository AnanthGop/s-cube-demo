import { describe, expect, it } from "vitest";
import {
  buildCompanyScopedHeaders,
  hasApprovalAccess,
  hasFdEditAccess,
  hasFdApprovalAccess,
  resolveActiveCompanyProfile,
} from "./companyScope";

describe("company-scoped investment session helpers", () => {
  it("builds investment headers from the active company profile", () => {
    const headers = buildCompanyScopedHeaders({
      userId: 9,
      activeCompanyId: 2,
      activeProfile: {
        companyId: 2,
        companyName: "Company Two",
        displayName: "Asha Rao",
        role: "Approver",
        permission: "APPROVE",
        status: "Active",
      },
    });

    expect(headers).toMatchObject({
      "x-user-id": "9",
      "x-company-id": "2",
      "x-user-role": "approver",
      "x-module-permission": "APPROVE",
      "x-actor": "Asha Rao",
    });
  });

  it("does not send stale permissions when the active profile belongs to another company", () => {
    const headers = buildCompanyScopedHeaders({
      userId: 9,
      activeCompanyId: 2,
      activeProfile: {
        companyId: 1,
        companyName: "Company One",
        displayName: "Asha Rao",
        role: "Admin",
        permission: "ADMIN",
        status: "Active",
      },
    });

    expect(headers).toMatchObject({
      "x-user-id": "9",
      "x-company-id": "2",
    });
    expect(headers).not.toHaveProperty("x-user-role");
    expect(headers).not.toHaveProperty("x-module-permission");
  });

  it("resolves different roles for the same user across companies", () => {
    const profile = resolveActiveCompanyProfile(
      [
        { companyId: 1, companyName: "Company One", role: "User", permission: "EDIT", status: "Active" },
        { companyId: 2, companyName: "Company Two", role: "Approver", permission: "APPROVE", status: "Active" },
      ],
      2,
    );

    expect(profile?.role).toBe("Approver");
    expect(hasFdApprovalAccess(profile)).toBe(true);
    expect(hasFdApprovalAccess(resolveActiveCompanyProfile([profile!], 1))).toBe(false);
  });

  it("allows edits only for active EDIT, APPROVE, and ADMIN company permissions", () => {
    const base = { companyId: 1, companyName: "Company One", role: "User", status: "Active" };

    expect(hasFdEditAccess({ ...base, permission: "VIEW" })).toBe(false);
    expect(hasFdEditAccess({ ...base, permission: "EDIT" })).toBe(true);
    expect(hasFdEditAccess({ ...base, permission: "APPROVE" })).toBe(true);
    expect(hasFdEditAccess({ ...base, permission: "ADMIN" })).toBe(true);
    expect(hasFdEditAccess({ ...base, permission: "ADMIN", status: "Inactive" })).toBe(false);
  });

  it("allows approval tabs only for active APPROVE and ADMIN company permissions", () => {
    const base = { companyId: 1, companyName: "Company One", role: "Approver", status: "Active" };

    expect(hasApprovalAccess({ ...base, permission: "VIEW" })).toBe(false);
    expect(hasApprovalAccess({ ...base, permission: "EDIT" })).toBe(false);
    expect(hasApprovalAccess({ ...base, permission: "APPROVE" })).toBe(true);
    expect(hasApprovalAccess({ ...base, permission: "ADMIN" })).toBe(true);
    expect(hasApprovalAccess({ ...base, permission: "APPROVE", status: "Inactive" })).toBe(false);
  });
});
