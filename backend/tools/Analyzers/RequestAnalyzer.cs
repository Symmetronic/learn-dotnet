using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class RequestAnalyzer : CodingStandardsAnalyzer
{
    private const string RequestSuffix = "Request";

    private static readonly DiagnosticDescriptor _rule = Rule.Create(
        "STD0012",
        "Declare requests as records with required properties",
        "{0} must be a record without constructor parameters whose properties are all required: attributes on constructor parameters are missing in the OpenAPI description, and missing optional values pass unnoticed"
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [_rule];

    protected override void RegisterActions(AnalysisContext context) =>
        context.RegisterSyntaxNodeAction(
            ReportRequest,
            SyntaxKind.ClassDeclaration,
            SyntaxKind.StructDeclaration,
            SyntaxKind.RecordDeclaration,
            SyntaxKind.RecordStructDeclaration
        );

    private static void ReportRequest(SyntaxNodeAnalysisContext context)
    {
        var declaration = (TypeDeclarationSyntax)context.Node;
        if (
            declaration.Identifier.Text.EndsWith(RequestSuffix, StringComparison.Ordinal)
            && !IsRecordWithRequiredProperties(declaration)
        )
        {
            context.ReportDiagnostic(
                Diagnostic.Create(
                    _rule,
                    declaration.Identifier.GetLocation(),
                    declaration.Identifier.Text
                )
            );
        }
    }

    private static bool IsRecordWithRequiredProperties(TypeDeclarationSyntax declaration) =>
        declaration is RecordDeclarationSyntax { ParameterList: null }
        && declaration
            .Members.OfType<PropertyDeclarationSyntax>()
            .Where(IsSetByCaller)
            .All(property => property.Modifiers.Any(SyntaxKind.RequiredKeyword));

    private static bool IsSetByCaller(PropertyDeclarationSyntax property) =>
        property.AccessorList?.Accessors.Any(accessor =>
            accessor.IsKind(SyntaxKind.SetAccessorDeclaration)
            || accessor.IsKind(SyntaxKind.InitAccessorDeclaration)
        ) == true;
}
