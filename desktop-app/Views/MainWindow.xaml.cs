using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using YMInc.StoreDeploymentApp.Models;
using YMInc.StoreDeploymentApp.Services;

namespace YMInc.StoreDeploymentApp.Views
{
    public partial class MainWindow : Window
    {
        private readonly User _currentUser;
        private readonly DatabaseService _databaseService = new();
        private List<StoreDeployment> _allStores = new();
        private List<CalendarWorkItem> _allWorkItems = new();
        private int _currentWeek = 42;
        public enum NavigationTab
        {
            Home,
            Stores,
            Calendar,
            Compliance
        }

        private NavigationTab _activeTab = NavigationTab.Home;
        private string? _selectedSliceFilter;
        private string _countryFilter = "ALL";
        private string _bannerFilter = "ALL";
        private string _searchFieldFilter = "ALL";
        private string _searchQuery = string.Empty;
        private string _cellOriginalValue = string.Empty;
        private bool _isInitialized = false;
        private bool _isUpdatingWeekSelector = false;

        public MainWindow(User user)
        {
            InitializeComponent();
            _currentUser = user;
            PresenceService.SetCurrentUser(user);
            ApplyUserContext();
            ApplyWorkspaceChrome();
            SetupDonutEvents();
            PopulateFiscalWeekComboBox();
            _isInitialized = true;
            UpdateWeekButtonsVisualState();
            UpdateThemeButtonLabel();
            UpdateHistoryBadge();
            AuditHistoryService.HistoryChanged += UpdateHistoryBadge;
            PreviewKeyDown += MainWindow_PreviewKeyDown;
            ThemeService.ThemeChanged += (_, _) =>
            {
                UpdateThemeButtonLabel();
                UpdateNavigationHeader();
                UpdateWeekButtonsVisualState();
                LoadWeeklyProgressReport();
                Dispatcher.BeginInvoke(new Action(() => ThemeService.ApplyThemeToWindow(this)), System.Windows.Threading.DispatcherPriority.Loaded);
            };
            Loaded += MainWindow_Loaded;
            InitializeLiveSync();
        }

        private System.Windows.Threading.DispatcherTimer? _liveSyncTimer;
        private DateTime _lastKnownStoreUpdateUtc = DateTime.MinValue;

        private void InitializeLiveSync()
        {
            if (PresenceService.IsReadOnlyMode) return;
            DatabaseService.StartCalendarWatcher();
            DatabaseService.CalendarChangedExternally += OnExternalCalendarChanged;

            if (!string.IsNullOrWhiteSpace(_databaseService.UnpooledConnectionString))
            {
                RealtimeSyncService.Instance.Start(_databaseService.UnpooledConnectionString);
                RealtimeSyncService.Instance.StoreChanged += OnRealtimeStoreChanged;
                RealtimeSyncService.Instance.PresenceChanged += OnRealtimePresenceChanged;
            }

            _liveSyncTimer = new System.Windows.Threading.DispatcherTimer
            {
                Interval = TimeSpan.FromSeconds(6)
            };
            _liveSyncTimer.Tick += LiveSyncTimer_Tick;
            _liveSyncTimer.Start();

            Closed += (_, _) =>
            {
                _liveSyncTimer?.Stop();
                DatabaseService.CalendarChangedExternally -= OnExternalCalendarChanged;
                RealtimeSyncService.Instance.StoreChanged -= OnRealtimeStoreChanged;
                RealtimeSyncService.Instance.PresenceChanged -= OnRealtimePresenceChanged;
            };
        }

        private async void LiveSyncTimer_Tick(object? sender, EventArgs e)
        {
            if (!_isInitialized || !IsVisible) return;
            try
            {
                await RefreshFleetPresenceAsync();
                var latest = await _databaseService.GetLatestStoreUpdateTimestampAsync();
                if (latest.HasValue && latest.Value > _lastKnownStoreUpdateUtc)
                {
                    if (_lastKnownStoreUpdateUtc != DateTime.MinValue)
                    {
                        await LoadStoresDataAsync();
                        if (LastSaveStatusText != null)
                        {
                            LastSaveStatusText.Text = $"⚡ Auto-synced from database at {DateTime.Now:HH:mm:ss}";
                            LastSaveStatusText.Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#15803D"));
                        }
                    }
                    _lastKnownStoreUpdateUtc = latest.Value;
                }
            }
            catch { }
        }

        private void OnRealtimePresenceChanged(PresenceChangeEvent evt)
        {
            Dispatcher.InvokeAsync(async () =>
            {
                if (!_isInitialized || !IsVisible) return;
                try
                {
                    await RefreshFleetPresenceAsync();
                }
                catch { }
            });
        }

        private async Task RefreshFleetPresenceAsync()
        {
            var collabs = await PresenceService.GetAllCollaboratorsAsync();
            var map = collabs
                .Where(c => !string.IsNullOrEmpty(c.StoreNumber))
                .GroupBy(c => c.StoreNumber)
                .ToDictionary(g => g.Key, g => string.Join(", ", g.Select(x => $"{x.Initials} ({x.EditorRole})")));

            foreach (var store in _allStores)
            {
                if (map.TryGetValue(store.StoreNumber, out string? pills))
                {
                    store.ActiveCollaboratorPill = $"🟢 {pills}";
                }
                else
                {
                    store.ActiveCollaboratorPill = null;
                }
            }

            if (TopCollaboratorsBadge != null && TopCollaboratorsText != null)
            {
                if (collabs.Count > 0)
                {
                    TopCollaboratorsText.Text = $"👥 Online: {string.Join(", ", collabs.Select(c => $"{c.DisplayName} ({c.EditorRole})"))}";
                    TopCollaboratorsBadge.Visibility = Visibility.Visible;
                }
                else
                {
                    TopCollaboratorsBadge.Visibility = Visibility.Collapsed;
                }
            }
        }

