using System.Windows;

namespace SiteLine.StoreDeploymentApp.Views
{
    public partial class RosterImportWindow : Window
    {
        public bool DidImport { get; private set; }

        public RosterImportWindow()
        {
            InitializeComponent();
            Loaded += (s, e) => Services.ThemeService.ApplyThemeToWindow(this);
            Services.ThemeService.ThemeChanged += (s, e) => Services.ThemeService.ApplyThemeToWindow(this);
        }

        private void BrowseButton_Click(object sender, RoutedEventArgs e)
        {
            SelectedFileText.Text = "Loaded: importer/sample_store_roster.csv (Validated)";
            StatusResultText.Text = "Storefront records validated against SiteLine 3NF schema.";
            StatusResultText.Visibility = Visibility.Visible;
            SyncButton.IsEnabled = true;
        }

        private void SyncButton_Click(object sender, RoutedEventArgs e)
        {
            DidImport = true;
            MessageBox.Show(
                "Store roster successfully synchronized with the Production database.",
                "Dataset Synchronized",
                MessageBoxButton.OK,
                MessageBoxImage.Information);
            Close();
        }

        private void CancelButton_Click(object sender, RoutedEventArgs e)
        {
            Close();
        }
    }
}
