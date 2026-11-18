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
        public static string ToggleButtonText => IsDarkTheme ? "Light theme" : "Dark theme";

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
                SetBrushResource(res, "BgCanvasBrush", "#0B0D12");
                SetBrushResource(res, "BgPanelBrush", "#14171F");
                SetBrushResource(res, "BgHeaderBrush", "#181B24");
                SetBrushResource(res, "BgSubtleBrush", "#1B1F2A");
                SetBrushResource(res, "BorderLineBrush", "#262B36");
                SetBrushResource(res, "BorderLightBrush", "#20242E");
                SetBrushResource(res, "AccentBlueBrush", "#6366F1");
                SetBrushResource(res, "AccentBlueHoverBrush", "#4F46E5");
                SetBrushResource(res, "TabSelectedHoverBrush", "#232A4D");
                SetBrushResource(res, "TextPrimaryBrush", "#E5E7EB");
                SetBrushResource(res, "TextSecondaryBrush", "#A1A8B8");
                SetBrushResource(res, "TextMutedBrush", "#7C8496");
                SetBrushResource(res, "SectionLabelBrush", "#7C8496");
                SetBrushResource(res, "StatusGreenBrush", "#4ADE80");
                SetBrushResource(res, "StatusAmberBrush", "#FBBF24");
                SetBrushResource(res, "StatusRedBrush", "#F87171");
                SetBrushResource(res, "PillBgBrush", "#1F2430");
                SetBrushResource(res, "PillTextBrush", "#E5E7EB");
                SetBrushResource(res, "ControlBgBrush", "#181B24");
                SetBrushResource(res, "ControlHoverBrush", "#1F2430");
                SetBrushResource(res, "ControlPressedBrush", "#262B36");
                SetBrushResource(res, "InputBgBrush", "#0F1218");
                SetBrushResource(res, "InputReadOnlyBgBrush", "#14171F");
                SetBrushResource(res, "GridRowAltBrush", "#14171F");
                SetBrushResource(res, "GridRowHoverBrush", "#1A1E28");
                SetBrushResource(res, "GridRowSelectedBrush", "#232A4D");
                SetBrushResource(res, "GridRowSelectedTextBrush", "#FFFFFF");
                SetBrushResource(res, SystemColors.WindowBrushKey, "#14171F");
                SetBrushResource(res, SystemColors.ControlTextBrushKey, "#E5E7EB");
                SetBrushResource(res, SystemColors.HighlightBrushKey, "#232A4D");
                SetBrushResource(res, SystemColors.HighlightTextBrushKey, "#FFFFFF");
            }
            else
            {
                SetBrushResource(res, "BgCanvasBrush", "#F7F8FA");
                SetBrushResource(res, "BgPanelBrush", "#FFFFFF");
                SetBrushResource(res, "BgHeaderBrush", "#FBFBFC");
                SetBrushResource(res, "BgSubtleBrush", "#F3F4F6");
                SetBrushResource(res, "BorderLineBrush", "#E5E7EB");
                SetBrushResource(res, "BorderLightBrush", "#EEF0F3");
                SetBrushResource(res, "AccentBlueBrush", "#4F46E5");
                SetBrushResource(res, "AccentBlueHoverBrush", "#4338CA");
                SetBrushResource(res, "TabSelectedHoverBrush", "#EEF2FF");
                SetBrushResource(res, "TextPrimaryBrush", "#0F172A");
                SetBrushResource(res, "TextSecondaryBrush", "#475569");
                SetBrushResource(res, "TextMutedBrush", "#64748B");
                SetBrushResource(res, "SectionLabelBrush", "#64748B");
                SetBrushResource(res, "StatusGreenBrush", "#15803D");
                SetBrushResource(res, "StatusAmberBrush", "#B45309");
                SetBrushResource(res, "StatusRedBrush", "#DC2626");
                SetBrushResource(res, "PillBgBrush", "#F1F5F9");
                SetBrushResource(res, "PillTextBrush", "#334155");
                SetBrushResource(res, "ControlBgBrush", "#FFFFFF");
                SetBrushResource(res, "ControlHoverBrush", "#F5F5FF");
                SetBrushResource(res, "ControlPressedBrush", "#E5E7EB");
                SetBrushResource(res, "InputBgBrush", "#FFFFFF");
                SetBrushResource(res, "InputReadOnlyBgBrush", "#F3F4F6");
                SetBrushResource(res, "GridRowAltBrush", "#FFFFFF");
                SetBrushResource(res, "GridRowHoverBrush", "#F8F9FC");
                SetBrushResource(res, "GridRowSelectedBrush", "#EEF2FF");
                SetBrushResource(res, "GridRowSelectedTextBrush", "#0F172A");
                SetBrushResource(res, SystemColors.WindowBrushKey, "#FFFFFF");
                SetBrushResource(res, SystemColors.ControlTextBrushKey, "#0F172A");
                SetBrushResource(res, SystemColors.HighlightBrushKey, "#EEF2FF");
                SetBrushResource(res, SystemColors.HighlightTextBrushKey, "#0F172A");
            }
        }

        private static void SetBrushResource(ResourceDictionary res, object key, string hex)
        {
            var color = (Color)ColorConverter.ConvertFromString(hex);
            res[key] = new SolidColorBrush(color);
        }
    }
}
