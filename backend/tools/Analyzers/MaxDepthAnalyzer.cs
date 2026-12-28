using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class MaxDepthAnalyzer : CodingStandardsAnalyzer
{
    private const int MaxDepth = 3;

    private static readonly DiagnosticDescriptor _rule = Rule.Create(
        "STD0004",
        "Do not nest code deeply",
        "Reduce the nesting from {0} to at most {1} levels: return early or extract a method"
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [_rule];

    protected override void RegisterActions(AnalysisContext context)
    {
        context.RegisterSyntaxNodeAction(
            ReportDeepNesting,
            SyntaxKind.IfStatement,
            SyntaxKind.SwitchStatement,
            SyntaxKind.TryStatement,
            SyntaxKind.ForStatement,
            SyntaxKind.ForEachStatement,
            SyntaxKind.ForEachVariableStatement,
            SyntaxKind.WhileStatement,
            SyntaxKind.DoStatement,
            SyntaxKind.UsingStatement,
            SyntaxKind.LockStatement,
            SyntaxKind.FixedStatement
        );
    }

    private static void ReportDeepNesting(SyntaxNodeAnalysisContext context)
    {
        if (!AddsLevel(context.Node))
        {
            return;
        }
        var depth = context.Node.AncestorsAndSelf().TakeWhile(IsInSameFunction).Count(AddsLevel);
        if (depth > MaxDepth)
        {
            context.ReportDiagnostic(
                Diagnostic.Create(
                    _rule,
                    context.Node.GetFirstToken().GetLocation(),
                    depth,
                    MaxDepth
                )
            );
        }
    }

    private static bool IsInSameFunction(SyntaxNode node) =>
        node
            is not (
                AnonymousFunctionExpressionSyntax
                or LocalFunctionStatementSyntax
                or MemberDeclarationSyntax
            );

    private static bool AddsLevel(SyntaxNode node) =>
        node switch
        {
            IfStatementSyntax => node.Parent is not ElseClauseSyntax,
            SwitchStatementSyntax
            or TryStatementSyntax
            or ForStatementSyntax
            or CommonForEachStatementSyntax
            or WhileStatementSyntax
            or DoStatementSyntax
            or UsingStatementSyntax
            or LockStatementSyntax
            or FixedStatementSyntax => true,
            _ => false,
        };
}
