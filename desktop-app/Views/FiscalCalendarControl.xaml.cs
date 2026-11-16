using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using YMInc.StoreDeploymentApp.Models;
using YMInc.StoreDeploymentApp.Services;

namespace YMInc.StoreDeploymentApp.Views
{
    public partial class FiscalCalendarControl : UserControl
    {
        private readonly DatabaseService _databaseService = new();
        private List<FiscalCalendarDay> _allDays = new();
        private List<StoreDeployment> _allStores = new();
        private List<CalendarWorkItem> _allWorkItems = new();
        private FiscalCalendarDay? _selectedDay;

        private int _selectedFiscalWeek = 41;
        private string _yearFilter = "2026";
        private string _quarterFilter = "ALL";
        private string _monthFilter = "ALL";
        private bool _holidaysOnly = false;
        private bool _focusSelectedWeekOnly = true;
        private bool _onlyActiveDays = false;
        private string _searchQuery = string.Empty;
        private bool _isUpdatingWeekSelector = false;

        public FiscalCalendarControl()
        {
            InitializeComponent();
            PopulateFiscalWeekComboBox();
            UpdateWeekButtonsVisualState();
            ThemeService.ThemeChanged += OnThemeChanged;
            Loaded += FiscalCalendarControl_Loaded;
        }

        public async void SyncWeek(int week)
        {
            _selectedFiscalWeek = Math.Clamp(week, 1, 52);
            if (_allDays == null || _allDays.Count == 0)
            {
                await ReloadAllCalendarDataAsync();
            }
            UpdateWeekButtonsVisualState();
            UpdateSelectedWeekProgressionBanner();
            ApplyFilters(_selectedDay?.DateDisplay);
        }

        private void OnThemeChanged(object? sender, EventArgs e)
        {
            Dispatcher.BeginInvoke(new Action(() =>
            {
                UpdateWeekButtonsVisualState();
                UpdateSelectedWeekProgressionBanner();
                foreach (var d in _allDays)
                {
                    d.NotifyThemeOrStateChanged();
                }
                ApplyFilters(_selectedDay?.DateDisplay);
            }));
        }

        private async void FiscalCalendarControl_Loaded(object sender, RoutedEventArgs e)
        {
            await ReloadAllCalendarDataAsync();
        }

        public async Task ReloadAllCalendarDataAsync(string? preserveSelectedDateIso = null)
        {
            RecordCountText.Text = "Loading...";
            _allStores = await _databaseService.LoadStoresAsync();
            _allWorkItems = await _databaseService.LoadCalendarWorkItemsAsync();
            _allDays = await _databaseService.LoadFiscalCalendarAsync();

            PopulateStoreCombo();
            UpdateSelectedWeekProgressionBanner();
            ApplyFilters(preserveSelectedDateIso);
        }

        private void PopulateStoreCombo()
        {
            int previousIndex = NewActivityStoreCombo.SelectedIndex;
            NewActivityStoreCombo.Items.Clear();

            foreach (var store in _allStores.OrderBy(s => s.StoreNumber))
            {
                NewActivityStoreCombo.Items.Add(new ComboBoxItem
                {
                    Content = $"{store.StoreNumber} · {store.StoreName}",
                    Tag = store
                });
            }

            NewActivityStoreCombo.Items.Add(new ComboBoxItem
            {
                Content = "FLEET — Multi-Store / Regional Wave",
                Tag = null
            });

            if (NewActivityStoreCombo.Items.Count > 0)
            {
                NewActivityStoreCombo.SelectedIndex = previousIndex >= 0 && previousIndex < NewActivityStoreCombo.Items.Count
                    ? previousIndex
                    : 0;
            }
        }