        private void OnRealtimeStoreChanged(StoreChangeEvent evt)
        {
            Dispatcher.InvokeAsync(async () =>
            {
                if (!_isInitialized || !IsVisible) return;
                try
                {
                    if (evt.StoreId > 0)
                    {
                        var updated = await _databaseService.LoadStoreByIdAsync(evt.StoreId);
                        if (updated != null)
                        {
                            var existing = _allStores.FirstOrDefault(s => s.StoreId == evt.StoreId);
                            if (existing != null)
                            {
                                existing.StoreName = updated.StoreName;
                                existing.OperationalStatus = updated.OperationalStatus;
                                existing.OverallHealth = updated.OverallHealth;
                                existing.TargetOpenDate = updated.TargetOpenDate;
                                existing.Cabling = updated.Cabling;
                                existing.PowerPoles = updated.PowerPoles;
                                existing.Circuits = updated.Circuits;
                                existing.Survey = updated.Survey;
                                existing.Mall = updated.Mall;
                                existing.OnPropertyChanged(nameof(existing.StoreName));
                                existing.OnPropertyChanged(nameof(existing.OperationalStatus));
                                existing.OnPropertyChanged(nameof(existing.OverallHealth));
                                existing.OnPropertyChanged(nameof(existing.TargetOpenDate));
                                existing.OnPropertyChanged(nameof(existing.CablingSummary));
                                existing.PowerPoleSummary = updated.PowerPoleSummary;
                                existing.OnPropertyChanged(nameof(existing.PowerPoleSummary));
                                existing.OnPropertyChanged(nameof(existing.CircuitSummary));
                                existing.OnPropertyChanged(nameof(existing.MallName));

                                // Refresh inspection panel if this store is currently selected
                                if (StoresDataGrid?.SelectedItem == existing)
                                {
                                    StoresDataGrid_SelectionChanged(this, null!);
                                }
                            }
                        }
                    }
                    else
                    {
                        await LoadStoresDataAsync();
                    }

                    LoadWeeklyProgressReport();

                    if (LastSaveStatusText != null)
                    {
                        LastSaveStatusText.Text = $"⚡ Live co-edit: Store #{evt.StoreId} updated ({DateTime.Now:HH:mm:ss})";
                        LastSaveStatusText.Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#15803D"));
                    }
                }
                catch { }
            });
        }

        private void OnExternalCalendarChanged()
        {
            Dispatcher.BeginInvoke(new Action(async () =>
            {
                _allWorkItems = await _databaseService.LoadCalendarWorkItemsAsync(_allStores);
                LoadWeeklyProgressReport();
                if (LastSaveStatusText != null)
                {
                    LastSaveStatusText.Text = $"⚡ Calendar auto-synced from another instance at {DateTime.Now:HH:mm:ss}";
                    LastSaveStatusText.Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#15803D"));
                }
            }));
        }

        private void MainWindow_PreviewKeyDown(object sender, KeyEventArgs e)
        {
            bool ctrl = (Keyboard.Modifiers & ModifierKeys.Control) == ModifierKeys.Control;
            if (!ctrl) return;

            switch (e.Key)
            {
                case Key.S:
                    e.Handled = true;
                    SaveAllChangesButton_Click(this, new RoutedEventArgs());
                    break;
                case Key.K:
                case Key.F:
                    e.Handled = true;
                    GlobalSearchBox?.Focus();
                    GlobalSearchBox?.SelectAll();
                    break;
                case Key.N:
                    e.Handled = true;
                    AddNewStoreButton_Click(this, new RoutedEventArgs());
                    break;
                case Key.D1: e.Handled = true; NavigateToTab(NavigationTab.Home); break;
                case Key.D2: e.Handled = true; NavigateToTab(NavigationTab.Stores); break;
                case Key.D3: e.Handled = true; NavigateToTab(NavigationTab.Calendar); break;
                case Key.D4: e.Handled = true; OpenLandlordComplianceWindow(); break;
            }
        }

        private void UpdateHistoryBadge()
        {
            Dispatcher.BeginInvoke(new Action(() =>
            {
                var entries = AuditHistoryService.GetEntries();
                if (HistoryToolbarButton != null)
                {
                    HistoryToolbarButton.Header = $"Change History ({entries.Count})";
                }
                if (LastSaveStatusText != null)
                {
                    LastSaveStatusText.Text = $"Saved {AuditHistoryService.LastSavedTimestamp:HH:mm}";
                }
            }));
        }

        private void ThemeToggleButton_Click(object sender, RoutedEventArgs e)
        {
            ThemeService.ToggleTheme();
            UpdateThemeButtonLabel();
            UpdateNavigationHeader();
            UpdateWeekButtonsVisualState();
            LoadWeeklyProgressReport();
            Dispatcher.BeginInvoke(new Action(() => ThemeService.ApplyThemeToWindow(this)), System.Windows.Threading.DispatcherPriority.Loaded);
        }

        public void OpenLandlordComplianceWindow(string? mallCodeToSelect = null)
        {
            NavigateToTab(NavigationTab.Compliance);
            if (!string.IsNullOrEmpty(mallCodeToSelect) && EmbeddedMallRulesControl != null)
            {
                EmbeddedMallRulesControl.SelectMall(mallCodeToSelect);
            }
        }

        private void UpdateThemeButtonLabel()
        {
            if (ThemeToggleMenuItem != null)
            {
                ThemeToggleMenuItem.Header = ThemeService.IsDarkTheme ? "Light theme" : "Dark theme";
            }
        }

        private void AboutMenuItem_Click(object sender, RoutedEventArgs e)
        {
            MessageBox.Show("YM Inc. Store Deployment\nEnterprise Build 2.6", "About SiteLine", MessageBoxButton.OK, MessageBoxImage.Information);
        }

        private void ApplyUserContext()
        {
            if (_currentUser == null) return;
            if (CurrentUserNameText != null) CurrentUserNameText.Text = _currentUser.FullName;
            if (UserInitialsText != null)
            {
                var parts = (_currentUser.FullName ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries);
                UserInitialsText.Text = parts.Length == 0 ? "?" : string.Concat(parts.Take(2).Select(p => char.ToUpperInvariant(p[0])));
            }
            if (CurrentUserRoleBadge != null)
            {
                CurrentUserRoleBadge.Text = _currentUser.Role.ToString().ToUpperInvariant() switch
                {
                    "PM" => "Project Manager",
                    "PA" => "Project Administrator",
                    _ => _currentUser.RoleDisplayName
                };
            }

            if (ImportRosterButton != null)
            {
                ImportRosterButton.IsEnabled = _currentUser.CanImportRoster;
                if (SidebarImportButton != null)
                {
                    SidebarImportButton.IsEnabled = _currentUser.CanImportRoster;
                    if (!_currentUser.CanImportRoster) SidebarImportButton.ToolTip = "Roster import requires PM or PA role.";
                }
                if (!_currentUser.CanImportRoster)
                {
                    ImportRosterButton.ToolTip = "Roster import requires PM or PA role.";
                }
            }
        }

        private void ApplyWorkspaceChrome()
        {
            if (TopWorkspaceBadge != null)
            {
                TopWorkspaceBadge.Background = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#FEF2F2"));
                TopWorkspaceBadge.BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#C42B1C"));
            }
            if (TopWorkspaceBadgeText != null)
            {
                TopWorkspaceBadgeText.Text = PresenceService.IsReadOnlyMode ? "Production DB (Read-Only)" : "Production DB";
                TopWorkspaceBadgeText.Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#C42B1C"));
            }

            UpdateNavigationHeader();
        }

