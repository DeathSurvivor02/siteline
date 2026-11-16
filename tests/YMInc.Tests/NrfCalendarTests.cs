using System;
using Xunit;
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
    }
}
