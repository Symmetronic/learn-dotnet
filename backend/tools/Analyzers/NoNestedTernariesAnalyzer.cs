using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class NoNestedTernariesAnalyzer : CodingStandardsAnalyzer
{
    private static readonly DiagnosticDescriptor _rule = Rule.Create(
        "STD0005",
        "Do not nest conditional expressions",
        "Use a switch expression or extract the inner condition into a named variable or method"
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [_rule];

    protected override void RegisterActions(AnalysisContext context) =>
        context.RegisterSyntaxNodeAction(ReportNestedTernary, SyntaxKind.ConditionalExpression);

    private static void ReportNestedTernary(SyntaxNodeAnalysisContext context)
    {
        var parent = context
            .Node.Ancestors()
            .First(node => node is not ParenthesizedExpressionSyntax);
        if (parent is ConditionalExpressionSyntax)
        {
            context.ReportDiagnostic(Diagnostic.Create(_rule, context.Node.GetLocation()));
        }
    }
}