        private void UpdateNavigationHeader()
        {
            bool dark = ThemeService.IsDarkTheme;
            var activeBg = new SolidColorBrush((Color)ColorConverter.ConvertFromString(dark ? "#312E81" : "#EEF2FF"));
            var activeFg = new SolidColorBrush((Color)ColorConverter.ConvertFromString(dark ? "#A5B4FC" : "#4F46E5"));
            var activeBorder = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#4F46E5"));
            var inactiveBg = Brushes.Transparent;
            var inactiveFg = new SolidColorBrush((Color)ColorConverter.ConvertFromString(dark ? "#CBD5E1" : "#4B5563"));

            void StyleNavButton(Button btn, bool isActive)
            {
                if (btn == null) return;
                btn.Background = isActive ? activeBg : inactiveBg;
                btn.Foreground = isActive ? activeFg : inactiveFg;
                btn.Tag = isActive ? "active" : null;
                btn.FontWeight = isActive ? FontWeights.SemiBold : FontWeights.Normal;
            }

            StyleNavButton(NavHomeButton, _activeTab == NavigationTab.Home);
            StyleNavButton(NavStoresButton, _activeTab == NavigationTab.Stores);
            StyleNavButton(NavCalendarButton, _activeTab == NavigationTab.Calendar);
            StyleNavButton(NavComplianceButton, _activeTab == NavigationTab.Compliance);

            if (HomeDashboardView != null) HomeDashboardView.Visibility = (_activeTab == NavigationTab.Home) ? Visibility.Visible : Visibility.Collapsed;
            if (StoreFleetExplorerView != null) StoreFleetExplorerView.Visibility = (_activeTab == NavigationTab.Stores) ? Visibility.Visible : Visibility.Collapsed;
            if (CalendarDashboardView != null) CalendarDashboardView.Visibility = (_activeTab == NavigationTab.Calendar) ? Visibility.Visible : Visibility.Collapsed;
            if (ComplianceDashboardView != null) ComplianceDashboardView.Visibility = (_activeTab == NavigationTab.Compliance) ? Visibility.Visible : Visibility.Collapsed;

            if (PageHeaderTitle != null)
            {
                PageHeaderTitle.Text = _activeTab switch
                {
                    NavigationTab.Home => "Overview",
                    NavigationTab.Stores => "Stores",
                    NavigationTab.Calendar => "Calendar",
                    NavigationTab.Compliance => "Landlord compliance",
                    _ => "SiteLine"
                };
            }

            if (PageHeaderSubtitle != null)
            {
                PageHeaderSubtitle.Text = _activeTab switch
                {
                    NavigationTab.Home => $"Rollout health for fiscal week {_currentWeek}",
                    NavigationTab.Stores => "Every store in the rollout. Select a row to preview, double-click to open.",
                    NavigationTab.Calendar => "NRF 4-5-4 fiscal calendar and scheduled field work",
                    NavigationTab.Compliance => "Mall and landlord rules per property",
                    _ => ""
                };
            }

            if (WeekPickerPanel != null)
            {
                WeekPickerPanel.Visibility = (_activeTab == NavigationTab.Home || _activeTab == NavigationTab.Calendar)
                    ? Visibility.Visible : Visibility.Collapsed;
            }

            if (HeaderAddStoreButton != null)
            {
                bool showAdd = _activeTab == NavigationTab.Home || _activeTab == NavigationTab.Stores;
                HeaderAddStoreButton.Visibility = showAdd ? Visibility.Visible : Visibility.Collapsed;
            }
        }

        public void NavigateToTab(NavigationTab tab)
        {
            _activeTab = tab;
            UpdateNavigationHeader();

            if (_activeTab == NavigationTab.Calendar && EmbeddedCalendarControl != null)
            {
                EmbeddedCalendarControl.SyncWeek(_currentWeek);
            }
            else if (_activeTab == NavigationTab.Compliance && EmbeddedMallRulesControl != null)
            {
                _ = EmbeddedMallRulesControl.LoadMallsAsync();
            }
        }

        private void SetupDonutEvents()
        {
            DonutChart.SliceClicked += (s, sliceName) =>
            {
                _selectedSliceFilter = sliceName;
                FilterActiveNotice.Visibility = string.IsNullOrEmpty(sliceName) ? Visibility.Collapsed : Visibility.Visible;
                if (!string.IsNullOrEmpty(sliceName))
                {
                    FilterActiveNotice.Text = $"Filter: {sliceName}";
                }
                ApplyFilters();
            };
        }

        private async void MainWindow_Loaded(object sender, RoutedEventArgs e)
        {
            await LoadStoresDataAsync();
        }

        private async System.Threading.Tasks.Task LoadStoresDataAsync()
        {
            ApplyWorkspaceChrome();
            DbStatusText.Text = "Connecting to PostgreSQL 16...";

            _allStores = await _databaseService.LoadStoresAsync();
            _allWorkItems = await _databaseService.LoadCalendarWorkItemsAsync(_allStores);

            var (_, envLabel, _, _) = EnvironmentHelper.Resolve(_databaseService.ConnectionString);
            string modeLabel = PresenceService.IsReadOnlyMode ? "read-only" : "live";
            DbStatusText.Text = _databaseService.IsConnected
                ? $"{envLabel}, {modeLabel}"
                : $"{envLabel}, disconnected";
            DbStatusText.SetResourceReference(System.Windows.Controls.TextBlock.ForegroundProperty,
                _databaseService.IsConnected ? "TextSecondaryBrush" : "StatusRedBrush");
            DbStatusDot?.SetResourceReference(System.Windows.Shapes.Shape.FillProperty,
                _databaseService.IsConnected ? "StatusGreenBrush" : "StatusRedBrush");

            EnvironmentHelper.ApplyBadge(TopWorkspaceBadge, TopWorkspaceBadgeText, _databaseService);

            LoadWeeklyProgressReport();
            ApplyFilters();
        }

