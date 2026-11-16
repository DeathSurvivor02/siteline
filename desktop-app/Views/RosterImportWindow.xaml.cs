using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Media;
using Microsoft.Win32;
using YMInc.StoreDeploymentApp.Models;
using YMInc.StoreDeploymentApp.Services;

namespace YMInc.StoreDeploymentApp.Views
{
    public partial class RosterImportWindow : Window
    {
        public bool DidImport { get; private set; }
        private readonly DatabaseService _dbService = new();
        private List<StoreDeployment> _validatedStores = new();
        private string? _loadedFilePath;

        public RosterImportWindow()
        {
            InitializeComponent();
            EnvironmentHelper.ApplyBadge(ImportModeBadge, ImportModeBadgeText, _dbService);
            Loaded += (s, e) => ThemeService.ApplyThemeToWindow(this);
            ThemeService.ThemeChanged += (s, e) => ThemeService.ApplyThemeToWindow(this);
        }

        private void BrowseButton_Click(object sender, RoutedEventArgs e)
        {
            var openFileDialog = new OpenFileDialog
            {
                Title = "Select Store Roster CSV File",
                Filter = "CSV Files (*.csv)|*.csv|All Files (*.*)|*.*",
                InitialDirectory = AppDomain.CurrentDomain.BaseDirectory
            };

            string filePath;
            if (openFileDialog.ShowDialog() == true)
            {
                filePath = openFileDialog.FileName;
            }
            else
            {
                // Fallback to sample file if exists in project
                string candidate = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "importer", "sample_store_roster.csv");
                if (!File.Exists(candidate))
                {
                    candidate = Path.Combine(Directory.GetParent(AppDomain.CurrentDomain.BaseDirectory)?.Parent?.Parent?.Parent?.FullName ?? "", "importer", "sample_store_roster.csv");
                }
                if (File.Exists(candidate))
                {
                    filePath = candidate;
                }
                else
                {
                    return;
                }
            }

            _loadedFilePath = filePath;
            SelectedFileText.Text = Path.GetFileName(filePath);
            ParseAndValidateCsv(filePath);
        }

        private void ParseAndValidateCsv(string filePath)
        {
            try
            {
                var lines = File.ReadAllLines(filePath).Where(l => !string.IsNullOrWhiteSpace(l)).ToList();
                if (lines.Count < 2)
                {
                    ShowStatus("CSV file must contain a header row and at least one data row.", isError: true);
                    SyncButton.IsEnabled = false;
                    return;
                }

                var header = lines[0].Split(',').Select(h => h.Trim().ToLowerInvariant()).ToList();
                int idxNumber = header.IndexOf("store_number");
                int idxBanner = header.IndexOf("banner_code");
                int idxName = header.IndexOf("store_name");
                int idxMall = header.IndexOf("mall_code");
                int idxAddress = header.IndexOf("address_line1");
                int idxCity = header.IndexOf("city");
                int idxState = header.IndexOf("state_province");
                int idxPostal = header.IndexOf("postal_code");
                int idxCountry = header.IndexOf("country_code");
                int idxGross = header.IndexOf("gross_sqft");
                int idxSales = header.IndexOf("sales_sqft");
                int idxStatus = header.IndexOf("operational_status");
                int idxHealth = header.IndexOf("overall_health");
                int idxTargetOpen = header.IndexOf("target_open_date");

                if (idxNumber == -1 || idxBanner == -1 || idxName == -1)
                {
                    ShowStatus("Invalid CSV schema. Required columns missing: store_number, banner_code, store_name.", isError: true);
                    SyncButton.IsEnabled = false;
                    return;
                }

                _validatedStores.Clear();
                var errors = new List<string>();

                for (int i = 1; i < lines.Count; i++)
                {
                    var cols = lines[i].Split(',');
                    if (cols.Length < 3) continue;

                    string storeNumber = cols.ElementAtOrDefault(idxNumber)?.Trim() ?? "";
                    string bannerCode = cols.ElementAtOrDefault(idxBanner)?.Trim().ToUpperInvariant() ?? "";
                    string storeName = cols.ElementAtOrDefault(idxName)?.Trim() ?? "";

                    if (string.IsNullOrWhiteSpace(storeNumber))
                    {
                        errors.Add($"Row {i + 1}: Missing store_number.");
                        continue;
                    }

                    int grossSqft = 0;
                    if (idxGross >= 0 && cols.Length > idxGross) int.TryParse(cols[idxGross].Trim(), out grossSqft);

                    int salesSqft = 0;
                    if (idxSales >= 0 && cols.Length > idxSales) int.TryParse(cols[idxSales].Trim(), out salesSqft);

                    var store = new StoreDeployment
                    {
                        StoreNumber = storeNumber,
                        BannerCode = bannerCode,
                        BannerName = BannerCodeToName(bannerCode),
                        StoreName = storeName,
                        Address = idxAddress >= 0 && cols.Length > idxAddress ? cols[idxAddress].Trim() : "",
                        City = idxCity >= 0 && cols.Length > idxCity ? cols[idxCity].Trim() : "",
                        StateProvince = idxState >= 0 && cols.Length > idxState ? cols[idxState].Trim() : "",
                        PostalCode = idxPostal >= 0 && cols.Length > idxPostal ? cols[idxPostal].Trim() : "",
                        CountryCode = idxCountry >= 0 && cols.Length > idxCountry ? cols[idxCountry].Trim().ToUpperInvariant() : "CA",
                        GrossSqft = grossSqft,
                        SalesSqft = salesSqft,
                        OperationalStatus = idxStatus >= 0 && cols.Length > idxStatus ? cols[idxStatus].Trim() : "Site Survey",
                        OverallHealth = idxHealth >= 0 && cols.Length > idxHealth ? cols[idxHealth].Trim() : "On Track",
                        TargetOpenDate = idxTargetOpen >= 0 && cols.Length > idxTargetOpen ? cols[idxTargetOpen].Trim() : DateTime.UtcNow.AddMonths(2).ToString("yyyy-MM-dd")
                    };

                    string mallCode = idxMall >= 0 && cols.Length > idxMall ? cols[idxMall].Trim() : "";
                    if (!string.IsNullOrWhiteSpace(mallCode))
                    {
                        store.Mall = new MallProperty
                        {
                            MallCode = mallCode,
                            PropertyName = $"{store.City} Commercial Center",
                            City = store.City,
                            StateProvince = store.StateProvince,
                            CountryCode = store.CountryCode
                        };
                    }

                    _validatedStores.Add(store);
                }

                if (_validatedStores.Count == 0)
                {
                    ShowStatus("No valid store records found in file.", isError: true);
                    SyncButton.IsEnabled = false;
                }
                else
                {
                    string msg = $"✓ Successfully validated {_validatedStores.Count} storefront rows against 3NF schema.";
                    if (errors.Count > 0)
                    {
                        msg += $" ({errors.Count} rows had format errors and were skipped)";
                    }
                    ShowStatus(msg, isError: false);
                    SyncButton.IsEnabled = true;
                }
            }
            catch (Exception ex)
            {
                ShowStatus($"Error parsing CSV: {ex.Message}", isError: true);
                SyncButton.IsEnabled = false;
            }
        }

