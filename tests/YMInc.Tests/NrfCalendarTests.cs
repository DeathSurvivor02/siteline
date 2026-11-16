using System;
using System.Collections.Generic;
using Xunit;
using YMInc.StoreDeploymentApp.Models;
using YMInc.StoreDeploymentApp.Services;

namespace YMInc.Tests
{
    public class NrfCalendarTests
    {
        [Fact]
        public void Fiscal2026_Week42_IsNov15ToNov21()
        {
            var (start, end) = NrfCalendarCalculator.GetDateRangeForFiscalWeek(42, 2026);
            Assert.Equal(new DateTime(2026, 11, 15), start);
            Assert.Equal(new DateTime(2026, 11, 21), end);
            Assert.Equal(DayOfWeek.Sunday, start.DayOfWeek);
            Assert.Equal(DayOfWeek.Saturday, end.DayOfWeek);
        }

        [Fact]
        public void Fiscal2026_Nov16_IsMondayOfWeek42()
        {
            var nov16 = new DateTime(2026, 11, 16);
            Assert.Equal(DayOfWeek.Monday, nov16.DayOfWeek);
            Assert.Equal(2026, NrfCalendarCalculator.GetFiscalYearForDate(nov16));
            Assert.Equal(42, NrfCalendarCalculator.GetFiscalWeekForDate(nov16));
        }

        [Fact]
        public void GetWeeklyReportFromFleet_Week42_ExcludesOctoberWorkItems()
        {
            var stores = new List<StoreDeployment>
            {
                new()
                {
                    StoreNumber = "9001",
                    StoreName = "Test Open",
                    OperationalStatus = "Grand Open",
                    OverallHealth = "Complete",
                    WeeklyStatus = "Completed & Certified",
                    TargetOpenDate = "2026-11-15"
                }
            };
            var workItems = new List<CalendarWorkItem>
            {
                new()
                {
                    WorkItemId = "OCT-1",
                    ActivityDate = new DateTime(2026, 10, 18),
                    FiscalWeek = 42, // stale tag from old calendar
                    Status = "Scheduled",
                    ActivityType = "TTU"
                },
                new()
                {
                    WorkItemId = "NOV-1",
                    ActivityDate = new DateTime(2026, 11, 16),
                    FiscalWeek = 42,
                    Status = "Completed",
                    ActivityType = "TTU"
                }
            };

            var report = DatabaseService.GetWeeklyReportFromFleet(42, stores, workItems);
            Assert.Single(report.WeekActivities);
            Assert.Equal("NOV-1", report.WeekActivities[0].WorkItemId);
            Assert.Equal(0, report.DeltaVsPriorWeekPct);
        }
    }
}