        private void LoadWeeklyProgressReport()
        {
            if (!_isInitialized || DonutChart == null || WeekNarrativeText == null || KpiWeekLabel == null) return;

            var report = DatabaseService.GetWeeklyReportFromFleet(_currentWeek, _allStores, _allWorkItems);
            if (report == null) return;

            DonutChart.Report = report;

            WeekNarrativeText.Text = report.WeekNarrative;
            if (KpiOverallPctText != null) KpiOverallPctText.Text = $"{report.CompletedThisWeek}";
            if (KpiCertifiedStoresText != null) KpiCertifiedStoresText.Text = $" of {report.TotalActiveFleet} stores live";
            if (KpiInProgressStoresText != null) KpiInProgressStoresText.Text = $"{report.InProgress}";
            if (KpiBlockedStoresText != null)
            {
                KpiBlockedStoresText.Text = $"{report.BlockedInJeopardy}";
                KpiBlockedStoresText.SetResourceReference(TextBlock.ForegroundProperty, report.BlockedInJeopardy > 0 ? "StatusRedBrush" : "TextPrimaryBrush");
            }
            if (KpiBlockedLabelText != null)
            {
                KpiBlockedLabelText.SetResourceReference(TextBlock.ForegroundProperty, report.BlockedInJeopardy > 0 ? "StatusRedBrush" : "TextSecondaryBrush");
            }
            if (StatusWeekText != null)
            {
                StatusWeekText.Text = $"Week {report.FiscalWeek}";
            }

            DonutWeekBadgeText.Text = $"Week {report.FiscalWeek}";
            if (KpiFieldWorkCountText != null) KpiFieldWorkCountText.Text = $"{report.WeekActivities.Count}";
            if (PageHeaderSubtitle != null && _activeTab == NavigationTab.Home)
            {
                PageHeaderSubtitle.Text = $"Rollout health for fiscal week {report.FiscalWeek}";
            }

            if (StageProgressGrid != null)
            {
                var stageNames = new[] { "Site surveys", "Power poles", "Cat6 cabling", "Dual-WAN circuit", "POS QA & go-live" };
                var stageRows = report.Milestones.Select((m, idx) => new
                {
                    Stage = idx < stageNames.Length ? stageNames[idx] : m.Name,
                    m.Completed,
                    m.Total,
                    m.Pct
                }).ToList();
                StageProgressGrid.ItemsSource = stageRows;
            }

            WeekTrendItemsControl.ItemsSource = report.WeeklyHistoryTrend;

            WeekScheduleFeedHeader.Text = "This week's field work";
            if (report.WeekActivities.Count > 0)
            {
                HomeWeekActivitiesList.ItemsSource = report.WeekActivities;
            }
            else
            {
                HomeWeekActivitiesList.ItemsSource = new List<CalendarWorkItem>
                {
                    new()
                    {
                        DateIso = DateTime.Today.ToString("yyyy-MM-dd"),
                        ActivityType = "No Work Scheduled",
                        StoreNumber = "—",
                        StoreName = "Click 'Add / Edit Daily Schedule...' to add TTU or Circuit work",
                        TechnicianOrVendor = "—",
                        TimeWindow = "—",
                        Status = "Scheduled",
                        Notes = $"No field tasks recorded yet for Week {report.FiscalWeek}"
                    }
                };
            }

            PopulateNeedsAttentionList(report);

            Dispatcher.BeginInvoke(new Action(() => ThemeService.ApplyThemeToWindow(this)), System.Windows.Threading.DispatcherPriority.Loaded);
        }

        private sealed class NeedsAttentionItem
        {
            public string StoreNumber { get; init; } = "";
            public string StoreName { get; init; } = "";
            public string StatusText { get; init; } = "";
            public string Stage { get; init; } = "";
            public string Detail { get; init; } = "";
            public string DateText { get; init; } = "";
            public string Owner { get; init; } = "";
            public StoreDeployment? Store { get; init; }
        }

        private void PopulateNeedsAttentionList(WeeklyProgressReport report)
        {
            if (HomeNeedsAttentionGrid == null) return;

            var blockedItems = new List<NeedsAttentionItem>();
            var blockedStores = _allStores
                .Where(s =>
                    (s.WeeklyStatus != null && s.WeeklyStatus.Contains("Blocked", StringComparison.OrdinalIgnoreCase)) ||
                    (s.OverallHealth != null && (s.OverallHealth.Equals("At Risk", StringComparison.OrdinalIgnoreCase) || s.OverallHealth.Equals("Critical Blocker", StringComparison.OrdinalIgnoreCase))) ||
                    (s.OperationalStatus != null && (s.OperationalStatus.Contains("Blocked", StringComparison.OrdinalIgnoreCase) || s.OperationalStatus.Contains("Hold", StringComparison.OrdinalIgnoreCase))))
                .ToList();

            foreach (var store in blockedStores)
            {
                blockedItems.Add(new NeedsAttentionItem
                {
                    StoreNumber = store.StoreNumber,
                    StoreName = store.StoreName,
                    StatusText = store.OverallHealth ?? store.OperationalStatus ?? "Blocked",
                    Stage = store.OperationalStatus ?? "",
                    Detail = string.IsNullOrWhiteSpace(store.TechnicalSummaryNote) ? $"{store.MallName} — {store.OperationalStatus}" : store.TechnicalSummaryNote,
                    Store = store
                });
            }

            bool uniformReason = blockedItems.Count > 0 && blockedItems.Select(b => b.Detail).Distinct().Count() == 1;
            HomeNeedsAttentionGrid.ItemsSource = blockedItems;
            HomeNeedsAttentionGrid.Visibility = blockedItems.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
            if (NeedsAttentionDetailColumn != null)
            {
                NeedsAttentionDetailColumn.Visibility = uniformReason ? Visibility.Collapsed : Visibility.Visible;
            }
            if (NeedsAttentionSummaryText != null)
            {
                if (blockedItems.Count == 0)
                {
                    NeedsAttentionSummaryText.Text = "No blocked stores";
                }
                else if (uniformReason)
                {
                    NeedsAttentionSummaryText.Text = $"{blockedItems.Count} stores blocked, waiting on landlord or union permit";
                }
                else
                {
                    NeedsAttentionSummaryText.Text = $"{blockedItems.Count} stores blocked";
                }
            }

            var openItems = new List<NeedsAttentionItem>();
            foreach (var act in report.WeekActivities.Where(a => !a.IsCompleted))
            {
                if (openItems.Count >= 6) break;
                var store = _allStores.FirstOrDefault(s => s.StoreNumber == act.StoreNumber);
                openItems.Add(new NeedsAttentionItem
                {
                    StoreNumber = act.StoreNumber,
                    StoreName = act.StoreName,
                    StatusText = act.ActivityType,
                    Stage = store?.OperationalStatus ?? act.Status,
                    Detail = $"{act.DateDisplay} • {act.TechnicianOrVendor} — {act.Notes}",
                    DateText = act.ShortDateDisplay,
                    Owner = act.TechnicianOrVendor,
                    Store = store
                });
            }

            if (HomeOpenFieldWorkGrid != null) HomeOpenFieldWorkGrid.ItemsSource = openItems;
            if (OpenFieldWorkSection != null) OpenFieldWorkSection.Visibility = openItems.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
            if (NeedsAttentionEmptyText != null)
            {
                NeedsAttentionEmptyText.Visibility = (blockedItems.Count == 0 && openItems.Count == 0) ? Visibility.Visible : Visibility.Collapsed;
            }
        }

