using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Threading;
using Xunit;
using YMInc.StoreDeploymentApp.Models;
using YMInc.StoreDeploymentApp.Services;
using YMInc.StoreDeploymentApp.Views;

namespace YMInc.Tests
{
    public class UIInteractionChallengerTests
    {
        private static readonly Dispatcher _dispatcher;

        static UIInteractionChallengerTests()
        {
            Dispatcher? disp = null;
            using var ready = new ManualResetEventSlim();

            var thread = new Thread(() =>
            {
                var app = new YMInc.StoreDeploymentApp.App { ShutdownMode = ShutdownMode.OnExplicitShutdown };
                app.InitializeComponent();
                ThemeService.Initialize();
                disp = Dispatcher.CurrentDispatcher;
                ready.Set();

                Dispatcher.Run();
            });
            thread.SetApartmentState(ApartmentState.STA);
            thread.IsBackground = true;
            thread.Start();

            ready.Wait();
            _dispatcher = disp!;
        }

        private static void RunOnUI(Action action)
        {
            _dispatcher.Invoke(action);
        }

        [Fact]
        public void StressTest_LoginWindow_NoLeftColumn_CenteredCard_ThemeToggle()
        {
            RunOnUI(() =>
            {
                var loginWin = new LoginWindow();
                new WindowInteropHelper(loginWin).EnsureHandle();

                // 1. Check Root Grid Structure
                var rootGrid = loginWin.Content as Grid;
                Assert.NotNull(rootGrid);

                // Ensure no 320px column definition exists in root grid (it uses 3 rows now)
                Assert.Empty(rootGrid.ColumnDefinitions);
                Assert.Equal(3, rootGrid.RowDefinitions.Count);

                // 2. Row 1 houses the centered Fluent card
                var centerGrid = rootGrid.Children.OfType<Grid>().FirstOrDefault(g => Grid.GetRow(g) == 1);
                Assert.NotNull(centerGrid);
                Assert.Equal(VerticalAlignment.Center, centerGrid.VerticalAlignment);
                Assert.Equal(HorizontalAlignment.Center, centerGrid.HorizontalAlignment);

                var cardBorder = centerGrid.Children.OfType<Border>().FirstOrDefault();
                Assert.NotNull(cardBorder);
                Assert.Equal(400, cardBorder.Width);
                Assert.Equal(new CornerRadius(8), cardBorder.CornerRadius);

                // 3. Check Input Controls via FindName
                var userBox = (TextBox)loginWin.FindName("UsernameTextBox");
                var passBox = (PasswordBox)loginWin.FindName("PasswordBox");
                var launchBtn = (Button)loginWin.FindName("LaunchButton");
                var themeBtn = (Button)loginWin.FindName("ThemeToggleButton");

                Assert.NotNull(userBox);
                Assert.NotNull(passBox);
                Assert.NotNull(launchBtn);
                Assert.NotNull(themeBtn);
                Assert.True(launchBtn.IsDefault);

                // 4. Test Input Functionality
                userBox.Text = "pm_test";
                passBox.Password = "securePass123!";
                Assert.Equal("pm_test", userBox.Text);
                Assert.Equal("securePass123!", passBox.Password);

                // 5. Test Theme Toggling
                bool initialDark = ThemeService.IsDarkTheme;
                ThemeService.SetTheme(!initialDark);
                Assert.Equal(!initialDark, ThemeService.IsDarkTheme);
                ThemeService.ApplyThemeToWindow(loginWin);

                // Toggle back
                ThemeService.SetTheme(initialDark);
                Assert.Equal(initialDark, ThemeService.IsDarkTheme);
                ThemeService.ApplyThemeToWindow(loginWin);

                loginWin.Close();
            });
        }

