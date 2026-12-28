using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

internal static class ProjectKind
{
    public static bool IsModule(AnalyzerOptions options) => IsSet(options, "IsModule");

    public static bool IsAdapter(AnalyzerOptions options) => IsSet(options, "IsAdapter");

    private static bool IsSet(AnalyzerOptions options, string property) =>
        options.AnalyzerConfigOptionsProvider.GlobalOptions.TryGetValue(
            $"build_property.{property}",
            out var value
        ) && string.Equals(value, "true", StringComparison.OrdinalIgnoreCase);
}
