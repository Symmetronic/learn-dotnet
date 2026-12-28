using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class NoCommentsAnalyzer : CodingStandardsAnalyzer
{
    private static readonly DiagnosticDescriptor _rule = Rule.Create(
        "STD0001",
        "Do not write comments",
        "State it in code: a name, a method or a test. Put the reason behind a decision in the commit message."
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [_rule];

    protected override void RegisterActions(AnalysisContext context) =>
        context.RegisterSyntaxTreeAction(ReportComments);

    private static void ReportComments(SyntaxTreeAnalysisContext context)
    {
        var comments = context
            .Tree.GetRoot(context.CancellationToken)
            .DescendantTrivia()
            .Where(IsComment);
        foreach (var comment in comments)
        {
            context.ReportDiagnostic(Diagnostic.Create(_rule, comment.GetLocation()));
        }
    }

    private static bool IsComment(SyntaxTrivia trivia) =>
        trivia.Kind()
            is SyntaxKind.SingleLineCommentTrivia
                or SyntaxKind.MultiLineCommentTrivia
                or SyntaxKind.SingleLineDocumentationCommentTrivia
                or SyntaxKind.MultiLineDocumentationCommentTrivia;
}
