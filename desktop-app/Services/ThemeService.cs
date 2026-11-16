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
                SetBrushResource(res, "AccentBlueBrush", "#0F6CBD");
                SetBrushResource(res, "AccentBlueHoverBrush", "#115EA3");
                SetBrushResource(res, "TabSelectedHoverBrush", "#1E3A5F");
                SetBrushResource(res, "TextPrimaryBrush", "#F3F2F1");
                SetBrushResource(res, "TextSecondaryBrush", "#CBD5E1");
                SetBrushResource(res, "TextMutedBrush", "#94A3B8");
                SetBrushResource(res, "SectionLabelBrush", "#94A3B8");
                SetBrushResource(res, "StatusGreenBrush", "#4ADE80");
                SetBrushResource(res, "StatusAmberBrush", "#FBBF24");
                SetBrushResource(res, "StatusRedBrush", "#F87171");
                SetBrushResource(res, "PillBgBrush", "#2D2D30");
                SetBrushResource(res, "PillTextBrush", "#E5E7EB");
                SetBrushResource(res, "ControlBgBrush", "#2D2D30");
                SetBrushResource(res, "ControlHoverBrush", "#3E3E42");
                SetBrushResource(res, "ControlPressedBrush", "#4E4E52");
                SetBrushResource(res, "InputBgBrush", "#1E1E1E");
                SetBrushResource(res, "InputReadOnlyBgBrush", "#252526");
                SetBrushResource(res, "GridRowAltBrush", "#252526");
                SetBrushResource(res, "GridRowHoverBrush", "#2D2D30");
                SetBrushResource(res, "GridRowSelectedBrush", "#1E3A5F");
                SetBrushResource(res, "GridRowSelectedTextBrush", "#FFFFFF");
                SetBrushResource(res, SystemColors.WindowBrushKey, "#252526");
                SetBrushResource(res, SystemColors.ControlTextBrushKey, "#F3F2F1");
                SetBrushResource(res, SystemColors.HighlightBrushKey, "#1E3A5F");
                SetBrushResource(res, SystemColors.HighlightTextBrushKey, "#FFFFFF");
            }
            else
            {
                SetBrushResource(res, "BgCanvasBrush", "#F5F6F8");
                SetBrushResource(res, "BgPanelBrush", "#FFFFFF");
                SetBrushResource(res, "BgHeaderBrush", "#F5F6F8");
                SetBrushResource(res, "BgSubtleBrush", "#F9FAFB");
                SetBrushResource(res, "BorderLineBrush", "#E3E6EA");
                SetBrushResource(res, "BorderLightBrush", "#EEF0F2");
                SetBrushResource(res, "AccentBlueBrush", "#0F6CBD");
                SetBrushResource(res, "AccentBlueHoverBrush", "#0C5AA0");
                SetBrushResource(res, "TabSelectedHoverBrush", "#E8F1FB");
                SetBrushResource(res, "TextPrimaryBrush", "#111827");
                SetBrushResource(res, "TextSecondaryBrush", "#5B6470");
                SetBrushResource(res, "TextMutedBrush", "#6B7280");
                SetBrushResource(res, "SectionLabelBrush", "#5B6470");
                SetBrushResource(res, "StatusGreenBrush", "#107C10");
                SetBrushResource(res, "StatusAmberBrush", "#9D5D00");
                SetBrushResource(res, "StatusRedBrush", "#C42B1C");
                SetBrushResource(res, "PillBgBrush", "#EEF0F2");
                SetBrushResource(res, "PillTextBrush", "#374151");
                SetBrushResource(res, "ControlBgBrush", "#FFFFFF");
                SetBrushResource(res, "ControlHoverBrush", "#E8F1FB");
                SetBrushResource(res, "ControlPressedBrush", "#E3E6EA");
                SetBrushResource(res, "InputBgBrush", "#FFFFFF");
                SetBrushResource(res, "InputReadOnlyBgBrush", "#F5F6F8");
                SetBrushResource(res, "GridRowAltBrush", "#FFFFFF");
                SetBrushResource(res, "GridRowHoverBrush", "#F5F6F8");
                SetBrushResource(res, "GridRowSelectedBrush", "#E8F1FB");
                SetBrushResource(res, "GridRowSelectedTextBrush", "#111827");
                SetBrushResource(res, SystemColors.WindowBrushKey, "#FFFFFF");
                SetBrushResource(res, SystemColors.ControlTextBrushKey, "#111827");
                SetBrushResource(res, SystemColors.HighlightBrushKey, "#E8F1FB");
                SetBrushResource(res, SystemColors.HighlightTextBrushKey, "#111827");
            }
        }

        private static void SetBrushResource(ResourceDictionary res, object key, string hex)
        {
            var color = (Color)ColorConverter.ConvertFromString(hex);
            res[key] = new SolidColorBrush(color);
        }
    }
}
