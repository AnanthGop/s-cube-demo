import { FixedDeposit } from "../types";
import { toIsoDate } from "./fdCalculations";

export type FDAgeingBucket = "CASH_EQUIVALENT" | "SHORT_TERM" | "LONG_TERM";

const parseDateAtUtc = (isoDate: string): Date | null => {
  const raw = toIsoDate(String(isoDate || "").trim());
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const [, y, mm, dd] = m;
  return new Date(Date.UTC(Number(y), Number(mm) - 1, Number(dd)));
};

const addMonthsUtc = (base: Date, months: number): Date => {
  const next = new Date(base.getTime());
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
};

export const classifyFdAgeingBucket = (fd: FixedDeposit, asOfIsoDate: string): FDAgeingBucket | null => {
  const asOfDate = parseDateAtUtc(asOfIsoDate);
  const maturityDate = parseDateAtUtc(fd.endDate);
  if (!asOfDate || !maturityDate) return null;
  if (maturityDate.getTime() < asOfDate.getTime()) return null;

  const threeMonthCutoff = addMonthsUtc(asOfDate, 3);
  const oneYearCutoff = addMonthsUtc(asOfDate, 12);

  if (maturityDate.getTime() <= threeMonthCutoff.getTime()) return "CASH_EQUIVALENT";
  if (maturityDate.getTime() <= oneYearCutoff.getTime()) return "SHORT_TERM";
  return "LONG_TERM";
};

export const groupFdsByAgeing = (fds: FixedDeposit[], asOfIsoDate: string) => {
  const grouped: Record<FDAgeingBucket, FixedDeposit[]> = {
    CASH_EQUIVALENT: [],
    SHORT_TERM: [],
    LONG_TERM: [],
  };
  fds.forEach((fd) => {
    const bucket = classifyFdAgeingBucket(fd, asOfIsoDate);
    if (bucket) grouped[bucket].push(fd);
  });
  return grouped;
};