        [Fact]
        public void StressTest_MainWindow_SidebarLayout_Width260_LeftAlignedButtons()
        {
            RunOnUI(() =>
            {
                var testUser = new User
                {
                    UserId = 1,
                    Username = "pm",
                    FullName = "Jordan Vance",
                    Role = UserRole.PM,
                    Email = "jvance@yminc.com"
                };

                var mainWindow = new MainWindow(testUser);
                new WindowInteropHelper(mainWindow).EnsureHandle();

                var rootGrid = mainWindow.Content as Grid;
                Assert.NotNull(rootGrid);

                // Verify 2 Columns: Column 0 = 260px Fixed Sidebar, Column 1 = Flexible Main Content
                Assert.Equal(2, rootGrid.ColumnDefinitions.Count);
                Assert.Equal(260.0, rootGrid.ColumnDefinitions[0].Width.Value);
                Assert.True(rootGrid.ColumnDefinitions[0].Width.IsAbsolute);
                Assert.True(rootGrid.ColumnDefinitions[1].Width.IsStar);

                // Inspect Navigation Buttons Alignment
                var navHome = (Button)mainWindow.FindName("NavHomeButton");
                var navStores = (Button)mainWindow.FindName("NavStoresButton");
                var navCalendar = (Button)mainWindow.FindName("NavCalendarButton");
                var navCompliance = (Button)mainWindow.FindName("NavComplianceButton");

                Assert.NotNull(navHome);
                Assert.NotNull(navStores);
                Assert.NotNull(navCalendar);
                Assert.NotNull(navCompliance);

                Assert.Equal(HorizontalAlignment.Left, navHome.HorizontalContentAlignment);
                Assert.Equal(HorizontalAlignment.Left, navStores.HorizontalContentAlignment);
                Assert.Equal(HorizontalAlignment.Left, navCalendar.HorizontalContentAlignment);
                Assert.Equal(HorizontalAlignment.Left, navCompliance.HorizontalContentAlignment);

                // Inspect Quick Fleet Actions Buttons
                var saveBtn = (Button)mainWindow.FindName("SaveAllButton");
                var histBtn = (Button)mainWindow.FindName("HistoryToolbarButton");
                var toolsBtn = (Button)mainWindow.FindName("ToolsMenuButton");

                Assert.NotNull(saveBtn);
                Assert.NotNull(histBtn);
                Assert.NotNull(toolsBtn);

                Assert.Equal(HorizontalAlignment.Left, saveBtn.HorizontalContentAlignment);
                Assert.Equal(HorizontalAlignment.Left, histBtn.HorizontalContentAlignment);
                Assert.Equal(HorizontalAlignment.Left, toolsBtn.HorizontalContentAlignment);

                // Inspect Operator Profile Details
                var userText = (TextBlock)mainWindow.FindName("CurrentUserNameText");
                var roleText = (TextBlock)mainWindow.FindName("CurrentUserRoleBadge");
                var themeBtn = (Button)mainWindow.FindName("ThemeToggleButton");

                Assert.NotNull(userText);
                Assert.NotNull(roleText);
                Assert.NotNull(themeBtn);

                Assert.Equal("Jordan Vance", userText.Text);
                Assert.Contains("PM", roleText.Text);

                mainWindow.Close();
            });
        }

        [Fact]
        public void StressTest_MainWindow_TabNavigation_SwitchesViewsCleanly()
        {
            RunOnUI(() =>
            {
                var testUser = new User { UserId = 1, Username = "pm", FullName = "Jordan Vance", Role = UserRole.PM };
                var mainWindow = new MainWindow(testUser);
                new WindowInteropHelper(mainWindow).EnsureHandle();

                var homeView = (FrameworkElement)mainWindow.FindName("HomeDashboardView");
                var storesView = (FrameworkElement)mainWindow.FindName("StoreFleetExplorerView");
                var calView = (FrameworkElement)mainWindow.FindName("CalendarDashboardView");
                var titleText = (TextBlock)mainWindow.FindName("PageHeaderTitle");

                Assert.NotNull(homeView);
                Assert.NotNull(storesView);
                Assert.NotNull(calView);
                Assert.NotNull(titleText);

                // Initial State: Home View Active
                Assert.Equal(Visibility.Visible, homeView.Visibility);
                Assert.Equal(Visibility.Collapsed, storesView.Visibility);
                Assert.Equal(Visibility.Collapsed, calView.Visibility);
                Assert.Contains("Overview", titleText.Text);

                // Switch to Stores Directory
                mainWindow.NavigateToTab(MainWindow.NavigationTab.Stores);
                Assert.Equal(Visibility.Collapsed, homeView.Visibility);
                Assert.Equal(Visibility.Visible, storesView.Visibility);
                Assert.Equal(Visibility.Collapsed, calView.Visibility);
                Assert.Contains("Store Directory", titleText.Text);

                // Switch to 4-5-4 Calendar
                mainWindow.NavigateToTab(MainWindow.NavigationTab.Calendar);
                Assert.Equal(Visibility.Collapsed, homeView.Visibility);
                Assert.Equal(Visibility.Collapsed, storesView.Visibility);
                Assert.Equal(Visibility.Visible, calView.Visibility);
                Assert.Contains("Field Schedule", titleText.Text);

                // Switch back to Home
                mainWindow.NavigateToTab(MainWindow.NavigationTab.Home);
                Assert.Equal(Visibility.Visible, homeView.Visibility);
                Assert.Equal(Visibility.Collapsed, storesView.Visibility);
                Assert.Equal(Visibility.Collapsed, calView.Visibility);
                Assert.Contains("Overview", titleText.Text);

                mainWindow.Close();
            });
        }

