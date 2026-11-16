using YMInc.StoreDeploymentApp.Services;
using Xunit;

namespace YMInc.Tests
{
    public class EnvironmentHelperTests
    {
        [Fact]
        public void Resolve_ReturnsSandbox_WhenConnectionStringTargetsDummyDb()
        {
            var (isSandbox, label, borderHex, fgHex) = EnvironmentHelper.Resolve("Host=example.neon.tech;Database=ym_dummy_db;Username=user");
            Assert.True(isSandbox);
            Assert.Equal("Sandbox DB", label);
            Assert.Equal("#5B6470", borderHex);
            Assert.Equal("#5B6470", fgHex);
        }

        [Fact]
        public void Resolve_ReturnsProduction_WhenConnectionStringTargetsProdDb()
        {
            var (isSandbox, label, borderHex, fgHex) = EnvironmentHelper.Resolve("Host=example.neon.tech;Database=neondb;Username=user");
            Assert.False(isSandbox);
            Assert.Equal("Production DB", label);
            Assert.Equal("#C42B1C", borderHex);
            Assert.Equal("#C42B1C", fgHex);
        }
    }
}
