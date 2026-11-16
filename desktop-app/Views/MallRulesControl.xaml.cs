using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using YMInc.StoreDeploymentApp.Models;
using YMInc.StoreDeploymentApp.Services;

namespace YMInc.StoreDeploymentApp.Views
{
    public partial class MallRulesControl : UserControl
    {
        private readonly DatabaseService _databaseService = new();
        private List<MallProperty> _allMalls = new();
        private MallProperty? _selectedMall;
        private string _countryFilter = "ALL";
        private string _requirementsFilter = "ALL";
        private string _searchQuery = string.Empty;
        private bool _isLoading = false;

        public MallRulesControl()
        {
            InitializeComponent();
            Loaded += async (s, e) =>
            {
                if (_allMalls.Count == 0)
                {
                    await LoadMallsAsync();
                }
            };
        }

        public async Task LoadMallsAsync()
        {
            if (_isLoading) return;
            _isLoading = true;
            try
            {
                if (_allMalls.Count == 0)
                {
                    CountSummaryText.Text = "Loading mall properties from database...";
                }
                _allMalls = (await _databaseService.LoadMallsAsync()).OrderBy(m => m.PropertyName).ToList();
                ApplyFilters();

                if (_allMalls.Count > 0 && MallsGrid.SelectedItem == null)
                {
                    MallsGrid.SelectedIndex = 0;
                }
            }
            finally
            {
                _isLoading = false;
            }
        }

        public void SelectMall(string mallCode)
        {
            if (string.IsNullOrWhiteSpace(mallCode)) return;
            var mall = _allMalls.FirstOrDefault(m => m.MallCode.Equals(mallCode, StringComparison.OrdinalIgnoreCase));
            if (mall != null)
            {
                MallsGrid.SelectedItem = mall;
                MallsGrid.ScrollIntoView(mall);
            }
        }

        private void ApplyFilters()
        {
            if (!IsLoaded || MallsGrid == null || CountSummaryText == null) return;

            var baseSet = _countryFilter == "ALL"
                ? _allMalls
                : _allMalls.Where(m => m.CountryCode.Equals(_countryFilter, StringComparison.OrdinalIgnoreCase)).ToList();

            int hasReq = baseSet.Count(m => m.RequirementsStatusDisplay.Contains("Verified") || m.RequirementsStatusDisplay.Contains("Has"));
            int contactedNoReq = baseSet.Count(m => m.RequirementsStatusDisplay.Contains("Contacted") && !m.RequirementsStatusDisplay.Contains("Has"));
            int notContacted = baseSet.Count(m => m.RequirementsStatusDisplay.Contains("Not Contacted"));

            if (HasReqsBadgeText != null) HasReqsBadgeText.Text = hasReq.ToString();
            if (ContactedNoReqsBadgeText != null) ContactedNoReqsBadgeText.Text = contactedNoReq.ToString();
            if (NotContactedBadgeText != null) NotContactedBadgeText.Text = notContacted.ToString();

            var filtered = baseSet.AsEnumerable();

            filtered = _requirementsFilter switch
            {
                "HAS_REQ" => filtered.Where(m => m.RequirementsStatusDisplay.Contains("Verified") || m.RequirementsStatusDisplay.Contains("Has")),
                "NO_REQ_CONTACTED" => filtered.Where(m => m.RequirementsStatusDisplay.Contains("Contacted") && !m.RequirementsStatusDisplay.Contains("Has")),
                "NOT_CONTACTED" => filtered.Where(m => m.RequirementsStatusDisplay.Contains("Not Contacted")),
                "ALL_CONTACTED" => filtered.Where(m => m.MallContacted),
                "ALL_NO_REQ" => filtered.Where(m => !m.RequirementsStatusDisplay.Contains("Verified") && !m.RequirementsStatusDisplay.Contains("Has")),
                _ => filtered
            };

            if (!string.IsNullOrWhiteSpace(_searchQuery))
            {
                filtered = filtered.Where(m =>
                    m.MallCode.ToLowerInvariant().Contains(_searchQuery) ||
                    m.PropertyName.ToLowerInvariant().Contains(_searchQuery) ||
                    m.LandlordCompany.ToLowerInvariant().Contains(_searchQuery) ||
                    m.City.ToLowerInvariant().Contains(_searchQuery) ||
                    m.StateProvince.ToLowerInvariant().Contains(_searchQuery) ||
                    (m.CablingVendor != null && m.CablingVendor.ToLowerInvariant().Contains(_searchQuery)) ||
                    (m.AssignedTeamMember != null && m.AssignedTeamMember.ToLowerInvariant().Contains(_searchQuery)));
            }

            var list = filtered.ToList();
            MallsGrid.ItemsSource = list;
            CountSummaryText.Text = list.Count == _allMalls.Count
                ? $"{list.Count} properties"
                : $"{list.Count} of {_allMalls.Count} properties";

            if (MallsGrid.SelectedItem == null && list.Count > 0)
            {
                MallsGrid.SelectedIndex = 0;
            }
        }