        [Fact]
        public void StressTest_LandlordCompliance_EmbeddedTab_PreservesMainWindowState()
        {
            RunOnUI(() =>
            {
                var testUser = new User { UserId = 1, Username = "pm", FullName = "Jordan Vance", Role = UserRole.PM };
                var mainWindow = new MainWindow(testUser);
                new WindowInteropHelper(mainWindow).EnsureHandle();

                var homeView = (FrameworkElement)mainWindow.FindName("HomeDashboardView");
                var storesView = (FrameworkElement)mainWindow.FindName("StoreFleetExplorerView");
                var compView = (FrameworkElement)mainWindow.FindName("ComplianceDashboardView");
                Assert.NotNull(homeView);
                Assert.NotNull(storesView);
                Assert.NotNull(compView);

                // Ensure initial view is Home
                mainWindow.NavigateToTab(MainWindow.NavigationTab.Home);
                Assert.Equal(Visibility.Visible, homeView.Visibility);
                Assert.Equal(Visibility.Collapsed, compView.Visibility);

                // Trigger Landlord Compliance via OpenLandlordComplianceWindow() - smoothly navigates to embedded tab without popping out
                mainWindow.OpenLandlordComplianceWindow("CF-YORKDALE");

                // CRITICAL ASSERTION: Compliance view is now visible, embedded cleanly in MainWindow
                Assert.Equal(Visibility.Visible, compView.Visibility);
                Assert.Equal(Visibility.Collapsed, homeView.Visibility);
                Assert.Equal(Visibility.Collapsed, storesView.Visibility);

                // Test Multiple Invocations: Calling again preserves embedded compliance view and switches safely
                mainWindow.OpenLandlordComplianceWindow("CF-EATON");
                Assert.Equal(Visibility.Visible, compView.Visibility);

                mainWindow.Close();
            });
        }

