using System;
using System.Threading.Tasks;
using System.Windows;
using YMInc.StoreDeploymentApp.Services;

namespace YMInc.StoreDeploymentApp.Views
{
    public partial class MallRulesWindow : Window
    {
        private string? _pendingMallCode;

        public MallRulesWindow()
        {
            InitializeComponent();
            ThemeService.ThemeChanged += (s, e) => ThemeService.ApplyThemeToWindow(this);
            Loaded += (s, e) =>
            {
                ThemeService.ApplyThemeToWindow(this);
                if (!string.IsNullOrEmpty(_pendingMallCode))
                {
                    _ = SelectMallWhenReadyAsync(_pendingMallCode);
                }
            };
        }

        public MallRulesWindow(string? initialMallCode) : this()
        {
            _pendingMallCode = initialMallCode;
        }

        public void SelectMall(string mallCode)
        {
            if (string.IsNullOrWhiteSpace(mallCode)) return;
            _pendingMallCode = mallCode;
            MallRulesControl.SelectMall(mallCode);
            _ = SelectMallWhenReadyAsync(mallCode);
        }

        private async Task SelectMallWhenReadyAsync(string mallCode)
        {
            for (int i = 0; i < 20; i++)
            {
                await Task.Delay(150);
                if (!IsLoaded) return;
                if (MallRulesControl.MallsGrid?.SelectedItem is Models.MallProperty selected &&
                    selected.MallCode.Equals(mallCode, StringComparison.OrdinalIgnoreCase))
                {
                    return;
                }
                MallRulesControl.SelectMall(mallCode);
            }
        }
    }
}