        private void ApplyFilters()
        {
            if (StoresDataGrid == null) return;

            var filtered = _allStores.AsEnumerable();

            if (_countryFilter != "ALL")
            {
                filtered = filtered.Where(s => s.CountryCode == _countryFilter);
            }

            if (_bannerFilter != "ALL")
            {
                filtered = filtered.Where(s => s.BannerCode == _bannerFilter);
            }

            if (!string.IsNullOrEmpty(_selectedSliceFilter))
            {
                if (_selectedSliceFilter.Contains("Blocked", StringComparison.OrdinalIgnoreCase) ||
                    _selectedSliceFilter.Contains("Jeopardy", StringComparison.OrdinalIgnoreCase) ||
                    _selectedSliceFilter.Contains("Exception", StringComparison.OrdinalIgnoreCase))
                {
                    filtered = filtered.Where(s =>
                        (s.WeeklyStatus != null && s.WeeklyStatus.Contains("Blocked", StringComparison.OrdinalIgnoreCase)) ||
                        (s.OverallHealth != null && (s.OverallHealth.Equals("At Risk", StringComparison.OrdinalIgnoreCase) || s.OverallHealth.Equals("Critical Blocker", StringComparison.OrdinalIgnoreCase))) ||
                        (s.OperationalStatus != null && (s.OperationalStatus.Contains("Blocked", StringComparison.OrdinalIgnoreCase) || s.OperationalStatus.Contains("Hold", StringComparison.OrdinalIgnoreCase))));
                }
                else if (_selectedSliceFilter.Equals("Certified", StringComparison.OrdinalIgnoreCase) ||
                         _selectedSliceFilter.Equals("Completed", StringComparison.OrdinalIgnoreCase))
                {
                    filtered = filtered.Where(s =>
                        (s.WeeklyStatus != null && (s.WeeklyStatus.Equals("Completed", StringComparison.OrdinalIgnoreCase) || s.WeeklyStatus.Equals("Certified", StringComparison.OrdinalIgnoreCase))) ||
                        (s.OperationalStatus != null && (s.OperationalStatus.Equals("Grand Open", StringComparison.OrdinalIgnoreCase) || s.OperationalStatus.Equals("Open", StringComparison.OrdinalIgnoreCase))));
                }
                else if (_selectedSliceFilter.Equals("In Progress", StringComparison.OrdinalIgnoreCase))
                {
                    // Same definition as the Overview KPI: not live, not blocked, not merely scheduled.
                    filtered = filtered.Where(s =>
                    {
                        bool atRisk = s.OverallHealth == "At Risk" || s.OverallHealth == "Critical Blocker";
                        bool live = (s.WeeklyStatus == "Completed & Certified" || s.OperationalStatus == "Open" || s.OperationalStatus == "Grand Open") && !atRisk;
                        bool blocked = s.WeeklyStatus == "Blocked / In Jeopardy" || atRisk;
                        bool scheduled = s.WeeklyStatus == "Scheduled / Pending" || s.OperationalStatus == "Site Survey";
                        return !live && !blocked && !scheduled;
                    });
                }
                else
                {
                    filtered = filtered.Where(s => string.Equals(s.WeeklyStatus, _selectedSliceFilter, StringComparison.OrdinalIgnoreCase));
                }
            }

            if (!string.IsNullOrWhiteSpace(_searchQuery))
            {
                string q = _searchQuery.ToLowerInvariant().Trim();
                filtered = filtered.Where(s =>
                {
                    return _searchFieldFilter switch
                    {
                        "MALL" => s.MallName.ToLowerInvariant().Contains(q),
                        "ADDRESS" => s.Address.ToLowerInvariant().Contains(q) || s.FullAddress.ToLowerInvariant().Contains(q),
                        "CITY" => s.City.ToLowerInvariant().Contains(q) || s.StateProvince.ToLowerInvariant().Contains(q),
                        "STORE_NO" => s.StoreNumber.ToLowerInvariant().Contains(q),
                        "PHONE" => (s.PhoneNumber != null && s.PhoneNumber.ToLowerInvariant().Contains(q)) ||
                                   (s.PrimaryContactName != null && s.PrimaryContactName.ToLowerInvariant().Contains(q)) ||
                                   (s.PrimaryContactPhone != null && s.PrimaryContactPhone.ToLowerInvariant().Contains(q)),
                        _ => s.StoreNumber.ToLowerInvariant().Contains(q) ||
                             s.StoreName.ToLowerInvariant().Contains(q) ||
                             s.MallName.ToLowerInvariant().Contains(q) ||
                             s.Address.ToLowerInvariant().Contains(q) ||
                             s.City.ToLowerInvariant().Contains(q) ||
                             s.StateProvince.ToLowerInvariant().Contains(q) ||
                             (s.PhoneNumber != null && s.PhoneNumber.ToLowerInvariant().Contains(q)) ||
                             (s.PrimaryContactName != null && s.PrimaryContactName.ToLowerInvariant().Contains(q)) ||
                             s.BannerName.ToLowerInvariant().Contains(q) ||
                             s.BannerCode.ToLowerInvariant().Contains(q) ||
                             s.OperationalStatus.ToLowerInvariant().Contains(q)
                    };
                });
            }

            var list = filtered.ToList();
            StoresDataGrid.ItemsSource = list;
            if (StoreCountText != null)
            {
                StoreCountText.Text = list.Count == _allStores.Count
                    ? $"{list.Count} stores"
                    : $"{list.Count} of {_allStores.Count} stores";
            }

            if (CoEditColumn != null)
            {
                CoEditColumn.Visibility = _allStores.Any(s => s.HasCollaborator) ? Visibility.Visible : Visibility.Collapsed;
            }

            if (StoresDataGrid.SelectedItem == null && list.Count > 0)
            {
                StoresDataGrid.SelectedItem = list[0];
            }
        }

        private void NavHomeButton_Click(object sender, RoutedEventArgs e)
        {
            NavigateToTab(NavigationTab.Home);
        }

        private void NavStoresButton_Click(object sender, RoutedEventArgs e)
        {
            NavigateToTab(NavigationTab.Stores);
        }

        private void PopulateFiscalWeekComboBox()
        {
            if (FiscalWeekComboBox == null) return;
            FiscalWeekComboBox.Items.Clear();

            for (int w = 1; w <= 52; w++)
            {
                var (start, end) = DatabaseService.GetDateRangeForFiscalWeek(w);
                string rangeText = start.Month == end.Month
                    ? $"{start:MMM dd}–{end:dd}"
                    : $"{start:MMM dd}–{end:MMM dd}";
                var item = new ComboBoxItem
                {
                    Content = $"Week {w} · {rangeText}",
                    Tag = w.ToString(),
                    FontFamily = (FontFamily)FindResource("SansFont"),
                    FontSize = 13
                };
                FiscalWeekComboBox.Items.Add(item);
            }
        }

        private void UpdateWeekButtonsVisualState()
        {
            if (FiscalWeekComboBox == null) return;
            _isUpdatingWeekSelector = true;
            try
            {
                foreach (var item in FiscalWeekComboBox.Items)
                {
                    if (item is ComboBoxItem cbi && cbi.Tag?.ToString() == _currentWeek.ToString())
                    {
                        if (FiscalWeekComboBox.SelectedItem != cbi)
                        {
                            FiscalWeekComboBox.SelectedItem = cbi;
                        }
                        cbi.BringIntoView();
                        break;
                    }
                }
            }
            finally
            {
                _isUpdatingWeekSelector = false;
            }
        }

        private void SelectWeek(int week)
        {
            _currentWeek = Math.Clamp(week, 1, 52);
            UpdateWeekButtonsVisualState();
            if (_isInitialized)
            {
                LoadWeeklyProgressReport();
            }
        }

        public void SelectFiscalWeek(int week)
        {
            SelectWeek(week);
        }

