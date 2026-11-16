using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using Xunit;
using YMInc.StoreDeploymentApp.Models;
using YMInc.StoreDeploymentApp.Services;

namespace YMInc.Tests
{
    public class DataAccuracyChallengerTests
    {
        [Fact]
        public void DA01_GetHistoricalWeekProgressionFactor_IsCompletelyRemoved()
        {
            // Verify via reflection that GetHistoricalWeekProgressionFactor does not exist on DatabaseService
            var method = typeof(DatabaseService).GetMethod("GetHistoricalWeekProgressionFactor", 
                BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Static | BindingFlags.Instance);
            Assert.Null(method);
        }

        [Fact]
        public void DA02_PrecedenceRule_CorrectlyClassifies_Store6004_AsBlocked()
        {
            // Store #6004: Grand Open + At Risk
            var store6004 = new StoreDeployment
            {
                StoreId = 6004,
                StoreNumber = "6004",
                StoreName = "Charlotte Russe",
                OperationalStatus = "Grand Open",
                OverallHealth = "At Risk",
                PowerPoles = new PowerPole { BlockerReason = "Landlord requires union certified electrician for tie-wire ceiling anchor" }
            };

            // Store #6001: Grand Open + On Track
            var store6001 = new StoreDeployment
            {
                StoreId = 6001,
                StoreNumber = "6001",
                StoreName = "Charlotte Russe Active",
                OperationalStatus = "Grand Open",
                OverallHealth = "On Track"
            };

            // Regular Open store
            var storeOpen = new StoreDeployment
            {
                StoreId = 6501,
                StoreNumber = "6501",
                StoreName = "Regular Open Store",
                OperationalStatus = "Open",
                OverallHealth = "On Track"
            };

            // In Progress store
            var storeInProg = new StoreDeployment
            {
                StoreId = 6679,
                StoreNumber = "6679",
                StoreName = "In Progress Store",
                OperationalStatus = "Low-Voltage & Power Poles",
                OverallHealth = "On Track"
            };

            var fleet = new List<StoreDeployment> { store6004, store6001, storeOpen, storeInProg };
            var report = DatabaseService.GetWeeklyReportFromFleet(42, fleet);

            // Assertions
            Assert.Equal(4, report.TotalActiveProjects);
            Assert.Equal(1, report.BlockedInJeopardy); // Store 6004
            Assert.Equal(2, report.CompletedThisWeek); // Store 6001 + storeOpen
            Assert.Equal(1, report.InProgress); // storeInProg
            Assert.Equal(0, report.ScheduledPending);

            // Donut slices
            var blockedSlice = report.Slices.FirstOrDefault(s => s.Name == "Blocked / In Jeopardy");
            Assert.NotNull(blockedSlice);
            Assert.Equal(1, blockedSlice.Count);
            Assert.Equal(25.0, blockedSlice.Percentage);

            var compSlice = report.Slices.FirstOrDefault(s => s.Name == "Completed & Certified");
            Assert.NotNull(compSlice);
            Assert.Equal(2, compSlice.Count);
            Assert.Equal(50.0, compSlice.Percentage);

            var inProgSlice = report.Slices.FirstOrDefault(s => s.Name == "In Progress / On Schedule");
            Assert.NotNull(inProgSlice);
            Assert.Equal(1, inProgSlice.Count);
            Assert.Equal(25.0, inProgSlice.Percentage);
        }

