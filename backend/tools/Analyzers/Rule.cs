using Microsoft.CodeAnalysis;

namespace Analyzers;

internal static class Rule
{
    private const string Category = "CodingStandards";

    public static DiagnosticDescriptor Create(string id, string title, string message) =>
        Create(id, title, message, WellKnownDiagnosticTags.NotConfigurable);

    public static DiagnosticDescriptor CreateUnsuppressible(
        string id,
        string title,
        string message
    ) =>
        Create(
            id,
            title,
            message,
            WellKnownDiagnosticTags.NotConfigurable,
            WellKnownDiagnosticTags.Compiler
        );

    public static DiagnosticDescriptor CreateForCompilation(
        string id,
        string title,
        string message
    ) =>
        Create(
            id,
            title,
            message,
            WellKnownDiagnosticTags.NotConfigurable,
            WellKnownDiagnosticTags.CompilationEnd
        );

    private static DiagnosticDescriptor Create(
        string id,
        string title,
        string message,
        params string[] customTags
    ) =>
        new(
            id,
            title,
            message,
            Category,
            DiagnosticSeverity.Error,
            isEnabledByDefault: true,
            customTags: customTags
        );
}
