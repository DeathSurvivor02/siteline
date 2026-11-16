using System;

namespace YMInc.StoreDeploymentApp.Services
{
    /// <summary>
    /// Single source of truth for NRF 4-5-4 Retail Fiscal Calendar calculations.
    /// FY2026 begins Sunday, February 1, 2026 (making WK 42 = Nov 15 - Nov 21, 2026).
    /// </summary>
    public static class NrfCalendarCalculator
    {
        public static DateTime GetFiscalYearStart(int fiscalYear)
        {
            return fiscalYear switch
            {
                2025 => new DateTime(2025, 2, 2),
                2026 => new DateTime(2026, 2, 1),
                2027 => new DateTime(2027, 1, 31),
                _ => GetNearestSundayToFeb1(fiscalYear)
            };
        }

        private static DateTime GetNearestSundayToFeb1(int year)
        {
            var feb1 = new DateTime(year, 2, 1);
            int offset = (int)feb1.DayOfWeek; // 0 = Sunday
            return offset <= 3 ? feb1.AddDays(-offset) : feb1.AddDays(7 - offset);
        }

        public static int GetFiscalYearForDate(DateTime date)
        {
            var d = date.Date;
            int year = d.Year;
            if (d < GetFiscalYearStart(year))
            {
                return year - 1;
            }
            if (d >= GetFiscalYearStart(year + 1))
            {
                return year + 1;
            }
            return year;
        }

        public static int GetFiscalWeekForDate(DateTime date)
        {
            int fy = GetFiscalYearForDate(date);
            var fyStart = GetFiscalYearStart(fy);
            int diffDays = (int)Math.Floor((date.Date - fyStart).TotalDays);
            int week = (diffDays / 7) + 1;
            return Math.Clamp(week, 1, 52);
        }

        public static (DateTime Start, DateTime End) GetDateRangeForFiscalWeek(int fiscalWeek, int fiscalYear = 2026)
        {
            int clampedWeek = Math.Clamp(fiscalWeek, 1, 52);
            var start = GetFiscalYearStart(fiscalYear).AddDays((clampedWeek - 1) * 7);
            return (start, start.AddDays(6));
        }

        public static string FormatWeekRange(int fiscalWeek, int fiscalYear = 2026)
        {
            var (start, end) = GetDateRangeForFiscalWeek(fiscalWeek, fiscalYear);
            return $"{start:MMM dd} – {end:MMM dd, yyyy}";
        }
    }
}
