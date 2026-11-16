using System;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace YMInc.StoreDeploymentApp.Services
{
    public static class ThemeService
    {
        private static bool _initialized;
        private static readonly string ThemePrefPath = System.IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "theme_preference.txt");

        public static bool IsDarkTheme { get; private set; }

        public static string CurrentThemeLabel => IsDarkTheme ? "Dark Theme" : "Light Theme";
        public static string ToggleButtonText => IsDarkTheme ? "☀ Light Theme" : "🌙 Dark Theme";

        public static event EventHandler? ThemeChanged;

        public static void Initialize()
        {
            if (_initialized) return;
            _initialized = true;

            try
            {
                if (File.Exists(ThemePrefPath))
                {
                    string saved = File.ReadAllText(ThemePrefPath).Trim();
                    IsDarkTheme = saved.Equals("Dark", StringComparison.OrdinalIgnoreCase);
                }
            }
            catch { }

            UpdateApplicationResources();
        }

        public static void ToggleTheme()
        {
            SetTheme(!IsDarkTheme);
        }

        public static void SetTheme(bool isDark)
        {
            IsDarkTheme = isDark;
            try
            {
                File.WriteAllText(ThemePrefPath, IsDarkTheme ? "Dark" : "Light");
            }
            catch { }

            UpdateApplicationResources();

            ThemeChanged?.Invoke(null, EventArgs.Empty);
        }

        public static void ApplyThemeToWindow(Window window)
        {
            if (window == null) return;
            window.SetResourceReference(Control.BackgroundProperty, "BgCanvasBrush");
            window.SetResourceReference(Control.ForegroundProperty, "TextPrimaryBrush");
        }

        public static void UpdateApplicationResources()
        {
            var res = Application.Current?.Resources;
            if (res == null) return;

            if (IsDarkTheme)
            {
                SetBrushResource(res, "BgCanvasBrush", "#1E1E1E");
                SetBrushResource(res, "BgPanelBrush", "#252526");
                SetBrushResource(res, "BgHeaderBrush", "#2D2D30");
                SetBrushResource(res, "BgSubtleBrush", "#2A2D2E");
                SetBrushResource(res, "BorderLineBrush", "#3E3E42");
                SetBrushResource(res, "BorderLightBrush", "#333337");
                SetBrushResource(res, "AccentBlueBrush", "#60A5FA");
                SetBrushResource(res, "AccentBlueHoverBrush", "#93C5FD");
                SetBrushResource(res, "TabSelectedHoverBrush", "#2A4365");
                SetBrushResource(res, "TextPrimaryBrush", "#F3F2F1");
                SetBrushResource(res, "TextSecondaryBrush", "#CBD5E1");
                SetBrushResource(res, "TextMutedBrush", "#94A3B8");
                SetBrushResource(res, "ControlBgBrush", "#2D2D30");
                SetBrushResource(res, "ControlHoverBrush", "#3E3E42");
                SetBrushResource(res, "ControlPressedBrush", "#4E4E52");
                SetBrushResource(res, "InputBgBrush", "#1E1E1E");
                SetBrushResource(res, "InputReadOnlyBgBrush", "#252526");
                SetBrushResource(res, "GridRowAltBrush", "#2A2D2E");
                SetBrushResource(res, "GridRowHoverBrush", "#37373D");
                SetBrushResource(res, "GridRowSelectedBrush", "#094771");
                SetBrushResource(res, "GridRowSelectedTextBrush", "#FFFFFF");
                SetBrushResource(res, SystemColors.WindowBrushKey, "#252526");
                SetBrushResource(res, SystemColors.ControlTextBrushKey, "#F3F2F1");
                SetBrushResource(res, SystemColors.HighlightBrushKey, "#094771");
                SetBrushResource(res, SystemColors.HighlightTextBrushKey, "#FFFFFF");
            }
            else
            {
                SetBrushResource(res, "BgCanvasBrush", "#F3F4F6");
                SetBrushResource(res, "BgPanelBrush", "#FFFFFF");
                SetBrushResource(res, "BgHeaderBrush", "#F8FAFC");
                SetBrushResource(res, "BgSubtleBrush", "#F9FAFB");
                SetBrushResource(res, "BorderLineBrush", "#D1D5DB");
                SetBrushResource(res, "BorderLightBrush", "#E5E7EB");
                SetBrushResource(res, "AccentBlueBrush", "#0F6CBD");
                SetBrushResource(res, "AccentBlueHoverBrush", "#115EA3");
                SetBrushResource(res, "TabSelectedHoverBrush", "#E0EEFA");
                SetBrushResource(res, "TextPrimaryBrush", "#111827");
                SetBrushResource(res, "TextSecondaryBrush", "#4B5563");
                SetBrushResource(res, "TextMutedBrush", "#6B7280");
                SetBrushResource(res, "ControlBgBrush", "#FFFFFF");
                SetBrushResource(res, "ControlHoverBrush", "#EBF3FC");
                SetBrushResource(res, "ControlPressedBrush", "#E5E7EB");
                SetBrushResource(res, "InputBgBrush", "#FFFFFF");
                SetBrushResource(res, "InputReadOnlyBgBrush", "#F3F4F6");
                SetBrushResource(res, "GridRowAltBrush", "#F9FAFB");
                SetBrushResource(res, "GridRowHoverBrush", "#DCEEFE");
                SetBrushResource(res, "GridRowSelectedBrush", "#DBEAFE");
                SetBrushResource(res, "GridRowSelectedTextBrush", "#1E3A8A");
                SetBrushResource(res, SystemColors.WindowBrushKey, "#FFFFFF");
                SetBrushResource(res, SystemColors.ControlTextBrushKey, "#111827");
                SetBrushResource(res, SystemColors.HighlightBrushKey, "#DBEAFE");
                SetBrushResource(res, SystemColors.HighlightTextBrushKey, "#1E3A8A");
            }
        }

        private static void SetBrushResource(ResourceDictionary res, object key, string hex)
        {
            var color = (Color)ColorConverter.ConvertFromString(hex);
            res[key] = new SolidColorBrush(color);
        }
    }
}