        private void PopulateFiscalWeekComboBox()
        {
            if (CalFiscalWeekComboBox == null) return;
            CalFiscalWeekComboBox.Items.Clear();

            for (int w = 1; w <= 52; w++)
            {
                var (start, end) = DatabaseService.GetDateRangeForFiscalWeek(w);
                var item = new ComboBoxItem
                {
                    Content = $"WK {w:D2} ({start:MMM dd} – {end:MMM dd})",
                    Tag = w.ToString(),
                    FontFamily = (FontFamily)FindResource("MonoFont"),
                    FontSize = 11
                };
                CalFiscalWeekComboBox.Items.Add(item);
            }
        }

        private void UpdateWeekButtonsVisualState()
        {
            if (CalFiscalWeekComboBox == null) return;
            _isUpdatingWeekSelector = true;
            try
            {
                foreach (ComboBoxItem item in CalFiscalWeekComboBox.Items)
                {
                    if (item.Tag?.ToString() == _selectedFiscalWeek.ToString())
                    {
                        CalFiscalWeekComboBox.SelectedItem = item;
                        break;
                    }
                }
            }
            finally
            {
                _isUpdatingWeekSelector = false;
            }
        }

        private void CalFiscalWeekComboBox_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (_isUpdatingWeekSelector) return;
            if (CalFiscalWeekComboBox.SelectedItem is ComboBoxItem item && int.TryParse(item.Tag?.ToString(), out int week))
            {
                _selectedFiscalWeek = week;
                UpdateSelectedWeekProgressionBanner();
                ApplyFilters(_selectedDay?.DateDisplay);
            }
        }

        private void PrevWeekButton_Click(object sender, RoutedEventArgs e)
        {
            if (_selectedFiscalWeek > 1)
            {
                _selectedFiscalWeek--;
                UpdateWeekButtonsVisualState();
                UpdateSelectedWeekProgressionBanner();
                ApplyFilters(_selectedDay?.DateDisplay);
            }
        }

        private void NextWeekButton_Click(object sender, RoutedEventArgs e)
        {
            if (_selectedFiscalWeek < 52)
            {
                _selectedFiscalWeek++;
                UpdateWeekButtonsVisualState();
                UpdateSelectedWeekProgressionBanner();
                ApplyFilters(_selectedDay?.DateDisplay);
            }
        }

        private void Filter_Changed(object sender, RoutedEventArgs e)
        {
            if (!IsLoaded) return;

            if (YearFilterCombo?.SelectedItem is ComboBoxItem yItem)
                _yearFilter = yItem.Tag?.ToString() ?? "ALL";

            if (QuarterFilterCombo?.SelectedItem is ComboBoxItem qItem)
                _quarterFilter = qItem.Tag?.ToString() ?? "ALL";

            if (MonthFilterCombo?.SelectedItem is ComboBoxItem mItem)
                _monthFilter = mItem.Tag?.ToString() ?? "ALL";

            _holidaysOnly = HolidaysOnlyCheckBox?.IsChecked ?? false;
            _focusSelectedWeekOnly = FocusSelectedWeekCheckBox?.IsChecked ?? false;
            _onlyActiveDays = OnlyActiveDaysCheckBox?.IsChecked ?? false;

            ApplyFilters(_selectedDay?.DateDisplay);
        }

        private void SearchBox_TextChanged(object sender, TextChangedEventArgs e)
        {
            if (!IsLoaded) return;
            _searchQuery = SearchBox.Text.Trim().ToLowerInvariant();
            ApplyFilters(_selectedDay?.DateDisplay);
        }

