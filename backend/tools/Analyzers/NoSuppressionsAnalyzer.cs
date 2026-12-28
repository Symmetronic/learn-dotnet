using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class NoSuppressionsAnalyzer : CodingStandardsAnalyzer
{
    private static readonly DiagnosticDescriptor _rule = Rule.CreateUnsuppressible(
        "STD0003",
        "Do not suppress checks",
        "Remove {0} and fix the code that the check reports"
    );

    private static readonly ImmutableHashSet<string> _suppressionAttributes =
        ImmutableHashSet.Create(
            StringComparer.Ordinal,
            "System.Diagnostics.CodeAnalysis.SuppressMessageAttribute",
            "System.Diagnostics.CodeAnalysis.UnconditionalSuppressMessageAttribute"
        );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [_rule];

    protected override void RegisterActions(AnalysisContext context)
    {
        context.RegisterSyntaxTreeAction(ReportDirectives);
        context.RegisterSyntaxNodeAction(ReportAttribute, SyntaxKind.Attribute);
    }

    private static void ReportDirectives(SyntaxTreeAnalysisContext context)
    {
        var directives = context
            .Tree.GetRoot(context.CancellationToken)
            .DescendantTrivia()
            .Select(trivia => trivia.GetStructure())
            .Where(IsSuppression);
        foreach (var directive in directives.OfType<DirectiveTriviaSyntax>())
        {
            context.ReportDiagnostic(
                Diagnostic.Create(_rule, directive.GetLocation(), directive.ToString().Trim())
            );
        }
    }

    private static bool IsSuppression(SyntaxNode? directive) =>
        directive switch
        {
            PragmaWarningDirectiveTriviaSyntax pragma => pragma.DisableOrRestoreKeyword.IsKind(
                SyntaxKind.DisableKeyword
            ),
            NullableDirectiveTriviaSyntax nullable => nullable.SettingToken.IsKind(
                SyntaxKind.DisableKeyword
            ),
            _ => false,
        };

    private static void ReportAttribute(SyntaxNodeAnalysisContext context)
    {
        var attribute = context.SemanticModel.GetTypeInfo(context.Node, context.CancellationToken);
        if (_suppressionAttributes.Contains(attribute.Type?.ToDisplayString() ?? string.Empty))
        {
            context.ReportDiagnostic(
                Diagnostic.Create(_rule, context.Node.GetLocation(), context.Node.ToString())
            );
        }
    }
}
