import type { FDStatus } from "../types";

export const normalizeFdNumberValue = (value: string | null | undefined): string =>
  String(value || "").trim();

export const resolveFdStatusForNumber = (
  fdNumber: string | null | undefined,
  status: FDStatus | string | null | undefined,
): FDStatus => {
  if (!normalizeFdNumberValue(fdNumber)) return "IN_PROGRESS";

  const normalizedStatus = String(status || "").trim().toUpperCase();

  if (normalizedStatus === "IN_PROGRESS" || !normalizedStatus) {
    return "ACTIVE";
  }

  if (
    normalizedStatus === "ACTIVE" ||
    normalizedStatus === "MATURED" ||
    normalizedStatus === "CLOSED"
  ) {
    return normalizedStatus as FDStatus;
  }

  return "ACTIVE";
};
