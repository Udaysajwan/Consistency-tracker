import { describe, expect, it } from "vitest";
import {
  buildMonthlyCalendar,
  entriesInMonth,
  formatMonthHeading,
  shiftMonth,
} from "./monthlyHeatmap";

describe("monthly heatmap calendar", () => {
  it("renders only the selected month's dates in calendar weeks", () => {
    const dates = buildMonthlyCalendar("2025-03", "2025-01-01", "2025-03-31")
      .flat()
      .filter((cell) => cell !== null)
      .map((cell) => cell.date);

    expect(dates).toHaveLength(31);
    expect(dates[0]).toBe("2025-03-01");
    expect(dates[30]).toBe("2025-03-31");
    expect(dates.every((date) => date.startsWith("2025-03-"))).toBe(true);
  });

  it("shows entries from a navigated month without mixing in other months", () => {
    const entries = [
      { date: "2025-03-31", topics: ["Trees"] },
      { date: "2025-04-01", topics: ["Graphs"] },
      { date: "2025-04-18", topics: ["DP"] },
    ];

    expect(entriesInMonth(entries, "2025-04")).toEqual(entries.slice(1));
  });

  it("includes leap-day entries and respects the book start and current day", () => {
    const cells = buildMonthlyCalendar("2024-02", "2024-02-10", "2024-02-29").flat();
    const dates = cells.filter((cell) => cell !== null).map((cell) => cell.date);

    expect(dates).toHaveLength(20);
    expect(dates[0]).toBe("2024-02-10");
    expect(dates[dates.length - 1]).toBe("2024-02-29");
  });

  it("navigates months across year boundaries", () => {
    expect(shiftMonth("2025-12", 1)).toBe("2026-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(formatMonthHeading("2025-03")).toContain("2025");
  });
});