        private void ApplyFilters(string? preserveSelectedDateIso = null)
        {
            if (_allDays == null || _allDays.Count == 0) return;

            // Associate work items with days
            var workItemLookup = _allWorkItems.ToLookup(w => w.DateIso);
            foreach (var day in _allDays)
            {
                day.WorkItems.Clear();
                if (workItemLookup.Contains(day.DateDisplay))
                {
                    day.WorkItems.AddRange(workItemLookup[day.DateDisplay]);
                }
                day.NotifyThemeOrStateChanged();
            }

            var filtered = _allDays.AsEnumerable();

            if (_yearFilter != "ALL" && int.TryParse(_yearFilter, out int y))
                filtered = filtered.Where(d => d.FiscalYear == y);

            if (_focusSelectedWeekOnly)
            {
                filtered = filtered.Where(d => d.FiscalWeek == _selectedFiscalWeek);
            }
            else
            {
                if (_quarterFilter != "ALL" && int.TryParse(_quarterFilter, out int q))
                    filtered = filtered.Where(d => d.FiscalQuarter == q);

                if (_monthFilter != "ALL")
                    filtered = filtered.Where(d => d.FiscalMonthName.Equals(_monthFilter, StringComparison.OrdinalIgnoreCase));
            }

            if (_holidaysOnly)
            {
                filtered = filtered.Where(d => d.IsHoliday);
            }

            if (_onlyActiveDays)
            {
                filtered = filtered.Where(d => d.HasWorkItems);
            }

            if (!string.IsNullOrEmpty(_searchQuery))
            {
                filtered = filtered.Where(d =>
                    d.DateDisplay.ToLowerInvariant().Contains(_searchQuery) ||
                    d.DayAbbrev.ToLowerInvariant().Contains(_searchQuery) ||
                    (d.HolidayName != null && d.HolidayName.ToLowerInvariant().Contains(_searchQuery)) ||
                    d.WorkItems.Any(w =>
                        w.StoreNumber.ToLowerInvariant().Contains(_searchQuery) ||
                        w.StoreName.ToLowerInvariant().Contains(_searchQuery) ||
                        w.ActivityType.ToLowerInvariant().Contains(_searchQuery) ||
                        w.TechnicianOrVendor.ToLowerInvariant().Contains(_searchQuery) ||
                        w.Notes.ToLowerInvariant().Contains(_searchQuery)));
            }

            var displayList = filtered
                .GroupBy(d => d.DateDisplay)
                .Select(g => g.First())
                .OrderBy(d => d.CalendarDate)
                .ToList();
            DayCardsItemsControl.ItemsSource = displayList;
            var matchedWorkItems = displayList.SelectMany(d => d.WorkItems).OrderBy(w => w.DateIso).ToList();
            WorkItemsDataGrid.ItemsSource = matchedWorkItems;
            RecordCountText.Text = $"{matchedWorkItems.Count} work orders";

            // Preserve or pick active selection
            FiscalCalendarDay? targetSelection = null;
            if (!string.IsNullOrEmpty(preserveSelectedDateIso))
            {
                targetSelection = displayList.FirstOrDefault(d => d.DateDisplay == preserveSelectedDateIso);
            }

            if (targetSelection == null && displayList.Count > 0)
            {
                string todayIso = DateTime.Now.ToString("yyyy-MM-dd");
                targetSelection = displayList.FirstOrDefault(d => d.DateDisplay == todayIso) ?? displayList[0];
            }

            SelectDay(targetSelection);
        }

        private void SelectDay(FiscalCalendarDay? day)
        {
            if (_selectedDay != null)
            {
                _selectedDay.IsSelected = false;
            }

            _selectedDay = day;

            if (_selectedDay != null)
            {
                _selectedDay.IsSelected = true;

                if (DateTime.TryParse(_selectedDay.DateDisplay, out DateTime dt))
                {
                    SelectedDayHeadingText.Text = dt.ToString("dddd, MMM dd, yyyy");
                }
                else
                {
                    SelectedDayHeadingText.Text = _selectedDay.DateDisplay;
                }

                SelectedDaySubHeadingText.Text = $"Week {_selectedDay.FiscalWeek}, day {((int)_selectedDay.CalendarDate.DayOfWeek) + 1}";
                SelectedDayTotalCountBadge.Text = $"{_selectedDay.WorkItems.Count} Orders";

                SelectedDayActivitiesList.ItemsSource = _selectedDay.WorkItems.OrderBy(w => w.TimeWindow).ToList();
                NoWorkItemsPrompt.Visibility = _selectedDay.WorkItems.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
            }
            else
            {
                SelectedDayHeadingText.Text = "No Day Selected";
                SelectedDaySubHeadingText.Text = "Click any calendar card to view orders";
                SelectedDayTotalCountBadge.Text = "0 Orders";
                SelectedDayActivitiesList.ItemsSource = null;
                NoWorkItemsPrompt.Visibility = Visibility.Visible;
            }
        }