        [Fact]
        public void StressTest_KpiCards_StyleAttributes_And_InteractiveDrillDown()
        {
            RunOnUI(() =>
            {
                var testUser = new User { UserId = 1, Username = "pm", FullName = "Jordan Vance", Role = UserRole.PM };
                var mainWindow = new MainWindow(testUser);
                new WindowInteropHelper(mainWindow).EnsureHandle();

                var homeView = (FrameworkElement)mainWindow.FindName("HomeDashboardView");
                var storesView = (FrameworkElement)mainWindow.FindName("StoreFleetExplorerView");
                var calView = (FrameworkElement)mainWindow.FindName("CalendarDashboardView");
                var filterNotice = (TextBlock)mainWindow.FindName("FilterActiveNotice");
                var storesGrid = (DataGrid)mainWindow.FindName("StoresDataGrid");

                Assert.NotNull(homeView);
                Assert.NotNull(storesView);
                Assert.NotNull(calView);
                Assert.NotNull(filterNotice);
                Assert.NotNull(storesGrid);

                // 1. Inspect KpiCardStyle Resource
                var kpiStyle = mainWindow.Resources["KpiCardStyle"] as Style;
                Assert.NotNull(kpiStyle);

                // Check MinHeight = 92
                var minHeightSetter = kpiStyle.Setters.OfType<Setter>().FirstOrDefault(s => s.Property == FrameworkElement.MinHeightProperty);
                Assert.NotNull(minHeightSetter);
                Assert.Equal(92.0, Convert.ToDouble(minHeightSetter.Value));

                // Check CornerRadius = 6
                var cornerRadiusSetter = kpiStyle.Setters.OfType<Setter>().FirstOrDefault(s => s.Property == Border.CornerRadiusProperty);
                Assert.NotNull(cornerRadiusSetter);
                Assert.Equal(new CornerRadius(6), cornerRadiusSetter.Value);

                // Check Cursor = Hand
                var cursorSetter = kpiStyle.Setters.OfType<Setter>().FirstOrDefault(s => s.Property == FrameworkElement.CursorProperty);
                Assert.NotNull(cursorSetter);
                Assert.Equal(Cursors.Hand, cursorSetter.Value);

                // Check Hover Trigger
                var hoverTrigger = kpiStyle.Triggers.OfType<Trigger>().FirstOrDefault(t => t.Property == UIElement.IsMouseOverProperty);
                Assert.NotNull(hoverTrigger);
                Assert.True(hoverTrigger.Value is bool b && b);

                // 2. Test Drill-Down: "Exceptions & Blockers" Card Click
                // Prepare mock store data to test filtering
                var storesField = typeof(MainWindow).GetField("_allStores", BindingFlags.NonPublic | BindingFlags.Instance);
                Assert.NotNull(storesField);
                var testStores = new List<StoreDeployment>
                {
                    new() { StoreNumber = "1001", StoreName = "Clear Store", OperationalStatus = "Ready", OverallHealth = "Normal" },
                    new() { StoreNumber = "6004", StoreName = "Blocked Store", OperationalStatus = "Hold", OverallHealth = "Critical Blocker" },
                    new() { StoreNumber = "1002", StoreName = "At Risk Store", OperationalStatus = "In Progress", OverallHealth = "At Risk" }
                };
                storesField.SetValue(mainWindow, testStores);

                // Invoke KpiCardBlockers_Click
                var blockersMethod = typeof(MainWindow).GetMethod("KpiCardBlockers_Click", BindingFlags.NonPublic | BindingFlags.Instance);
                Assert.NotNull(blockersMethod);
                blockersMethod.Invoke(mainWindow, new object?[] { null, null });

                // Verify Tab switched to Stores Directory
                Assert.Equal(Visibility.Visible, storesView.Visibility);
                Assert.Equal(Visibility.Collapsed, homeView.Visibility);

                // Verify FilterActiveNotice is shown
                Assert.Equal(Visibility.Visible, filterNotice.Visibility);
                Assert.Contains("Exceptions & Blockers", filterNotice.Text);

                // Verify filtered stores in StoresDataGrid
                var filteredStores = storesGrid.ItemsSource?.Cast<StoreDeployment>().ToList();
                Assert.NotNull(filteredStores);
                Assert.Equal(2, filteredStores.Count);
                Assert.Contains(filteredStores, s => s.StoreNumber == "6004");
                Assert.Contains(filteredStores, s => s.StoreNumber == "1002");
                Assert.DoesNotContain(filteredStores, s => s.StoreNumber == "1001");

                // 3. Test Drill-Down: "Store Fleet Status" Card Click
                var fleetMethod = typeof(MainWindow).GetMethod("KpiCardFleetStatus_Click", BindingFlags.NonPublic | BindingFlags.Instance);
                Assert.NotNull(fleetMethod);
                fleetMethod.Invoke(mainWindow, new object?[] { null, null });

                // Verify Tab remains in Stores Directory with all filters cleared
                Assert.Equal(Visibility.Visible, storesView.Visibility);
                Assert.Equal(Visibility.Collapsed, filterNotice.Visibility);

                var allStoresInGrid = storesGrid.ItemsSource?.Cast<StoreDeployment>().ToList();
                Assert.NotNull(allStoresInGrid);
                Assert.Equal(3, allStoresInGrid.Count);

                // 4. Test Drill-Down: "Week Readiness" Card Click -> switches to Calendar
                var readinessMethod = typeof(MainWindow).GetMethod("KpiCardReadiness_Click", BindingFlags.NonPublic | BindingFlags.Instance);
                Assert.NotNull(readinessMethod);
                readinessMethod.Invoke(mainWindow, new object?[] { null, null });
                Assert.Equal(Visibility.Visible, calView.Visibility);
                Assert.Equal(Visibility.Collapsed, storesView.Visibility);

                mainWindow.Close();
            });
        }

