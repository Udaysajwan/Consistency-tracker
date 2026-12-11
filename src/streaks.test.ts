import { describe, expect, it } from "vitest";
import { calculateStreakStats, formatLocalDate } from "./streaks";

describe("calculateStreakStats", () => {
  it("counts entries across unscheduled rest days", () => {
    const stats = calculateStreakStats(
      "2025-03-03",
      [1, 3, 5],
      ["2025-03-03", "2025-03-05", "2025-03-07", "2025-03-08"],
      "2025-03-08",
    );

    expect(stats).toEqual({
      daysSinceStart: 5,
      totalDaysStudied: 4,
      currentStreak: 4,
      longestStreak: 4,
    });
  });

  it("breaks a streak on a missed scheduled day but gives today time to be logged", () => {
    const stats = calculateStreakStats(
      "2025-03-03",
      [1, 3, 5],
      ["2025-03-03", "2025-03-07"],
      "2025-03-07",
    );

    expect(stats.currentStreak).toBe(1);
    expect(stats.longestStreak).toBe(1);
  });

  it("keeps the previous streak alive when today's scheduled entry is still pending", () => {
    const stats = calculateStreakStats(
      "2025-03-03",
      [1, 3, 5],
      ["2025-03-03"],
      "2025-03-05",
    );

    expect(stats.currentStreak).toBe(1);
    expect(stats.longestStreak).toBe(1);
  });

  it("uses calendar dates and ignores entries outside the book's date range", () => {
    const stats = calculateStreakStats(
      "2025-03-03",
      [1, 3, 5],
      ["2025-03-02", "2025-03-03", "2025-03-09"],
      "2025-03-08",
    );

    expect(stats.totalDaysStudied).toBe(1);
    expect(formatLocalDate(new Date(2025, 2, 3))).toBe("2025-03-03");
  });

  it("counts local calendar days across a daylight-saving boundary", () => {
    const stats = calculateStreakStats(
      "2025-03-08",
      [0, 6],
      ["2025-03-08", "2025-03-09"],
      "2025-03-09",
    );

    expect(stats.daysSinceStart).toBe(1);
    expect(stats.currentStreak).toBe(2);
  });
});
