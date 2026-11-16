using System;
using System.IO;
using System.Runtime.CompilerServices;

namespace YMInc.Tests
{
    public static class TestInitializer
    {
        [ModuleInitializer]
        public static void Initialize()
        {
            string[] searchRoots = { AppDomain.CurrentDomain.BaseDirectory, Directory.GetCurrentDirectory() };
            foreach (var root in searchRoots)
            {
                string? currentDir = root;
                for (int i = 0; i < 12 && currentDir != null; i++)
                {
                    string envFile = Path.Combine(currentDir, ".env");
                    if (File.Exists(envFile))
                    {
                        foreach (var line in File.ReadAllLines(envFile))
                        {
                            var trimmed = line.Trim();
                            if (trimmed.StartsWith("#") || !trimmed.Contains('='))
                                continue;

                            var parts = trimmed.Split('=', 2);
                            var key = parts[0].Trim();
                            var val = parts[1].Trim('"', '\'', ' ');

                            if (!string.IsNullOrEmpty(key) && string.IsNullOrEmpty(Environment.GetEnvironmentVariable(key)))
                            {
                                Environment.SetEnvironmentVariable(key, val);
                            }
                        }
                        return;
                    }
                    var parent = Directory.GetParent(currentDir);
                    currentDir = parent?.FullName;
                }
            }
        }
    }
}