        private void FiscalWeekComboBox_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (!_isInitialized || _isUpdatingWeekSelector) return;
            if (FiscalWeekComboBox?.SelectedItem is ComboBoxItem item && int.TryParse(item.Tag?.ToString(), out int week))
            {
                if (week != _currentWeek)
                {
                    SelectWeek(week);
                }
            }
        }

        private void PopOutCurrentView_Click(object sender, RoutedEventArgs e)
        {
            if (_activeTab == NavigationTab.Calendar)
            {
                EmbeddedCalendarControl?.PopOut();
            }
            else if (_activeTab == NavigationTab.Compliance)
            {
                EmbeddedMallRulesControl?.PopOut();
            }
            else
            {
                MessageBox.Show("Pop out is available for 4-5-4 Calendar and Landlord Compliance.", "Pop Out", MessageBoxButton.OK, MessageBoxImage.Information);
            }
        }

        private void ToggleStoreColumn_Click(object sender, RoutedEventArgs e)
        {
            if (RegionColumn != null && ShowRegionColumnMenuItem != null)
            {
                RegionColumn.Visibility = ShowRegionColumnMenuItem.IsChecked ? Visibility.Visible : Visibility.Collapsed;
            }
            if (BannerColumn != null && ShowBannerColumnMenuItem != null)
            {
                BannerColumn.Visibility = ShowBannerColumnMenuItem.IsChecked ? Visibility.Visible : Visibility.Collapsed;
            }
            if (MallColumn != null && ShowMallColumnMenuItem != null)
            {
                MallColumn.Visibility = ShowMallColumnMenuItem.IsChecked ? Visibility.Visible : Visibility.Collapsed;
            }
            if (StoresDataGrid != null)
            {
                bool anyExtra = (RegionColumn?.Visibility == Visibility.Visible) ||
                                (BannerColumn?.Visibility == Visibility.Visible) ||
                                (MallColumn?.Visibility == Visibility.Visible);
                StoresDataGrid.HorizontalScrollBarVisibility = anyExtra ? ScrollBarVisibility.Auto : ScrollBarVisibility.Disabled;
            }
        }