        private void SearchBox_TextChanged(object sender, TextChangedEventArgs e)
        {
            if (!IsLoaded) return;
            _searchQuery = SearchBox.Text.Trim().ToLowerInvariant();
            ApplyFilters();
        }

        private void RequirementsFilterCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (!IsLoaded || RequirementsFilterCombo == null) return;
            if (RequirementsFilterCombo.SelectedItem is ComboBoxItem item && item.Tag is string tag)
            {
                _requirementsFilter = tag;
                ApplyFilters();
            }
        }

        private void CountryFilterCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (!IsLoaded || CountryFilterCombo == null) return;
            if (CountryFilterCombo.SelectedItem is ComboBoxItem item && item.Tag is string tag)
            {
                _countryFilter = tag;
                ApplyFilters();
            }
        }

        private void MallsGrid_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (!IsLoaded || MallsGrid == null) return;
            if (MallsGrid.SelectedItem is MallProperty mall)
            {
                _selectedMall = mall;
                PopulateForm(mall);
            }
        }

        private void MallsGrid_CellEditEnding(object sender, DataGridCellEditEndingEventArgs e)
        {
            if (e.EditAction == DataGridEditAction.Commit && e.Row.Item is MallProperty mall)
            {
                string colHeader = e.Column.Header?.ToString() ?? "Property Field";
                string newVal = (e.EditingElement as TextBox)?.Text ?? string.Empty;

                Dispatcher.BeginInvoke(new Action(async () =>
                {
                    if (!string.IsNullOrWhiteSpace(mall.MallCode))
                    {
                        SeedDataService.Malls[mall.MallCode] = mall;
                    }
                    bool saved = await _databaseService.SaveMallAsync(mall);
                    AuditHistoryService.RecordChange(
                        "Landlord Compliance",
                        $"{mall.MallCode} — {mall.PropertyName}",
                        $"Inline Grid Edit ({colHeader})",
                        "Previous Cell Value",
                        newVal,
                        $"Edited {colHeader} on {mall.PropertyName} ({mall.MallCode}) → '{newVal}'");
                    PopulateForm(mall);
                    if (FormStatusText != null)
                    {
                        FormStatusText.Text = saved
                            ? $"✓ Saved cell edit for '{mall.PropertyName}' ({mall.RequirementsStatusDisplay}) at {DateTime.Now:HH:mm:ss}"
                            : $"✓ Updated '{mall.PropertyName}' in session & audit log ({DateTime.Now:HH:mm:ss})";
                    }
                }), System.Windows.Threading.DispatcherPriority.Background);
            }
        }

        private void PopulateForm(MallProperty mall)
        {
            string teamName = string.IsNullOrWhiteSpace(mall.AssignedTeamMember)
                ? "Unassigned"
                : mall.AssignedTeamMember.Replace(" (PM)", "").Replace(" (PA)", "");
            FormHeaderTitle.Text = mall.PropertyName;
            FormHeaderSubtitle.Text = $"{mall.LandlordCompany} · {mall.MallCode} · {teamName}";

            FormMallCodeText.Text = mall.MallCode;
            FormPropertyNameText.Text = mall.PropertyName;
            FormAddressText.Text = mall.Address;
            FormLandlordText.Text = mall.LandlordCompany;
            FormCityText.Text = mall.City;
            FormStateProvinceText.Text = mall.StateProvince;
            FormDeliveryWindowText.Text = mall.DeliveryWindow;
            FormLiabilityText.Text = mall.MinGeneralLiabilityCad.ToString("F0");
            FormCablingVendorText.Text = mall.CablingVendor;
            FormLeadTechText.Text = mall.LeadTechnicianName ?? "";
            FormTeamMemberText.Text = mall.AssignedTeamMember ?? "";
            FormSpecialRulesText.Text = mall.SpecialRules;
            FormCircuitsRulesText.Text = mall.RequirementsCircuits;
            FormIntermediateStepsText.Text = mall.IntermediateSteps;
            FormContactNameText.Text = mall.ManagementContactName;
            FormContactPhoneText.Text = mall.ManagementPhone;
            FormContactEmailText.Text = mall.ManagementEmail;
            FormSecurityPhoneText.Text = mall.SecurityPhone;

            foreach (ComboBoxItem item in FormCountryCombo.Items)
            {
                if (item.Tag?.ToString() == mall.CountryCode)
                {
                    FormCountryCombo.SelectedItem = item;
                    break;
                }
            }

            bool foundType = false;
            foreach (ComboBoxItem item in FormPropertyTypeCombo.Items)
            {
                if (item.Content?.ToString() == mall.PropertyType)
                {
                    FormPropertyTypeCombo.SelectedItem = item;
                    foundType = true;
                    break;
                }
            }
            if (!foundType && FormPropertyTypeCombo.Items.Count > 0)
            {
                FormPropertyTypeCombo.SelectedIndex = 0;
            }

            foreach (ComboBoxItem item in FormMallContactedCombo.Items)
            {
                if (item.Tag?.ToString()?.Equals(mall.MallContacted.ToString(), StringComparison.OrdinalIgnoreCase) == true)
                {
                    FormMallContactedCombo.SelectedItem = item;
                    break;
                }
            }

            foreach (ComboBoxItem item in FormCoiCombo.Items)
            {
                if (item.Tag?.ToString()?.Equals(mall.CoiRequired.ToString(), StringComparison.OrdinalIgnoreCase) == true)
                {
                    FormCoiCombo.SelectedItem = item;
                    break;
                }
            }

            foreach (ComboBoxItem item in FormAfterHoursCombo.Items)
            {
                if (item.Tag?.ToString()?.Equals(mall.NightWorkOnly.ToString(), StringComparison.OrdinalIgnoreCase) == true)
                {
                    FormAfterHoursCombo.SelectedItem = item;
                    break;
                }
            }
        }

        private async void SaveButton_Click(object sender, RoutedEventArgs e)
        {
            if (_selectedMall == null) return;

            string prevOutreach = _selectedMall.ContactedDisplay;
            string prevReqStatus = _selectedMall.RequirementsStatusDisplay;

            _selectedMall.PropertyName = FormPropertyNameText.Text.Trim();
            _selectedMall.Address = FormAddressText.Text.Trim();
            _selectedMall.LandlordCompany = FormLandlordText.Text.Trim();
            _selectedMall.City = FormCityText.Text.Trim();
            _selectedMall.StateProvince = FormStateProvinceText.Text.Trim();
            _selectedMall.DeliveryWindow = FormDeliveryWindowText.Text.Trim();
            _selectedMall.CablingVendor = FormCablingVendorText.Text.Trim();
            _selectedMall.LeadTechnicianName = FormLeadTechText.Text.Trim();
            _selectedMall.AssignedTeamMember = FormTeamMemberText.Text.Trim();
            _selectedMall.SpecialRules = FormSpecialRulesText.Text.Trim();
            _selectedMall.RequirementsCircuits = FormCircuitsRulesText.Text.Trim();
            _selectedMall.IntermediateSteps = FormIntermediateStepsText.Text.Trim();
            _selectedMall.ManagementContactName = FormContactNameText.Text.Trim();
            _selectedMall.ManagementPhone = FormContactPhoneText.Text.Trim();
            _selectedMall.ManagementEmail = FormContactEmailText.Text.Trim();
            _selectedMall.SecurityPhone = FormSecurityPhoneText.Text.Trim();

            if (FormCountryCombo.SelectedItem is ComboBoxItem cItem && cItem.Tag is string cCode)
                _selectedMall.CountryCode = cCode;

            if (FormPropertyTypeCombo.SelectedItem is ComboBoxItem pItem && pItem.Content is string pType)
                _selectedMall.PropertyType = pType;

            if (FormMallContactedCombo.SelectedItem is ComboBoxItem mcItem && bool.TryParse(mcItem.Tag?.ToString(), out bool mcVal))
                _selectedMall.MallContacted = mcVal;

            if (FormCoiCombo.SelectedItem is ComboBoxItem coiItem && bool.TryParse(coiItem.Tag?.ToString(), out bool coiVal))
                _selectedMall.CoiRequired = coiVal;

            if (FormAfterHoursCombo.SelectedItem is ComboBoxItem ahItem && bool.TryParse(ahItem.Tag?.ToString(), out bool ahVal))
                _selectedMall.NightWorkOnly = ahVal;

            if (decimal.TryParse(FormLiabilityText.Text.Trim(), out decimal liab))
                _selectedMall.MinGeneralLiabilityCad = liab;

            if (!string.IsNullOrWhiteSpace(_selectedMall.MallCode))
            {
                SeedDataService.Malls[_selectedMall.MallCode] = _selectedMall;
            }

            bool saved = await _databaseService.SaveMallAsync(_selectedMall);

            AuditHistoryService.RecordChange(
                "Landlord Compliance",
                $"{_selectedMall.MallCode} — {_selectedMall.PropertyName}",
                "Full Form Save",
                $"{prevOutreach} | {prevReqStatus}",
                $"{_selectedMall.ContactedDisplay} | {_selectedMall.RequirementsStatusDisplay}",
                $"Saved complete compliance record for {_selectedMall.PropertyName} ({_selectedMall.MallCode}).");

            FormStatusText.Text = saved
                ? $"✓ Successfully saved to PostgreSQL at {DateTime.Now:HH:mm:ss}"
                : $"✓ Updated in active session & audit log at {DateTime.Now:HH:mm:ss}";

            ApplyFilters();
        }

        private void AddNewMallButton_Click(object sender, RoutedEventArgs e)
        {
            string newCode = $"MALL_{DateTime.Now:MMddHHmm}";
            var newMall = new MallProperty
            {
                MallCode = newCode,
                PropertyName = "New Property Record",
                CountryCode = _countryFilter == "ALL" ? "CA" : _countryFilter,
                LandlordCompany = "Landlord Management Co.",
                City = "Toronto",
                StateProvince = "ON",
                PropertyType = "Enclosed Regional Mall",
                DeliveryWindow = "07:00 - 10:00",
                MinGeneralLiabilityCad = 5000000,
                MallContacted = false
            };

            _allMalls.Insert(0, newMall);
            SeedDataService.Malls[newCode] = newMall;
            ApplyFilters();
            MallsGrid.SelectedItem = newMall;
            MallsGrid.ScrollIntoView(newMall);
            FormPropertyNameText.Focus();
            FormPropertyNameText.SelectAll();
        }

        private void OpenHistoryButton_Click(object sender, RoutedEventArgs e)
        {
            var historyWin = new ActivityHistoryWindow { Owner = Window.GetWindow(this) };
            historyWin.ShowDialog();
        }

        public void PopOut() => PopOutButton_Click(this, new RoutedEventArgs());

        private void PopOutButton_Click(object sender, RoutedEventArgs e)
        {
            var win = new MallRulesWindow { Owner = Window.GetWindow(this) };
            win.Show();
        }
    }
}