        [Fact]
        public void DA03_LiveFleetCountsAndRatios_MatchExactGrounding()
        {
            // Build synthetic 376 stores fleet simulating exact DB breakdown:
            // 355 Open (On Track)
            // 2 Grand Open: 1 On Track (#6001), 1 At Risk (#6004)
            // 18 Low-Voltage & Power Poles (On Track)
            // 1 IT Staging & Telecom (On Track)
            var fleet = new List<StoreDeployment>();

            for (int i = 1; i <= 355; i++)
            {
                fleet.Add(new StoreDeployment
                {
                    StoreId = i,
                    StoreNumber = $"STORE-{i:D4}",
                    OperationalStatus = "Open",
                    OverallHealth = "On Track",
                    PosStagingStatus = "Commissioned"
                });
            }

            fleet.Add(new StoreDeployment
            {
                StoreId = 6001,
                StoreNumber = "6001",
                OperationalStatus = "Grand Open",
                OverallHealth = "On Track",
                PosStagingStatus = "Commissioned"
            });

            fleet.Add(new StoreDeployment
            {
                StoreId = 6004,
                StoreNumber = "6004",
                OperationalStatus = "Grand Open",
                OverallHealth = "At Risk",
                PosStagingStatus = "Commissioned"
            });

            for (int i = 1; i <= 18; i++)
            {
                fleet.Add(new StoreDeployment
                {
                    StoreId = 7000 + i,
                    StoreNumber = $"LV-{i:D2}",
                    OperationalStatus = "Low-Voltage & Power Poles",
                    OverallHealth = "On Track",
                    PosStagingStatus = "Commissioned"
                });
            }

            fleet.Add(new StoreDeployment
            {
                StoreId = 6012,
                StoreNumber = "6012",
                OperationalStatus = "IT Staging & Telecom",
                OverallHealth = "On Track",
                PosStagingStatus = "Commissioned"
            });

            Assert.Equal(376, fleet.Count);

            var report = DatabaseService.GetWeeklyReportFromFleet(42, fleet);

            // Check exact tallies
            Assert.Equal(376, report.TotalActiveProjects);
            Assert.Equal(356, report.CompletedThisWeek); // 355 Open + 1 Grand Open (On Track)
            Assert.Equal(19, report.InProgress); // 18 Low-Voltage + 1 IT Staging
            Assert.Equal(1, report.BlockedInJeopardy); // 1 Grand Open (At Risk)
            Assert.Equal(0, report.ScheduledPending);

            // Check percentages
            double expectedCompPct = 356.0 / 376.0 * 100.0; // 94.6808...
            double expectedInProgPct = 19.0 / 376.0 * 100.0; // 5.0531...
            double expectedBlockedPct = 1.0 / 376.0 * 100.0; // 0.2659...

            var compSlice = report.Slices.First(s => s.Name == "Completed & Certified");
            var inProgSlice = report.Slices.First(s => s.Name == "In Progress / On Schedule");
            var blockedSlice = report.Slices.First(s => s.Name == "Blocked / In Jeopardy");
            var schedSlice = report.Slices.First(s => s.Name == "Scheduled / Pending");

            Assert.Equal(expectedCompPct, compSlice.Percentage, 2);
            Assert.Equal(expectedInProgPct, inProgSlice.Percentage, 2);
            Assert.Equal(expectedBlockedPct, blockedSlice.Percentage, 2);
            Assert.Equal(0.0, schedSlice.Percentage, 2);

            double sum = compSlice.Percentage + inProgSlice.Percentage + blockedSlice.Percentage + schedSlice.Percentage;
            Assert.Equal(100.0, sum, 2);
        }

        [Fact]
        public void DA04_MilestoneMetrics_GroundInGenuineStoreInfrastructure()
        {
            var fleet = new List<StoreDeployment>();
            for (int i = 1; i <= 376; i++)
            {
                var s = new StoreDeployment
                {
                    StoreId = i,
                    StoreNumber = $"S-{i}",
                    OperationalStatus = i <= 355 ? "Open" : "Low-Voltage & Power Poles",
                    OverallHealth = "On Track",
                    PosStagingStatus = "Commissioned"
                };

                // 343 approved surveys
                if (i <= 343)
                    s.Survey = new SiteSurvey { Status = "Completed & Approved" };

                // 100 power poles installed
                if (i <= 100)
                    s.PowerPoles = new PowerPole { TotalRequired = 2, InstalledCount = 2 };

                // 356 cabling certified
                if (i <= 356)
                    s.Cabling = new CablingOperation { FlukeCertified = true };

                // 356 dual WAN active
                if (i <= 356)
                {
                    s.Circuits = new List<TelecomCircuit>
                    {
                        new() { OrderStatus = "Tested & Turned Up (Active)" },
                        new() { OrderStatus = "Tested & Turned Up (Active)" }
                    };
                }

                fleet.Add(s);
            }

            var report = DatabaseService.GetWeeklyReportFromFleet(42, fleet);

            Assert.Equal(5, report.Milestones.Count);
            Assert.Equal(343, report.Milestones[0].Completed); // Surveys
            Assert.Equal(100, report.Milestones[1].Completed); // Power Poles
            Assert.Equal(356, report.Milestones[2].Completed); // Cabling
            Assert.Equal(356, report.Milestones[3].Completed); // Circuits
            Assert.Equal(376, report.Milestones[4].Completed); // POS
        }

        [Fact]
        public async Task DA05_CalendarWorkItems_NoDummyLegacyIds_And_DeriveFromStores()
        {
            var db = new DatabaseService();
            var sampleStore = new StoreDeployment
            {
                StoreNumber = "6099",
                StoreName = "Test Store",
                BannerCode = "UP",
                TargetOpenDate = "2026-11-05", // Week 44
                OperationalStatus = "Open",
                OverallHealth = "On Track"
            };

            var items = await db.LoadCalendarWorkItemsAsync(new List<StoreDeployment> { sampleStore });

            // Must NOT contain any dummy IDs from weeks 37-40 (LIVE-3701 through LIVE-4002)
            Assert.DoesNotContain(items, w => w.WorkItemId.StartsWith("LIVE-37"));
            Assert.DoesNotContain(items, w => w.WorkItemId.StartsWith("LIVE-38"));
            Assert.DoesNotContain(items, w => w.WorkItemId.StartsWith("LIVE-39"));
            Assert.DoesNotContain(items, w => w.WorkItemId.StartsWith("LIVE-40"));

            // Must contain the derived store open item
            var derived = items.FirstOrDefault(w => w.WorkItemId == "STORE-OPEN-6099");
            Assert.NotNull(derived);
            Assert.Equal(44, derived.FiscalWeek);
            Assert.Equal("Completed", derived.Status);
            Assert.True(derived.IsSystemDerived);
        }
    }
}
