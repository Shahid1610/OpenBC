import type { WorkingDaysSchedule } from "./types";

/**
 * Calculates calendar days for a given month.
 */
export function getCalendarDaysForMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/**
 * Calculates configured working days in a specific month according to a weekly schedule.
 * Correctly includes Sundays when schedule.sun === true, and excludes Sundays when schedule.sun === false.
 */
export function calculateWorkingDaysForMonth(
  year: number,
  month: number, // 1-12
  schedule: WorkingDaysSchedule
): number {
  const totalDays = getCalendarDaysForMonth(year, month);
  let workingDays = 0;

  for (let day = 1; day <= totalDays; day++) {
    const d = new Date(year, month - 1, day);
    const dayOfWeek = d.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
    let isWorkDay = false;
    switch (dayOfWeek) {
      case 0:
        isWorkDay = schedule.sun;
        break;
      case 1:
        isWorkDay = schedule.mon;
        break;
      case 2:
        isWorkDay = schedule.tue;
        break;
      case 3:
        isWorkDay = schedule.wed;
        break;
      case 4:
        isWorkDay = schedule.thu;
        break;
      case 5:
        isWorkDay = schedule.fri;
        break;
      case 6:
        isWorkDay = schedule.sat;
        break;
    }
    if (isWorkDay) workingDays++;
  }

  return workingDays;
}

/**
 * Formats a YYYY-MM string to a human-readable title (e.g. "2026-10" -> "October 2026").
 */
export function formatPayrollMonthTitle(monthStr: string): string {
  try {
    const [yearStr, monthStrPart] = monthStr.split("-");
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStrPart, 10);
    const d = new Date(year, month - 1, 1);
    return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  } catch {
    return monthStr;
  }
}
