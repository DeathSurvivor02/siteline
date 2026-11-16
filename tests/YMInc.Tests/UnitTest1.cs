using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;
using YMInc.StoreDeploymentApp.Models;
using YMInc.StoreDeploymentApp.Services;

namespace YMInc.Tests;

public class UnitTest1
{
    [Theory]
    [InlineData("admin", "admin123")]
    [InlineData("root", "root123")]
    [InlineData("pm", "pm123")]
    [InlineData("pa", "pa123")]
    [InlineData("ps1", "ps123")]
    public async Task Test_User_Authentication(string username, string password)
    {
        var (ok, msg, user) = await AuthService.LoginAsync(username, password);
        Assert.True(ok, $"Login failed for {username}: {msg}");
        Assert.NotNull(user);
        Assert.Equal(username, user.Username, ignoreCase: true);
    }

    [Fact]
    public void Test_CalendarWorkItem_IsCompleted_TwoWay_Settable()
    {
        var item = new CalendarWorkItem();
        var raisedProps = new List<string>();
        item.PropertyChanged += (s, e) =>
        {
            if (e.PropertyName != null) raisedProps.Add(e.PropertyName);
        };

        Assert.False(item.IsCompleted);

        // Setting IsCompleted to true must update Status and fire PropertyChanged
        item.IsCompleted = true;
        Assert.True(item.IsCompleted);
        Assert.Equal("Completed", item.Status);
        Assert.Contains("Status", raisedProps);
        Assert.Contains("IsCompleted", raisedProps);

        // Setting IsCompleted to false must set Status to Scheduled
        raisedProps.Clear();
        item.IsCompleted = false;
        Assert.False(item.IsCompleted);
        Assert.Equal("Scheduled", item.Status);
        Assert.Contains("Status", raisedProps);
        Assert.Contains("IsCompleted", raisedProps);
    }
}
