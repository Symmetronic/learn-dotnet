using System.Collections.Immutable;
using System.Globalization;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class NoMagicNumbersAnalyzer : CodingStandardsAnalyzer
{
    private static readonly DiagnosticDescriptor _rule = Rule.Create(
        "STD0002",
        "Do not use magic numbers",
        "Give {0} a name: move it into a const, a static readonly field or an enum"
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [_rule];

    protected override void RegisterActions(AnalysisContext context) =>
        context.RegisterSyntaxNodeAction(ReportMagicNumber, SyntaxKind.NumericLiteralExpression);

    private static void ReportMagicNumber(SyntaxNodeAnalysisContext context)
    {
        var literal = (LiteralExpressionSyntax)context.Node;
        if (IsSelfExplanatory(literal) || HasName(literal))
        {
            return;
        }
        context.ReportDiagnostic(
            Diagnostic.Create(_rule, literal.GetLocation(), literal.Token.Text)
        );
    }

    private static bool IsSelfExplanatory(LiteralExpressionSyntax literal) =>
        Convert.ToDouble(literal.Token.Value, CultureInfo.InvariantCulture) is 0 or 1;

    private static bool HasName(SyntaxNode literal) =>
        literal
            .Ancestors()
            .TakeWhile(node => node is not AnonymousFunctionExpressionSyntax)
            .Any(node =>
                node switch
                {
                    AttributeSyntax or EnumMemberDeclarationSyntax => true,
                    FieldDeclarationSyntax field => IsConstant(field.Modifiers),
                    LocalDeclarationStatementSyntax local => local.IsConst,
                    _ => false,
                }
            );

    private static bool IsConstant(SyntaxTokenList modifiers) =>
        modifiers.Any(SyntaxKind.ConstKeyword)
        || (modifiers.Any(SyntaxKind.StaticKeyword) && modifiers.Any(SyntaxKind.ReadOnlyKeyword));
}
