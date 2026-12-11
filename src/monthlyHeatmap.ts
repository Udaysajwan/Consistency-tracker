import { formatLocalDate } from "./streaks";

export type MonthlyHeatmapCell = {
  date: string;
  day: number;
};

export function buildMonthlyCalendar(
  monthKey: string,
  startDate: string,
  today: string,
): Array<Array<MonthlyHeatmapCell | null>> {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) throw new RangeError(`Invalid month: ${monthKey}`);

  const year = Number(match[1]);
  const month = Number(match[2]);
  const firstDay = new Date(year, month - 1, 1);
  if (firstDay.getFullYear() !== year || firstDay.getMonth() !== month - 1) {
    throw new RangeError(`Invalid month: ${monthKey}`);
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const leadingBlanks = firstDay.getDay();
  const rowCount = Math.ceil((leadingBlanks + daysInMonth) / 7);
  const cells: Array<Array<MonthlyHeatmapCell | null>> = [];

  for (let row = 0; row < rowCount; row += 1) {
    const week: Array<MonthlyHeatmapCell | null> = [];
    for (let column = 0; column < 7; column += 1) {
      const day = row * 7 + column - leadingBlanks + 1;
      if (day < 1 || day > daysInMonth) {
        week.push(null);
        continue;
      }

      const date = formatLocalDate(new Date(year, month - 1, day));
      week.push(date >= startDate && date <= today ? { date, day } : null);
    }
    cells.push(week);
  }

  return cells;
}

export function entriesInMonth<T extends { date: string }>(entries: T[], monthKey: string): T[] {
  return entries.filter((entry) => entry.date.startsWith(`${monthKey}-`));
}

export function shiftMonth(monthKey: string, offset: -1 | 1): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) throw new RangeError(`Invalid month: ${monthKey}`);

  const year = Number(match[1]);
  const month = Number(match[2]);
  const shifted = new Date(year, month - 1 + offset, 1);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, "0")}`;
}

export function formatMonthHeading(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) throw new RangeError(`Invalid month: ${monthKey}`);

  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = new Date(year, month - 1, 1);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1) {
    throw new RangeError(`Invalid month: ${monthKey}`);
  }

  return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}