        private void ToolsMenuButton_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.ContextMenu != null)
            {
                btn.ContextMenu.PlacementTarget = btn;
                btn.ContextMenu.Placement = System.Windows.Controls.Primitives.PlacementMode.Bottom;
                btn.ContextMenu.IsOpen = true;
            }
        }

        private void PrevWeekButton_Click(object sender, RoutedEventArgs e)
        {
            SelectWeek(_currentWeek - 1);
        }

        private void NextWeekButton_Click(object sender, RoutedEventArgs e)
        {
            SelectWeek(_currentWeek + 1);
        }

        private void WeekQuickButton_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.Tag is string tagStr && int.TryParse(tagStr, out int wk))
            {
                SelectWeek(wk);
            }
        }

        private void TrendWeekBar_Click(object sender, RoutedEventArgs e)
        {
            if (sender is FrameworkElement el && el.DataContext is WeekProgressionPoint pt)
            {
                SelectWeek(pt.FiscalWeek);
            }
        }

        private void SearchBox_TextChanged(object sender, TextChangedEventArgs e)
        {
            if (!IsLoaded || SearchBox == null) return;
            _searchQuery = SearchBox.Text;
            ApplyFilters();
        }

        private void GlobalSearchBox_TextChanged(object sender, TextChangedEventArgs e)
        {
            if (!IsLoaded || GlobalSearchBox == null || SearchBox == null) return;
            string text = GlobalSearchBox.Text;
            if (!string.IsNullOrWhiteSpace(text) && _activeTab != NavigationTab.Stores)
            {
                NavigateToTab(NavigationTab.Stores);
            }
            if (SearchBox.Text != text) SearchBox.Text = text; // triggers SearchBox_TextChanged -> ApplyFilters
        }

        private void GlobalSearchBox_KeyDown(object sender, KeyEventArgs e)
        {
            if (e.Key == Key.Enter)
            {
                e.Handled = true;
                NavigateToTab(NavigationTab.Stores);
                if (StoresDataGrid != null && StoresDataGrid.Items.Count > 0)
                {
                    StoresDataGrid.SelectedIndex = 0;
                    StoresDataGrid.ScrollIntoView(StoresDataGrid.SelectedItem);
                }
            }
            else if (e.Key == Key.Escape && GlobalSearchBox != null)
            {
                e.Handled = true;
                GlobalSearchBox.Text = string.Empty;
            }
        }

        private void ClearSliceFilter_Click(object sender, RoutedEventArgs e)
        {
            _selectedSliceFilter = null;
            if (FilterActiveNotice != null) FilterActiveNotice.Visibility = Visibility.Collapsed;
            ApplyFilters();
        }

        private void SearchFieldCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (SearchFieldCombo?.SelectedItem is ComboBoxItem item && item.Tag is string tag)
            {
                _searchFieldFilter = tag;
                if (IsLoaded) ApplyFilters();
            }
        }

        private void CountryFilterCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (CountryFilterCombo?.SelectedItem is ComboBoxItem item && item.Tag is string tag)
            {
                _countryFilter = tag;
                if (IsLoaded) ApplyFilters();
            }
        }

        private void BannerFilterCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (BannerFilterCombo?.SelectedItem is ComboBoxItem item && item.Tag is string tag)
            {
                _bannerFilter = tag;
                if (IsLoaded) ApplyFilters();
            }
        }

        private void HomeNeedsAttentionGrid_MouseDoubleClick(object sender, MouseButtonEventArgs e)
        {
            if (HomeNeedsAttentionGrid?.SelectedItem is NeedsAttentionItem item && item.Store != null)
            {
                OpenStoreDetailDialog(item.Store);
            }
        }

        private void HomeNeedsAttentionGrid_PreviewKeyDown(object sender, KeyEventArgs e)
        {
            if (e.Key == Key.Enter && HomeNeedsAttentionGrid?.SelectedItem is NeedsAttentionItem item && item.Store != null)
            {
                e.Handled = true;
                OpenStoreDetailDialog(item.Store);
            }
        }

        private void HomeOpenFieldWorkGrid_MouseDoubleClick(object sender, MouseButtonEventArgs e)
        {
            if (HomeOpenFieldWorkGrid?.SelectedItem is NeedsAttentionItem item && item.Store != null)
            {
                OpenStoreDetailDialog(item.Store);
            }
        }

        private void HomeOpenFieldWorkGrid_PreviewKeyDown(object sender, KeyEventArgs e)
        {
            if (e.Key == Key.Enter && HomeOpenFieldWorkGrid?.SelectedItem is NeedsAttentionItem item && item.Store != null)
            {
                e.Handled = true;
                OpenStoreDetailDialog(item.Store);
            }
        }

        private void InspectorMallRules_Click(object sender, RoutedEventArgs e)
        {
            if (StoresDataGrid?.SelectedItem is StoreDeployment store && !string.IsNullOrEmpty(store.Mall?.MallCode))
            {
                OpenLandlordComplianceWindow(store.Mall.MallCode);
            }
            else
            {
                OpenLandlordComplianceWindow();
            }
        }

        private void InspectorCabling_Click(object sender, RoutedEventArgs e)
        {
            if (StoresDataGrid?.SelectedItem is StoreDeployment store)
            {
                OpenStoreDetailDialog(store, 2);
            }
            else
            {
                MessageBox.Show("Please select a store from the table to view its cabling specifications.", "Select Store", MessageBoxButton.OK, MessageBoxImage.Information);
            }
        }

        private void InspectorCircuits_Click(object sender, RoutedEventArgs e)
        {
            if (StoresDataGrid?.SelectedItem is StoreDeployment store)
            {
                OpenStoreDetailDialog(store, 3);
            }
            else
            {
                MessageBox.Show("Please select a store from the table to view its circuit specifications.", "Select Store", MessageBoxButton.OK, MessageBoxImage.Information);
            }
        }

        private void InspectorPoles_Click(object sender, RoutedEventArgs e)
        {
            if (StoresDataGrid?.SelectedItem is StoreDeployment store)
            {
                OpenStoreDetailDialog(store, 1);
            }
            else
            {
                MessageBox.Show("Please select a store from the table to view its power pole specifications.", "Select Store", MessageBoxButton.OK, MessageBoxImage.Information);
            }
        }

        private void SidebarToggle_Click(object sender, RoutedEventArgs e)
        {
            bool show = SidebarPanel.Visibility != Visibility.Visible;
            SidebarPanel.Visibility = show ? Visibility.Visible : Visibility.Collapsed;
            SidebarColumn.Width = show ? new GridLength(260) : new GridLength(0);
        }

        private void InspectorToggle_Click(object sender, RoutedEventArgs e)
        {
            bool show = InspectorPanel.Visibility != Visibility.Visible;
            InspectorPanel.Visibility = show ? Visibility.Visible : Visibility.Collapsed;
            InspectorColumn.Width = show ? new GridLength(350) : new GridLength(0);
            InspectorGapColumn.Width = show ? new GridLength(10) : new GridLength(0);
        }

        private void StoresDataGrid_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (StoresDataGrid?.SelectedItem is StoreDeployment store)
            {
                InspectorStoreTitle.Text = $"Store {store.StoreNumber} — {store.StoreName}";
                InspectorStoreSubtitle.Text = $"{store.BannerName} ({store.BannerCode}) • {store.City}, {store.StateProvince} ({store.CountryCode})";
                InspectorMallText.Text = store.MallName;
                if (InspectorStageText != null) InspectorStageText.Text = string.IsNullOrWhiteSpace(store.OperationalStatus) ? "No stage" : store.OperationalStatus;
                if (InspectorHealthText != null) InspectorHealthText.Text = string.IsNullOrWhiteSpace(store.OverallHealth) ? "No health" : store.OverallHealth;
                InspectorAddressText.Text = store.FullAddress;
                InspectorDeliveryText.Text = store.DeliveryOptionDisplay;
                InspectorSurveyText.Text = store.SiteSurveyStatus;
                InspectorPolesText.Text = $"{store.PowerPoleCondition} ({store.PowerPolesCount} poles)";
                InspectorCablingText.Text = $"{store.CablingCat6Drops} drops • {store.PatchPanelType}";
                InspectorCircuitsText.Text = $"{store.PrimaryCircuitVendor} ({store.PrimaryCircuitStatus})";
                InspectorSummaryNoteText.Text = string.IsNullOrWhiteSpace(store.TechnicalSummaryNote)
                    ? "No field summary recorded."
                    : store.TechnicalSummaryNote;

                if (SelectionStatusText != null)
                {
                    SelectionStatusText.Text = $"Store #{store.StoreNumber} ({store.StoreName}) — {store.OperationalStatus} | {store.OverallHealth}";
                }
            }
        }

        private void InspectSelectedButton_Click(object sender, RoutedEventArgs e)
        {
            OpenSelectedStore();
        }

        private void RowOpenSpecsButton_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.Tag is StoreDeployment store)
            {
                OpenStoreDetailDialog(store);
            }
        }

        private void Grid_BeginningEdit(object sender, DataGridBeginningEditEventArgs e)
        {
            if (SaveAllButton != null)
            {
                SaveAllButton.Visibility = Visibility.Visible;
            }
            _cellOriginalValue = string.Empty;
            if (e.Column.GetCellContent(e.Row) is TextBlock tb)
            {
                _cellOriginalValue = tb.Text ?? string.Empty;
            }
            else if (e.Column.GetCellContent(e.Row) is CheckBox cb)
            {
                _cellOriginalValue = (cb.IsChecked ?? false).ToString();
            }
        }

        private void StoreGrid_CellEditEnding(object sender, DataGridCellEditEndingEventArgs e)
        {
            if (e.EditAction == DataGridEditAction.Commit && e.Row.Item is StoreDeployment store)
            {
                string colHeader = e.Column.Header?.ToString() ?? "Field";
                string prevVal = _cellOriginalValue;
                string newVal = (e.EditingElement as TextBox)?.Text ?? (e.EditingElement as CheckBox)?.IsChecked?.ToString() ?? prevVal;

                _ = Dispatcher.BeginInvoke(new Action(async () =>
                {
                    await _databaseService.SaveStoreAsync(store);
                    if (store.Mall != null)
                        await _databaseService.SaveMallAsync(store.Mall);

                    if (!string.Equals(prevVal, newVal, StringComparison.Ordinal))
                    {
                        AuditHistoryService.RecordChange(
                            "Inline Grid Edit",
                            $"Store #{store.StoreNumber} — {store.StoreName}",
                            colHeader,
                            prevVal,
                            newVal,
                            $"Edited {colHeader} on Store #{store.StoreNumber} ({store.StoreName}): '{prevVal}' → '{newVal}'",
                            store.StoreNumber);
                    }

                    DbStatusText.Text = $"✓ Saved {colHeader} edit for Store #{store.StoreNumber} ({store.StoreName}) at {DateTime.Now:HH:mm:ss}";
                    LoadWeeklyProgressReport();
                    StoresDataGrid_SelectionChanged(StoresDataGrid, null!);
                }), System.Windows.Threading.DispatcherPriority.Background);
            }
        }

        private void ActivityGrid_CellEditEnding(object sender, DataGridCellEditEndingEventArgs e)
        {
            if (e.EditAction == DataGridEditAction.Commit && e.Row.Item is CalendarWorkItem item)
            {
                string colHeader = e.Column.Header?.ToString() ?? "Schedule Field";
                string prevVal = _cellOriginalValue;
                string newVal = (e.EditingElement as TextBox)?.Text ?? prevVal;

                _ = Dispatcher.BeginInvoke(new Action(async () =>
                {
                    await _databaseService.SaveCalendarWorkItemAsync(item);

                    if (!string.Equals(prevVal, newVal, StringComparison.Ordinal))
                    {
                        AuditHistoryService.RecordChange(
                            "Daily Schedule",
                            $"{item.DateDisplay} — Store #{item.StoreNumber}",
                            $"{item.ActivityType} ({colHeader})",
                            prevVal,
                            newVal,
                            $"Updated {colHeader} on {item.ActivityType} for Store #{item.StoreNumber}: '{prevVal}' → '{newVal}'",
                            item.StoreNumber);
                    }

                    DbStatusText.Text = $"✓ Saved schedule update for Store #{item.StoreNumber} ({item.ActivityType}) at {DateTime.Now:HH:mm:ss}";
                    LoadWeeklyProgressReport();
                }), System.Windows.Threading.DispatcherPriority.Background);
            }
        }

        private async void SaveAllChangesButton_Click(object sender, RoutedEventArgs e)
        {
            try
            {
                StoresDataGrid?.CommitEdit(DataGridEditingUnit.Row, true);
                HomeWeekActivitiesList?.CommitEdit(DataGridEditingUnit.Row, true);

                foreach (var store in _allStores)
                {
                    await _databaseService.SaveStoreAsync(store);
                    if (store.Mall != null)
                    {
                        await _databaseService.SaveMallAsync(store.Mall);
                    }
                }

                foreach (var item in _allWorkItems)
                {
                    await _databaseService.SaveCalendarWorkItemAsync(item);
                }

                AuditHistoryService.RecordChange(
                    "System Save",
                    $"All Project Records ({_allStores.Count} Stores, {_allWorkItems.Count} Work Orders)",
                    "Manual Save Checkpoint",
                    "Session State",
                    $"Committed at {DateTime.Now:HH:mm:ss}",
                    $"Operator manually saved all {_allStores.Count} store records, landlord rules, and {_allWorkItems.Count} calendar work orders.");

                LoadWeeklyProgressReport();
                ApplyFilters();
                if (SaveAllButton != null)
                {
                    SaveAllButton.Visibility = Visibility.Collapsed;
                }
                if (LastSaveStatusText != null)
                {
                    LastSaveStatusText.Text = $"Saved {DateTime.Now:HH:mm}";
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Error saving changes: {ex.Message}", "Save Error", MessageBoxButton.OK, MessageBoxImage.Warning);
            }
        }

        private void OpenHistoryButton_Click(object sender, RoutedEventArgs e)
        {
            var historyWin = new ActivityHistoryWindow { Owner = this };
            historyWin.ShowDialog();
        }

        private void StoresDataGrid_MouseDoubleClick(object sender, MouseButtonEventArgs e)
        {
            OpenSelectedStore();
        }

        private void OpenSelectedStore()
        {
            if (StoresDataGrid.SelectedItem is StoreDeployment selectedStore)
            {
                OpenStoreDetailDialog(selectedStore);
            }
            else
            {
                MessageBox.Show("Please select a store from the table to view its specifications.", "Select Store",
                    MessageBoxButton.OK, MessageBoxImage.Information);
            }
        }

        private async void OpenStoreDetailDialog(StoreDeployment selectedStore, int initialTabIndex = 0)
        {
            var detailWindow = new StoreDetailWindow(selectedStore, _currentUser, initialTabIndex) { Owner = this };
            detailWindow.ShowDialog();
            _allWorkItems = await _databaseService.LoadCalendarWorkItemsAsync(_allStores);
            LoadWeeklyProgressReport();
            ApplyFilters();
        }

        private void FiscalCalendarButton_Click(object sender, RoutedEventArgs e)
        {
            NavigateToTab(NavigationTab.Calendar);
        }

        private void MallRulesButton_Click(object sender, RoutedEventArgs e)
        {
            OpenLandlordComplianceWindow();
        }

        private void KpiCardReadiness_Click(object sender, MouseButtonEventArgs e)
        {
            _selectedSliceFilter = "Certified";
            if (FilterActiveNotice != null)
            {
                FilterActiveNotice.Text = "Filter: Certified / Open Stores";
                FilterActiveNotice.Visibility = Visibility.Visible;
            }
            NavigateToTab(NavigationTab.Stores);
            ApplyFilters();
        }

        private void KpiCardFieldWork_Click(object sender, MouseButtonEventArgs e)
        {
            NavigateToTab(NavigationTab.Calendar);
        }

        private void KpiCardFleetStatus_Click(object sender, MouseButtonEventArgs e)
        {
            _selectedSliceFilter = "In Progress";
            if (FilterActiveNotice != null)
            {
                FilterActiveNotice.Text = "Filter: In Progress";
                FilterActiveNotice.Visibility = Visibility.Visible;
            }
            NavigateToTab(NavigationTab.Stores);
            ApplyFilters();
        }

        private void KpiCardBlockers_Click(object sender, MouseButtonEventArgs e)
        {
            _selectedSliceFilter = "Blocked / In Jeopardy";
            if (FilterActiveNotice != null)
            {
                FilterActiveNotice.Text = "Filter: Exceptions & Blockers";
                FilterActiveNotice.Visibility = Visibility.Visible;
            }
            NavigateToTab(NavigationTab.Stores);
            ApplyFilters();
        }

        private async void ImportRosterButton_Click(object sender, RoutedEventArgs e)
        {
            if (!_currentUser.CanImportRoster)
            {
                MessageBox.Show("Your current role does not have permission to import store rosters.", "Access Denied",
                    MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }

            var importWindow = new RosterImportWindow { Owner = this };
            importWindow.ShowDialog();
            if (importWindow.DidImport)
            {
                await LoadStoresDataAsync();
            }
        }

        private async void AddNewStoreButton_Click(object sender, RoutedEventArgs e)
        {
            try
            {
                var addStoreWin = new AddStoreWindow(_databaseService, isDummyMode: false) { Owner = this };
                bool? result = addStoreWin.ShowDialog();
                if (result == true && addStoreWin.CreatedStore != null)
                {
                    var created = addStoreWin.CreatedStore;
                    await LoadStoresDataAsync();

                    // Automatically select the newly created store
                    var found = _allStores.FirstOrDefault(s => s.StoreNumber == created.StoreNumber) ?? created;
                    if (StoresDataGrid != null)
                    {
                        StoresDataGrid.SelectedItem = found;
                        StoresDataGrid.ScrollIntoView(found);
                    }

                    DbStatusText.Text = $"✓ Successfully added new Store #{created.StoreNumber} ({created.StoreName}) to fleet.";
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Failed to open Add Store dialog: {ex.Message}", "Add Store Error", MessageBoxButton.OK, MessageBoxImage.Error);
            }
        }

        private async void ReconnectButton_Click(object sender, RoutedEventArgs e)
        {
            await LoadStoresDataAsync();
        }

        private void SignOutButton_Click(object sender, RoutedEventArgs e)
        {
            AuthService.Logout();
            var loginWindow = new LoginWindow();
            Application.Current.MainWindow = loginWindow;
            loginWindow.Show();
            Close();
        }
    }
}
