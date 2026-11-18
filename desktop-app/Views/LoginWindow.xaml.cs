using System;
using System.Windows;
using YMInc.StoreDeploymentApp.Services;

namespace YMInc.StoreDeploymentApp.Views
{
    public partial class LoginWindow : Window
    {
        public LoginWindow()
        {
            InitializeComponent();
            UpdateThemeButtonLabel();
            try
            {
                EnvironmentHelper.ApplyBadge(LoginEnvBadge, LoginEnvBadgeText, new DatabaseService());
            }
            catch
            {
                // Badge is informational only; never block sign-in.
            }
            Loaded += (s, e) => ThemeService.ApplyThemeToWindow(this);
            EventHandler themeHandler = (s, e) =>
            {
                UpdateThemeButtonLabel();
                ThemeService.ApplyThemeToWindow(this);
            };
            ThemeService.ThemeChanged += themeHandler;
            Closed += (s, e) => ThemeService.ThemeChanged -= themeHandler;
        }

        private void ThemeToggleButton_Click(object sender, RoutedEventArgs e)
        {
            ThemeService.ToggleTheme();
            UpdateThemeButtonLabel();
        }

        private void UpdateThemeButtonLabel()
        {
            if (ThemeToggleButton != null)
            {
                ThemeToggleButton.Content = ThemeService.ToggleButtonText;
            }
        }

        private void SignInButton_Click(object sender, RoutedEventArgs e)
        {
            AttemptLogin(UsernameTextBox.Text, PasswordBox.Password);
        }

        private void QuickLoginPM_Click(object sender, RoutedEventArgs e)
        {
            UsernameTextBox.Text = "pm";
            PasswordBox.Password = "pm123";
        }

        private void QuickLoginPA_Click(object sender, RoutedEventArgs e)
        {
            UsernameTextBox.Text = "pa";
            PasswordBox.Password = "pa123";
        }

        private void QuickLoginTech_Click(object sender, RoutedEventArgs e)
        {
            UsernameTextBox.Text = "ps1";
            PasswordBox.Password = "ps123";
        }

        private void ForgotPasswordButton_Click(object sender, RoutedEventArgs e)
        {
            var resetWin = new ResetPasswordWindow(UsernameTextBox.Text)
            {
                Owner = this
            };

            if (resetWin.ShowDialog() == true && !string.IsNullOrWhiteSpace(resetWin.ResetUsername))
            {
                UsernameTextBox.Text = resetWin.ResetUsername;
                PasswordBox.Password = string.Empty;
                PasswordBox.Focus();
                ErrorBanner.Visibility = Visibility.Collapsed;
            }
        }

        private async void AttemptLogin(string username, string password)
        {
            try
            {
                LaunchButton.IsEnabled = false;
                LaunchButton.Content = "Verifying...";
                ErrorBanner.Visibility = Visibility.Collapsed;

                var (success, message, user) = await AuthService.LoginAsync(username, password);
                if (success && user != null)
                {
                    var mainWindow = new MainWindow(user);
                    Application.Current.MainWindow = mainWindow;
                    mainWindow.Show();
                    Close();
                }
                else
                {
                    ErrorText.Text = message;
                    ErrorBanner.Visibility = Visibility.Visible;
                }
            }
            catch (Exception ex)
            {
                ErrorText.Text = $"Error opening workspace: {ex.Message}";
                ErrorBanner.Visibility = Visibility.Visible;
            }
            finally
            {
                LaunchButton.IsEnabled = true;
                LaunchButton.Content = "Sign In";
            }
        }
    }
}
