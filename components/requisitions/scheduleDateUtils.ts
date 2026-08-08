/**
 * Robust date parsing shared by the rent and consultant voucher-schedule
 * generators. Accepts the formats that actually show up in seed data, the date
 * picker (ISO), and hand-edited / imported records, so a single non-canonical
 * date can no longer silently drop an entry from the whole schedule.
 *
 * Supported:
 *   - ISO           YYYY-MM-DD  and unpadded YYYY-M-D
 *   - ISO w/ slash  YYYY/MM/DD
 *   - Numeric DMY   DD/MM/YYYY  or DD-MM-YYYY
 *   - Month name    DD-MMM-YYYY / DD MMM YYYY / DD/MMM/YYYY (case-insensitive)
 * Returns null only when genuinely unparseable.
 */

const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

const buildDate = (year: number, monthIndex: number, day: number): Date | null => {
  const d = new Date(year, monthIndex, day);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const parseScheduleDate = (
  raw: string | number | undefined | null,
): Date | null => {
  const value = String(raw ?? "").trim();
  if (!value) return null;

  // ISO: YYYY-MM-DD or YYYY/MM/DD (padded or unpadded month/day)
  let m = value.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) return buildDate(Number(m[1]), Number(m[2]) - 1, Number(m[3]));

  // Numeric day-first: DD/MM/YYYY or DD-MM-YYYY
  m = value.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) return buildDate(Number(m[3]), Number(m[2]) - 1, Number(m[1]));

  // Month-name: DD-MMM-YYYY / DD MMM YYYY / DD/MMM/YYYY
  m = value.match(/^(\d{1,2})[-/ ]([A-Za-z]{3,})[-/ ](\d{4})$/);
  if (m) {
    const monthIndex = MONTHS[m[2].slice(0, 3).toLowerCase()];
    if (monthIndex === undefined) return null;
    return buildDate(Number(m[3]), monthIndex, Number(m[1]));
  }

  return null;
};
