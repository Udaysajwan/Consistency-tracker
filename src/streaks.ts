export type StreakStats = {
  daysSinceStart: number;
  totalDaysStudied: number;
  currentStreak: number;
  longestStreak: number;
};

export function calculateStreakStats(
  startDate: string,
  studyDays: number[],
  entryDates: string[],
  today: string,
): StreakStats {
  const start = parseLocalDate(startDate);
  const end = parseLocalDate(today);

  if (calendarDayNumber(start) > calendarDayNumber(end)) {
    return {
      daysSinceStart: 0,
      totalDaysStudied: 0,
      currentStreak: 0,
      longestStreak: 0,
    };
  }

  const firstDayNumber = calendarDayNumber(start);
  const todayNumber = calendarDayNumber(end);
  const entries = new Set(
    entryDates.filter((date) => {
      const dayNumber = calendarDayNumber(parseLocalDate(date));
      return dayNumber >= firstDayNumber && dayNumber <= todayNumber;
    }),
  );
  const scheduledDays = new Set(studyDays);
  let runningStreak = 0;
  let longestStreak = 0;
  let currentStreak = 0;

  for (let dayNumber = firstDayNumber; dayNumber <= todayNumber; dayNumber += 1) {
    const date = dateFromCalendarDayNumber(dayNumber);
    const key = formatLocalDate(date);
    const hasEntry = entries.has(key);
    const isStudyDay = scheduledDays.has(date.getDay());

    if (hasEntry) {
      runningStreak += 1;
      longestStreak = Math.max(longestStreak, runningStreak);
    } else if (isStudyDay) {
      runningStreak = 0;
    }

    if (hasEntry) {
      currentStreak += 1;
    } else if (isStudyDay && key !== today) {
      currentStreak = 0;
    }
  }

  return {
    daysSinceStart: todayNumber - firstDayNumber,
    totalDaysStudied: entries.size,
    currentStreak,
    longestStreak,
  };
}

export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocalDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new RangeError(`Invalid local date: ${value}`);

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new RangeError(`Invalid local date: ${value}`);
  }

  return date;
}

function calendarDayNumber(date: Date): number {
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  );
}

function dateFromCalendarDayNumber(dayNumber: number): Date {
  const date = new Date(dayNumber * 86_400_000);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}