        private void DayMoreLink_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.Tag is FiscalCalendarDay day)
            {
                SelectDay(day);
                WorkItemsDataGrid.ItemsSource = day.WorkItems.OrderBy(w => w.StoreNumber).ToList();
                RecordCountText.Text = $"{day.WorkItems.Count} work orders on {day.ShortDateLabel}";
                if (CalendarTabControl != null)
                {
                    CalendarTabControl.SelectedIndex = 1;
                }
            }
        }

        private void DayCard_MouseLeftButtonUp(object sender, MouseButtonEventArgs e)
        {
            if (sender is FrameworkElement fe && fe.DataContext is FiscalCalendarDay day)
            {
                SelectDay(day);
            }
        }

        private void WorkItemsDataGrid_MouseDoubleClick(object sender, MouseButtonEventArgs e)
        {
            if (WorkItemsDataGrid.SelectedItem is CalendarWorkItem item)
            {
                var day = _allDays.FirstOrDefault(d => d.DateDisplay == item.DateIso);
                if (day != null)
                {
                    SelectDay(day);
                }
            }
        }

        private void UpdateSelectedWeekProgressionBanner()
        {
            var (start, end) = DatabaseService.GetDateRangeForFiscalWeek(_selectedFiscalWeek);
            BannerWeekTitle.Text = $"WEEK {_selectedFiscalWeek:D2} PROGRESSION";
            BannerWeekDates.Text = $"{start:MMM dd} – {end:MMM dd}";

            var weekOrders = _allWorkItems
                .Where(w => DateTime.TryParse(w.DateIso, out DateTime d) && d >= start && d <= end)
                .ToList();

            int total = weekOrders.Count;
            int completed = weekOrders.Count(w => w.Status.Equals("Completed", StringComparison.OrdinalIgnoreCase));
            int inProgress = weekOrders.Count(w => w.Status.Equals("In Progress", StringComparison.OrdinalIgnoreCase));
            int blocked = weekOrders.Count(w => w.Status.Equals("Blocked", StringComparison.OrdinalIgnoreCase));

            int pct = total > 0 ? (int)Math.Round((double)completed / total * 100) : 100;
            BannerFleetPct.Text = $"{pct}%";
            BannerTaskCountText.Text = total > 0 ? $"{completed} / {total} Completed ({pct}%)" : "0 / 0 Scheduled (100%)";
            BannerWeekTaskBar.Value = pct;
            BannerStoreBreakdown.Text = $"{completed} Completed • {inProgress} In Progress • {blocked} Blocked";

            int ttu = weekOrders.Count(w => w.ActivityType.Contains("TTU"));
            int circuits = weekOrders.Count(w => w.ActivityType.Contains("Circuit"));
            int cabling = weekOrders.Count(w => w.ActivityType.Contains("Cabling"));
            int poles = weekOrders.Count(w => w.ActivityType.Contains("Pole"));
            int surveys = weekOrders.Count(w => w.ActivityType.Contains("Survey"));
            int turnovers = weekOrders.Count(w => w.ActivityType.Contains("Turnover", StringComparison.OrdinalIgnoreCase));

            if (WeekSummaryLineText != null)
            {
                var parts = new List<string>
                {
                    $"{total} work orders",
                    $"{completed} done"
                };
                if (turnovers == total && total > 0)
                {
                    parts.Add("all store turnovers");
                }
                else
                {
                    if (turnovers > 0) parts.Add($"{turnovers} store turnovers");
                    if (ttu > 0) parts.Add($"{ttu} turn-ups");
                    if (circuits > 0) parts.Add($"{circuits} {(circuits == 1 ? "circuit" : "circuits")}");
                    if (cabling > 0) parts.Add($"{cabling} cabling");
                    if (poles > 0) parts.Add($"{poles} power poles");
                    if (surveys > 0) parts.Add($"{surveys} surveys");
                }
                WeekSummaryLineText.Text = string.Join(" · ", parts);
            }

            BadgeTtuCount.Text = $"TTU (Turn-Up): {ttu}";
            BadgeCircuitCount.Text = $"Circuits: {circuits}";
            BadgeCablingCount.Text = $"Cabling: {cabling}";
            BadgePoleCount.Text = $"Poles: {poles}";
            BadgeSurveyCount.Text = $"Surveys: {surveys}";
        }

        private async void AddActivityButton_Click(object sender, RoutedEventArgs e)
        {
            if (_selectedDay == null)
            {
                MessageBox.Show("Please select a day card in the calendar before adding a work order.", "No Day Selected", MessageBoxButton.OK, MessageBoxImage.Information);
                return;
            }

            string activityType = (NewActivityTypeCombo.SelectedItem as ComboBoxItem)?.Content?.ToString() ?? "TTU";
            string status = (NewActivityStatusCombo.SelectedItem as ComboBoxItem)?.Content?.ToString() ?? "Scheduled";
            string vendor = string.IsNullOrWhiteSpace(NewActivityVendorBox.Text) ? "Field Tech" : NewActivityVendorBox.Text.Trim();
            string window = (NewActivityWindowCombo.SelectedItem as ComboBoxItem)?.Content?.ToString() ?? "09:00 - 17:00";
            string notes = NewActivityNotesBox.Text.Trim();

            string storeNumber = "FLEET";
            string storeName = "Multi-Store Fleet Wave";

            if (NewActivityStoreCombo.SelectedItem is ComboBoxItem cItem && cItem.Tag is StoreDeployment store)
            {
                storeNumber = store.StoreNumber;
                storeName = store.StoreName;
            }

            var newItem = new CalendarWorkItem
            {
                DateIso = _selectedDay.DateDisplay,
                FiscalWeek = _selectedDay.FiscalWeek,
                FiscalYear = _selectedDay.FiscalYear,
                StoreNumber = storeNumber,
                StoreName = storeName,
                ActivityType = activityType,
                Status = status,
                TechnicianOrVendor = vendor,
                TimeWindow = window,
                Notes = notes
            };

            await _databaseService.SaveCalendarWorkItemAsync(newItem);
            AuditHistoryService.RecordChange(
                "Daily Schedule",
                $"{_selectedDay.DateDisplay} — Store #{storeNumber} ({storeName})",
                $"Add {activityType}",
                "Unscheduled",
                $"{status} ({vendor})",
                $"Scheduled new {activityType} on {_selectedDay.DateDisplay} for Store #{storeNumber}.",
                storeNumber);

            NewActivityNotesBox.Clear();
            FooterStatusText.Text = $"✓ Scheduled {activityType} for Store #{storeNumber} on {_selectedDay.DateDisplay}.";
            await ReloadAllCalendarDataAsync(_selectedDay.DateDisplay);
        }

        private async void MarkActivityDone_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.Tag is CalendarWorkItem item)
            {
                string prev = item.Status;
                item.Status = "Completed";
                await _databaseService.SaveCalendarWorkItemAsync(item);
                AuditHistoryService.RecordChange(
                    "Daily Schedule",
                    $"{item.DateIso} — Store #{item.StoreNumber} ({item.StoreName})",
                    $"{item.ActivityType} Status",
                    prev,
                    "Completed",
                    $"Marked '{item.ActivityType}' for Store #{item.StoreNumber} on {item.DateIso} as Completed.",
                    item.StoreNumber);
                FooterStatusText.Text = $"✓ Saved '{item.ActivityType}' ({item.StoreNumber}) as Completed.";
                await ReloadAllCalendarDataAsync(_selectedDay?.DateDisplay);
            }
        }

        private async void MarkActivityInProgress_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.Tag is CalendarWorkItem item)
            {
                string prev = item.Status;
                item.Status = "In Progress";
                await _databaseService.SaveCalendarWorkItemAsync(item);
                AuditHistoryService.RecordChange(
                    "Daily Schedule",
                    $"{item.DateIso} — Store #{item.StoreNumber} ({item.StoreName})",
                    $"{item.ActivityType} Status",
                    prev,
                    "In Progress",
                    $"Marked '{item.ActivityType}' for Store #{item.StoreNumber} on {item.DateIso} as In Progress.",
                    item.StoreNumber);
                FooterStatusText.Text = $"✓ Saved '{item.ActivityType}' ({item.StoreNumber}) as In Progress.";
                await ReloadAllCalendarDataAsync(_selectedDay?.DateDisplay);
            }
        }

        private async void MarkActivityBlocked_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.Tag is CalendarWorkItem item)
            {
                string prev = item.Status;
                item.Status = "Blocked";
                await _databaseService.SaveCalendarWorkItemAsync(item);
                AuditHistoryService.RecordChange(
                    "Daily Schedule",
                    $"{item.DateIso} — Store #{item.StoreNumber} ({item.StoreName})",
                    $"{item.ActivityType} Status",
                    prev,
                    "Blocked",
                    $"Flagged '{item.ActivityType}' for Store #{item.StoreNumber} on {item.DateIso} as Blocked.",
                    item.StoreNumber);
                FooterStatusText.Text = $"✓ Saved '{item.ActivityType}' ({item.StoreNumber}) as Blocked.";
                await ReloadAllCalendarDataAsync(_selectedDay?.DateDisplay);
            }
        }

        private async void DeleteActivity_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.Tag is CalendarWorkItem item)
            {
                await _databaseService.DeleteCalendarWorkItemAsync(item.Id);
                AuditHistoryService.RecordChange(
                    "Daily Schedule",
                    $"{item.DateIso} — Store #{item.StoreNumber} ({item.StoreName})",
                    $"Deleted {item.ActivityType}",
                    $"{item.Status} ({item.TechnicianOrVendor})",
                    "Deleted",
                    $"Removed '{item.ActivityType}' for Store #{item.StoreNumber} from {item.DateIso}.",
                    item.StoreNumber);
                FooterStatusText.Text = $"✓ Removed '{item.ActivityType}' ({item.StoreNumber}) from {item.DateIso}.";
                await ReloadAllCalendarDataAsync(_selectedDay?.DateDisplay);
            }
        }

        private async void SaveScheduleButton_Click(object sender, RoutedEventArgs e)
        {
            foreach (var item in _allWorkItems)
            {
                await _databaseService.SaveCalendarWorkItemAsync(item);
            }
            AuditHistoryService.RecordChange(
                "System Save",
                $"Fiscal Calendar Schedule ({_allWorkItems.Count} Work Orders)",
                "Schedule Save Checkpoint",
                "Active Calendar State",
                $"Committed at {DateTime.Now:HH:mm:ss}",
                $"Operator manually saved all {_allWorkItems.Count} scheduled daily work orders.");
            FooterStatusText.Text = $"✓ All {_allWorkItems.Count} scheduled work orders saved at {DateTime.Now:HH:mm:ss}.";
            if (CalSaveButton != null) CalSaveButton.Visibility = Visibility.Collapsed;
        }

        public void PopOut() => PopOutButton_Click(this, new RoutedEventArgs());

        private void OpenHistoryButton_Click(object sender, RoutedEventArgs e)
        {
            var historyWin = new ActivityHistoryWindow { Owner = Window.GetWindow(this) };
            historyWin.ShowDialog();
        }

        private void PopOutButton_Click(object sender, RoutedEventArgs e)
        {
            var win = new FiscalCalendarWindow(_selectedFiscalWeek) { Owner = Window.GetWindow(this) };
            win.Show();
        }
    }
}
