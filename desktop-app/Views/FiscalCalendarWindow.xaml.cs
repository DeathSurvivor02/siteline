using System.Windows;
using YMInc.StoreDeploymentApp.Services;

namespace YMInc.StoreDeploymentApp.Views
{
    public partial class FiscalCalendarWindow : Window
    {
        public FiscalCalendarWindow(int initialFiscalWeek = 41)
        {
            InitializeComponent();
            CalendarControl.SyncWeek(initialFiscalWeek);
            ThemeService.ThemeChanged += (s, e) => ThemeService.ApplyThemeToWindow(this);
            Loaded += (s, e) => ThemeService.ApplyThemeToWindow(this);
        }
    }
}