        [Fact]
        public void StressTest_LandlordCompliance_RapidInvocations_And_NullMallCode()
        {
            RunOnUI(() =>
            {
                var testUser = new User { UserId = 1, Username = "pm", FullName = "Jordan Vance", Role = UserRole.PM };
                var mainWindow = new MainWindow(testUser);
                new WindowInteropHelper(mainWindow).EnsureHandle();

                // 1. Rapid invocations with varying mall codes including null & whitespace
                string?[] testCodes = { null, "", "   ", "CF-01", "IVANHOE-02", null, "NONEXISTENT_MALL" };
                foreach (var code in testCodes)
                {
                    mainWindow.OpenLandlordComplianceWindow(code);
                }

                // Verify embedded view is safely displayed without errors
                var compView = (FrameworkElement)mainWindow.FindName("ComplianceDashboardView");
                Assert.NotNull(compView);
                Assert.Equal(Visibility.Visible, compView.Visibility);

                mainWindow.Close();
            });
        }

        [Fact]
        public void StressTest_NavigationTab_Compliance_SwitchesCleanly()
        {
            RunOnUI(() =>
            {
                var testUser = new User { UserId = 1, Username = "pm", FullName = "Jordan Vance", Role = UserRole.PM };
                var mainWindow = new MainWindow(testUser);
                new WindowInteropHelper(mainWindow).EnsureHandle();

                var homeView = (FrameworkElement)mainWindow.FindName("HomeDashboardView");
                var storesView = (FrameworkElement)mainWindow.FindName("StoreFleetExplorerView");
                var calView = (FrameworkElement)mainWindow.FindName("CalendarDashboardView");
                var compView = (FrameworkElement)mainWindow.FindName("ComplianceDashboardView");

                // Start on Stores
                mainWindow.NavigateToTab(MainWindow.NavigationTab.Stores);
                Assert.Equal(Visibility.Visible, storesView.Visibility);

                // Navigate to Compliance
                mainWindow.NavigateToTab(MainWindow.NavigationTab.Compliance);

                // Verify Compliance view is visible
                Assert.Equal(Visibility.Visible, compView.Visibility);
                Assert.Equal(Visibility.Collapsed, storesView.Visibility);
                Assert.Equal(Visibility.Collapsed, homeView.Visibility);
                Assert.Equal(Visibility.Collapsed, calView.Visibility);

                // Switch to Calendar
                mainWindow.NavigateToTab(MainWindow.NavigationTab.Calendar);
                Assert.Equal(Visibility.Visible, calView.Visibility);
                Assert.Equal(Visibility.Collapsed, compView.Visibility);

                // Navigate to Compliance again
                mainWindow.NavigateToTab(MainWindow.NavigationTab.Compliance);

                // Verify Compliance view is visible again
                Assert.Equal(Visibility.Visible, compView.Visibility);
                Assert.Equal(Visibility.Collapsed, homeView.Visibility);
                Assert.Equal(Visibility.Collapsed, storesView.Visibility);
                Assert.Equal(Visibility.Collapsed, calView.Visibility);

                mainWindow.Close();
            });
        }

