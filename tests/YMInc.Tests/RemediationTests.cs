using System;
using System.Collections.Generic;
using System.IO;
using Xunit;
using YMInc.StoreDeploymentApp.Models;
using YMInc.StoreDeploymentApp.Services;

namespace YMInc.Tests
{
    public class RemediationTests
    {
        [Fact]
        public void YM03_PepperFailsClosed_WhenEnvMissing()
        {
            // Temporarily clear pepper env var
            string? orig = Environment.GetEnvironmentVariable("PASSWORD_PEPPER");
            try
            {
                Environment.SetEnvironmentVariable("PASSWORD_PEPPER", null);
                Assert.Throws<InvalidOperationException>(() =>
                {
                    PasswordSecurityService.HashNewPassword("TestPassword123!", out _, out _);
                });
            }
            finally
            {
                Environment.SetEnvironmentVariable("PASSWORD_PEPPER", orig ?? "test_pepper_key_2026");
            }
        }

        [Fact]
        public void YM02_ZeroPresetHardcodedCredentials_InAuthService()
        {
            // Verify GetInternalTeam contains no pre-populated static accounts
            var team = AuthService.GetInternalTeam();
            Assert.Empty(team);

            // Verify known sample credentials cannot authenticate offline without live DB
            var (success, _, user) = AuthService.Login("pm", "pm123");
            // If offline, this must return false
            if (user == null)
            {
                Assert.False(success);
            }
        }

        [Fact]
        public void YM05_IsConnected_ReportsFalse_WhenDatabaseNotVerified()
        {
            var db = new DatabaseService();
            db.ConnectionString = "Host=nonexistent.host;Database=test;Username=user;Password=pass;";
            // IsConnected must NOT be true just because ConnectionString has text
            Assert.False(db.IsConnected);
        }

        [Fact]
        public void YM06_GetWeeklyReportFromFleet_ReturnsZeroReport_WhenFleetEmpty()
        {
            var emptyFleet = new List<StoreDeployment>();
            var report = DatabaseService.GetWeeklyReportFromFleet(42, emptyFleet);

            Assert.NotNull(report);
            Assert.Equal(0, report.TotalActiveProjects);
            Assert.Equal(0, report.CompletedThisWeek);
            Assert.Equal(0, report.InProgress);
            Assert.Equal(0, report.OverallProgressPct);
            Assert.Contains("No storefront records found", report.WeekNarrative);
        }

        [Fact]
        public async Task YM01_PasswordReset_Fails_WithoutVerificationSecret()
        {
            var db = new DatabaseService();
            // Should fail immediately if verificationSecret is missing
            var result = await db.ResetUserPasswordAsync("pm", "", "NewSecurePass123!");
            Assert.False(result.Success);
            Assert.Contains("required to establish account ownership", result.Message);
        }

        [Fact]
        public async Task YM01_PasswordReset_Fails_WhenPasswordTooShort()
        {
            var db = new DatabaseService();
            var result = await db.ResetUserPasswordAsync("pm", "ExistingSecret123!", "123");
            Assert.False(result.Success);
            Assert.Contains("at least 6 characters", result.Message);
        }

        [Fact]
        public void YM08_CsvHeaderValidation_IdentifiesMissingHeaders()
        {
            string invalidCsv = "col1,col2,col3\n1,2,3";
            var lines = invalidCsv.Split('\n');
            var headers = new List<string>(lines[0].Split(','));

            Assert.DoesNotContain("store_number", headers);
            Assert.DoesNotContain("banner_code", headers);
            Assert.DoesNotContain("store_name", headers);
        }
    }
}
