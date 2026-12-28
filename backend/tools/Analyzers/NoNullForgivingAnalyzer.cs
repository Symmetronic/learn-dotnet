using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class NoNullForgivingAnalyzer : CodingStandardsAnalyzer
{
    private static readonly DiagnosticDescriptor _rule = Rule.Create(
        "STD0008",
        "Do not use the null-forgiving operator",
        "Handle null explicitly or change the type so that it cannot be null"
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [_rule];

    protected override void RegisterActions(AnalysisContext context) =>
        context.RegisterSyntaxNodeAction(
            ReportNullForgivingOperator,
            SyntaxKind.SuppressNullableWarningExpression
        );

    private static void ReportNullForgivingOperator(SyntaxNodeAnalysisContext context) =>
        context.ReportDiagnostic(Diagnostic.Create(_rule, context.Node.GetLocation()));
}