        [Fact]
        public void StressTest_KpiCardBlockers_WithFilterIntersections_And_ZeroBlockedFleet()
        {
            RunOnUI(() =>
            {
                var testUser = new User { UserId = 1, Username = "pm", FullName = "Jordan Vance", Role = UserRole.PM };
                var mainWindow = new MainWindow(testUser);
                new WindowInteropHelper(mainWindow).EnsureHandle();

                var storesGrid = (DataGrid)mainWindow.FindName("StoresDataGrid");
                var storesField = typeof(MainWindow).GetField("_allStores", BindingFlags.NonPublic | BindingFlags.Instance);
                Assert.NotNull(storesField);

                // Edge Case A: Zero blocked stores in fleet
                var clearFleet = new List<StoreDeployment>
                {
                    new() { StoreNumber = "1001", StoreName = "Clear 1", OperationalStatus = "Ready", OverallHealth = "Normal" },
                    new() { StoreNumber = "1002", StoreName = "Clear 2", OperationalStatus = "Ready", OverallHealth = "Normal" }
                };
                storesField.SetValue(mainWindow, clearFleet);

                var blockersMethod = typeof(MainWindow).GetMethod("KpiCardBlockers_Click", BindingFlags.NonPublic | BindingFlags.Instance);
                Assert.NotNull(blockersMethod);
                blockersMethod.Invoke(mainWindow, new object?[] { null, null });

                var filteredClear = storesGrid.ItemsSource?.Cast<StoreDeployment>().ToList();
                Assert.NotNull(filteredClear);
                Assert.Empty(filteredClear); // Zero blocked stores yields empty list gracefully without throwing

                // Edge Case B: Filter intersection with Banner
                var mixedFleet = new List<StoreDeployment>
                {
                    new() { StoreNumber = "1001", BannerCode = "CR", OperationalStatus = "Hold", OverallHealth = "Critical Blocker" },
                    new() { StoreNumber = "2001", BannerCode = "UP", OperationalStatus = "Hold", OverallHealth = "Critical Blocker" },
                    new() { StoreNumber = "1002", BannerCode = "CR", OperationalStatus = "Ready", OverallHealth = "Normal" }
                };
                storesField.SetValue(mainWindow, mixedFleet);

                // Set Banner Filter to CR
                var bannerFilterField = typeof(MainWindow).GetField("_bannerFilter", BindingFlags.NonPublic | BindingFlags.Instance);
                Assert.NotNull(bannerFilterField);
                bannerFilterField.SetValue(mainWindow, "CR");

                // Re-apply blockers filter
                blockersMethod.Invoke(mainWindow, new object?[] { null, null });

                var intersected = storesGrid.ItemsSource?.Cast<StoreDeployment>().ToList();
                Assert.NotNull(intersected);
                Assert.Single(intersected);
                Assert.Equal("1001", intersected[0].StoreNumber);

                mainWindow.Close();
            });
        }

        [Fact]
        public void StressTest_RapidThemeToggling_Stability()
        {
            RunOnUI(() =>
            {
                var testUser = new User { UserId = 1, Username = "pm", FullName = "Jordan Vance", Role = UserRole.PM };
                var loginWin = new LoginWindow();
                var mainWin = new MainWindow(testUser);
                var mallWin = new MallRulesWindow();

                new WindowInteropHelper(loginWin).EnsureHandle();
                new WindowInteropHelper(mainWin).EnsureHandle();
                new WindowInteropHelper(mallWin).EnsureHandle();

                // Rapidly toggle theme 20 times across all windows
                for (int i = 0; i < 20; i++)
                {
                    ThemeService.ToggleTheme();
                    ThemeService.ApplyThemeToWindow(loginWin);
                    ThemeService.ApplyThemeToWindow(mainWin);
                    ThemeService.ApplyThemeToWindow(mallWin);
                }

                // Verify light mode integrity after rapid toggling
                ThemeService.SetTheme(false);
                var searchBox = (TextBox)mainWin.FindName("SearchBox");
                Assert.NotNull(searchBox);
                var lightInputBg = (System.Windows.Media.SolidColorBrush)Application.Current.Resources["InputBgBrush"];
                Assert.Equal(System.Windows.Media.Color.FromRgb(255, 255, 255), lightInputBg.Color);

                // Verify dark mode integrity after rapid toggling
                ThemeService.SetTheme(true);
                var darkInputBg = (System.Windows.Media.SolidColorBrush)Application.Current.Resources["InputBgBrush"];
                Assert.Equal(System.Windows.Media.Color.FromRgb(0x1E, 0x1E, 0x1E), darkInputBg.Color);

                loginWin.Close();
                mainWin.Close();
                mallWin.Close();
            });
        }

        private static IEnumerable<T> FindVisualChildren<T>(DependencyObject depObj) where T : DependencyObject
        {
            if (depObj == null) yield break;
            for (int i = 0; i < System.Windows.Media.VisualTreeHelper.GetChildrenCount(depObj); i++)
            {
                DependencyObject child = System.Windows.Media.VisualTreeHelper.GetChild(depObj, i);
                if (child is T match)
                {
                    yield return match;
                }
                foreach (T childOfChild in FindVisualChildren<T>(child))
                {
                    yield return childOfChild;
                }
            }
        }
    }
}
