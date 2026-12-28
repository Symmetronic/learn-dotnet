using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers.Tests;

internal static class AnalyzerRunner
{
    private static readonly ImmutableArray<MetadataReference> _references =
    [
        MetadataReference.CreateFromFile(typeof(object).Assembly.Location),
    ];

    private static readonly CSharpParseOptions _parseOptions = new(
        LanguageVersion.Latest,
        DocumentationMode.Diagnose
    );

    private static readonly CSharpCompilationOptions _compilationOptions = new(
        OutputKind.DynamicallyLinkedLibrary,
        nullableContextOptions: NullableContextOptions.Enable
    );

    public static async Task<IReadOnlyList<string>> ReportedRules<TAnalyzer>(
        string source,
        string path = "Source.cs",
        params AdditionalText[] additionalFiles
    )
        where TAnalyzer : DiagnosticAnalyzer, new()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        var compilation = CSharpCompilation.Create(
            "Fixture",
            [
                CSharpSyntaxTree.ParseText(
                    source,
                    _parseOptions,
                    path,
                    cancellationToken: cancellationToken
                ),
            ],
            _references,
            _compilationOptions
        );
        Assert.Empty(
            compilation
                .GetDiagnostics(cancellationToken)
                .Where(diagnostic => diagnostic.Severity == DiagnosticSeverity.Error)
        );

        var diagnostics = await compilation
            .WithAnalyzers([new TAnalyzer()], new AnalyzerOptions([.. additionalFiles]))
            .GetAnalyzerDiagnosticsAsync(cancellationToken);

        return [.. diagnostics.Select(diagnostic => diagnostic.Id)];
    }
}
