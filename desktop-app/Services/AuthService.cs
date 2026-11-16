using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using YMInc.StoreDeploymentApp.Models;

namespace YMInc.StoreDeploymentApp.Services
{
    public class AuthService
    {
        private static readonly DatabaseService _dbService = new();

        // Secure session cache for users who have previously authenticated against the live database
        private static readonly Dictionary<string, User> _authenticatedSessionCache = new(StringComparer.OrdinalIgnoreCase);

        static AuthService()
        {
            // Zero hardcoded credentials or demo accounts in production binaries
        }

        public static User? CurrentUser { get; private set; }

        /// <summary>
        /// Asynchronously authenticates a user using database-backed Salt and Pepper verification.
        /// Falls back to secure local cache if PostgreSQL database is unreachable.
        /// </summary>
        public static async Task<(bool Success, string Message, User? User)> LoginAsync(string username, string password)
        {
            if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(password))
            {
                return (false, "Please enter both username and password.", null);
            }

            string cleanUsername = username.Trim();

            // 1. Attempt database-backed Salt & Pepper authentication
            try
            {
                var dbUser = await _dbService.GetUserByUsernameOrEmailAsync(cleanUsername);
                if (dbUser != null)
                {
                    if (!dbUser.IsActive)
                    {
                        return (false, "This account is inactive or disabled. Please contact your administrator.", null);
                    }

                    bool passwordValid = PasswordSecurityService.VerifyPassword(
                        password, 
                        dbUser.PasswordHash, 
                        dbUser.PasswordSalt, 
                        dbUser.Iterations);

                    if (passwordValid)
                    {
                        _ = _dbService.RecordUserLoginAsync(dbUser.UserId);
                        CurrentUser = dbUser;
                        // Cache authenticated identity for scoped offline resilience during network dropouts
                        _authenticatedSessionCache[cleanUsername] = dbUser;
                        if (!string.IsNullOrWhiteSpace(dbUser.Email))
                            _authenticatedSessionCache[dbUser.Email] = dbUser;

                        return (true, "Authentication successful (Verified via Neon PostgreSQL).", dbUser);
                    }
                    else
                    {
                        _ = _dbService.RecordFailedLoginAttemptAsync(cleanUsername);
                        return (false, "Invalid credentials. Please verify your username and password.", null);
                    }
                }
            }
            catch
            {
                // Database query failed; fall through to offline cache
            }

            // 2. Offline fallback authentication for previously authenticated session only
            if (_authenticatedSessionCache.TryGetValue(cleanUsername, out var localUser))
            {
                bool localValid = PasswordSecurityService.VerifyPassword(
                    password,
                    localUser.PasswordHash,
                    localUser.PasswordSalt,
                    localUser.Iterations);

                if (localValid)
                {
                    CurrentUser = localUser;
                    return (true, "Authentication successful (Offline Cached Session).", localUser);
                }
            }

            return (false, "Invalid credentials. Please verify your corporate username and password.", null);
        }

        /// <summary>
        /// Synchronous wrapper for LoginAsync for legacy call-sites.
        /// </summary>
        public static (bool Success, string Message, User? User) Login(string username, string password)
        {
            try
            {
                return Task.Run(() => LoginAsync(username, password)).GetAwaiter().GetResult();
            }
            catch (Exception ex)
            {
                return (false, $"Authentication error: {ex.Message}", null);
            }
        }

        /// <summary>
        /// Resets a user's password in the database using Salt and Pepper cryptography with account ownership verification.
        /// </summary>
        public static async Task<(bool Success, string Message)> ResetPasswordAsync(string usernameOrEmail, string verificationSecret, string newPassword)
        {
            if (string.IsNullOrWhiteSpace(usernameOrEmail))
            {
                return (false, "Please enter your username or registered corporate email.");
            }

            if (string.IsNullOrWhiteSpace(verificationSecret))
            {
                return (false, "Please enter your current password or an authorized IT reset token to establish account ownership.");
            }

            if (!PasswordSecurityService.ValidatePassword(newPassword, out var validationError))
            {
                return (false, validationError);
            }

            try
            {
                var result = await _dbService.ResetUserPasswordAsync(usernameOrEmail, verificationSecret, newPassword);
                if (result.Success)
                {
                    // Invalidate or update local cache if present
                    if (_authenticatedSessionCache.TryGetValue(usernameOrEmail.Trim(), out var cached))
                    {
                        PasswordSecurityService.HashNewPassword(newPassword, out string salt, out string hash);
                        cached.PasswordHash = hash;
                        cached.PasswordSalt = salt;
                    }
                }
                return result;
            }
            catch (Exception ex)
            {
                return (false, $"Failed to reset password: {ex.Message}");
            }
        }

        public static void Logout()
        {
            CurrentUser = null;
        }

        public static IReadOnlyList<User> GetInternalTeam() => _authenticatedSessionCache.Values.Distinct().ToList().AsReadOnly();
    }
}