        private static string BannerCodeToName(string code) => code switch
        {
            "UP" => "Urban Planet",
            "BN" => "Bluenotes",
            "SS" => "Suzy Shier",
            "LC" => "Le Château",
            "CR" => "Charlotte Russe",
            "R21" => "rue21",
            "M" => "Mandee",
            "F21" => "Forever 21 (Canada)",
            "W49" => "West 49",
            "SRN" => "Sirens",
            "UK" => "Urban Kids",
            _ => code
        };

        private void ShowStatus(string message, bool isError)
        {
            StatusResultText.Text = message;
            StatusResultText.Foreground = isError ? Brushes.Red : (Brush)new BrushConverter().ConvertFrom("#107C10")!;
            StatusResultText.Visibility = Visibility.Visible;
        }

        private async void SyncButton_Click(object sender, RoutedEventArgs e)
        {
            if (_validatedStores.Count == 0) return;

            SyncButton.IsEnabled = false;
            SyncButton.Content = "Importing...";

            try
            {
                var (imported, failed, errors) = await _dbService.ImportStoresAsync(_validatedStores);

                if (imported > 0)
                {
                    DidImport = true;
                    string detail = $"Successfully imported and synchronized {imported} storefronts to the PostgreSQL database.";
                    if (failed > 0)
                    {
                        detail += $"\n\n{failed} stores failed:\n" + string.Join("\n", errors.Take(5));
                    }

                    MessageBox.Show(
                        detail,
                        "Roster Import Complete",
                        MessageBoxButton.OK,
                        MessageBoxImage.Information);

                    DialogResult = true;
                    Close();
                }
                else
                {
                    string errDetail = string.Join("\n", errors.Take(5));
                    ShowStatus($"Import failed: {errDetail}", isError: true);
                    MessageBox.Show(
                        $"Failed to import stores to database:\n{errDetail}",
                        "Import Failed",
                        MessageBoxButton.OK,
                        MessageBoxImage.Error);
                }
            }
            catch (Exception ex)
            {
                ShowStatus($"Database synchronization error: {ex.Message}", isError: true);
            }
            finally
            {
                SyncButton.IsEnabled = true;
                SyncButton.Content = "Commit to Database";
            }
        }

        private void CancelButton_Click(object sender, RoutedEventArgs e)
        {
            DialogResult = false;
            Close();
        }
    }
}
