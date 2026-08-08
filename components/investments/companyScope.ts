export type CompanyPermission = "VIEW" | "EDIT" | "APPROVE" | "ADMIN";

export interface CompanyProfile {
  companyId: number;
  companyName: string;
  displayName?: string;
  role: string;
  userType?: string;
  permission: CompanyPermission;
  status: "Active" | "Inactive" | "Locked" | string;
}

export interface InvestmentSessionContext {
  userId?: number | null;
  activeCompanyId?: number | null;
  activeProfile?: CompanyProfile | null;
}

const normalizePermission = (value: string | undefined): CompanyPermission => {
  const normalized = String(value || "").trim().toUpperCase();
  if (normalized === "ADMIN") return "ADMIN";
  if (normalized === "APPROVE") return "APPROVE";
  if (normalized === "EDIT") return "EDIT";
  return "VIEW";
};

const isActiveProfile = (profile: CompanyProfile | null | undefined): profile is CompanyProfile =>
  Boolean(profile && String(profile.status || "").trim().toLowerCase() === "active");

const permissionRank = (permission: CompanyPermission): number =>
  ["VIEW", "EDIT", "APPROVE", "ADMIN"].indexOf(normalizePermission(permission));

const hasPermissionAtLeast = (
  profile: CompanyProfile | null | undefined,
  requiredPermission: CompanyPermission,
): boolean => {
  if (!isActiveProfile(profile)) return false;
  return permissionRank(profile.permission) >= permissionRank(requiredPermission);
};

export const resolveActiveCompanyProfile = (
  profiles: CompanyProfile[] | undefined,
  activeCompanyId: number | string | null | undefined,
): CompanyProfile | null => {
  const companyId = Number(activeCompanyId);
  if (!Number.isFinite(companyId) || companyId <= 0) return null;
  const match = (profiles || []).find((profile) => Number(profile.companyId) === companyId);
  return match || null;
};

export const hasFdApprovalAccess = (profile: CompanyProfile | null | undefined): boolean => {
  return hasPermissionAtLeast(profile, "APPROVE");
};

export const hasApprovalAccess = hasFdApprovalAccess;

export const hasFdEditAccess = (profile: CompanyProfile | null | undefined): boolean =>
  hasPermissionAtLeast(profile, "EDIT");

export const buildCompanyScopedHeaders = (context: InvestmentSessionContext): Record<string, string> => {
  const headers: Record<string, string> = {};
  const companyId = Number(context.activeCompanyId || context.activeProfile?.companyId);
  const userId = Number(context.userId);
  const profileMatchesCompany =
    context.activeProfile &&
    Number.isFinite(companyId) &&
    Number(context.activeProfile.companyId) === companyId;
  if (Number.isFinite(companyId) && companyId > 0) headers["x-company-id"] = String(companyId);
  if (Number.isFinite(userId) && userId > 0) headers["x-user-id"] = String(userId);
  if (profileMatchesCompany && context.activeProfile?.role) headers["x-user-role"] = String(context.activeProfile.role).trim().toLowerCase();
  if (profileMatchesCompany && context.activeProfile?.permission) headers["x-module-permission"] = normalizePermission(context.activeProfile.permission);
  if (profileMatchesCompany && context.activeProfile?.displayName) headers["x-actor"] = String(context.activeProfile.displayName).trim();
  return headers;
};
