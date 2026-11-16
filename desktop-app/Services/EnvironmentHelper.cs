using System;
using System.Windows.Controls;
using System.Windows.Media;

namespace YMInc.StoreDeploymentApp.Services
{
    /// <summary>
    /// Single source of truth for database environment badge text and styling across all windows.
    /// </summary>
    public static class EnvironmentHelper
    {
        public static (bool IsSandbox, string Label, string BorderHex, string ForegroundHex) Resolve(string? connectionString, bool isDummyOverride = false)
        {
            bool isSandbox = isDummyOverride ||
                             (!string.IsNullOrEmpty(connectionString) &&
                              connectionString.Contains("ym_dummy_db", StringComparison.OrdinalIgnoreCase));

            return isSandbox
                ? (true, "Sandbox DB", "#5B6470", "#5B6470")
                : (false, "Production DB", "#C42B1C", "#C42B1C");
        }

        public static void ApplyBadge(Border? badgeBorder, TextBlock? badgeText, DatabaseService? db, bool isDummyOverride = false)
        {
            var (_, label, borderHex, fgHex) = Resolve(db?.ConnectionString, isDummyOverride);
            if (badgeBorder != null)
            {
                badgeBorder.Background = Brushes.Transparent;
                badgeBorder.BorderBrush = new SolidColorBrush((Color)ColorConverter.ConvertFromString(borderHex));
            }
            if (badgeText != null)
            {
                badgeText.Text = label;
                badgeText.Foreground = new SolidColorBrush((Color)ColorConverter.ConvertFromString(fgHex));
            }
        }
    }
}
