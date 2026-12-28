using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Diagnostics;
using Microsoft.CodeAnalysis.Operations;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class NoBannedSymbolsAnalyzer : CodingStandardsAnalyzer
{
    private const string BannedSymbolsFile = "BannedSymbols.txt";

    private const char Separator = ';';

    private static readonly DiagnosticDescriptor _rule = Rule.Create(
        "STD0010",
        "Do not use banned symbols",
        "{0} is banned: {1}"
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [_rule];

    protected override void RegisterActions(AnalysisContext context) =>
        context.RegisterCompilationStartAction(start =>
        {
            var reasons = ReadReasons(start.Options, start.CancellationToken);
            start.RegisterOperationAction(
                operation => ReportMember(operation, reasons),
                OperationKind.Invocation,
                OperationKind.MethodReference,
                OperationKind.ObjectCreation,
                OperationKind.PropertyReference,
                OperationKind.FieldReference,
                OperationKind.EventReference
            );
            start.RegisterSyntaxNodeAction(
                node => ReportType(node, reasons),
                SyntaxKind.IdentifierName,
                SyntaxKind.GenericName
            );
        });

    private static ImmutableDictionary<string, string> ReadReasons(
        AnalyzerOptions options,
        CancellationToken cancellationToken
    ) =>
        options
            .AdditionalFiles.Where(file =>
                string.Equals(
                    Path.GetFileName(file.Path),
                    BannedSymbolsFile,
                    StringComparison.Ordinal
                )
            )
            .SelectMany(file =>
                file.GetText(cancellationToken)?.Lines.Select(line => line.ToString()) ?? []
            )
            .Where(line => line.Contains(Separator))
            .ToImmutableDictionary(
                line => line.Substring(0, line.IndexOf(Separator)),
                line => line.Substring(line.IndexOf(Separator) + 1),
                StringComparer.Ordinal
            );

    private static void ReportMember(
        OperationAnalysisContext context,
        ImmutableDictionary<string, string> reasons
    )
    {
        if (FindBannedSymbol(ReferencedMember(context.Operation), reasons) is { } banned)
        {
            context.ReportDiagnostic(
                CreateDiagnostic(context.Operation.Syntax.GetLocation(), banned, reasons)
            );
        }
    }

    private static ISymbol? ReferencedMember(IOperation operation) =>
        operation switch
        {
            IInvocationOperation invocation => invocation.TargetMethod,
            IObjectCreationOperation creation => creation.Constructor,
            IMemberReferenceOperation reference => reference.Member,
            _ => null,
        };

    private static void ReportType(
        SyntaxNodeAnalysisContext context,
        ImmutableDictionary<string, string> reasons
    )
    {
        if (context.Node.Parent is MemberAccessExpressionSyntax or ObjectCreationExpressionSyntax)
        {
            return;
        }
        var symbol = context
            .SemanticModel.GetSymbolInfo(context.Node, context.CancellationToken)
            .Symbol;
        var type = symbol switch
        {
            INamedTypeSymbol namedType => namedType,
            IMethodSymbol { MethodKind: MethodKind.Constructor } constructor =>
                constructor.ContainingType,
            _ => null,
        };
        if (FindBannedSymbol(type, reasons) is { } banned)
        {
            context.ReportDiagnostic(CreateDiagnostic(context.Node.GetLocation(), banned, reasons));
        }
    }

    private static ISymbol? FindBannedSymbol(
        ISymbol? symbol,
        ImmutableDictionary<string, string> reasons
    )
    {
        for (var current = symbol; current is not null; current = current.ContainingType)
        {
            if (WithOverriddenMembers(current).FirstOrDefault(IsBanned) is { } banned)
            {
                return banned;
            }
        }
        return null;

        bool IsBanned(ISymbol candidate) => reasons.ContainsKey(DocumentationId(candidate));
    }

    private static IEnumerable<ISymbol> WithOverriddenMembers(ISymbol symbol)
    {
        for (var current = symbol; current is not null; current = OverriddenMember(current))
        {
            yield return current;
        }
    }

    private static ISymbol? OverriddenMember(ISymbol symbol) =>
        symbol switch
        {
            IMethodSymbol method => method.OverriddenMethod,
            IPropertySymbol property => property.OverriddenProperty,
            IEventSymbol @event => @event.OverriddenEvent,
            _ => null,
        };

    private static string DocumentationId(ISymbol symbol) =>
        symbol.OriginalDefinition.GetDocumentationCommentId() ?? string.Empty;

    private static Diagnostic CreateDiagnostic(
        Location location,
        ISymbol banned,
        ImmutableDictionary<string, string> reasons
    ) =>
        Diagnostic.Create(
            _rule,
            location,
            banned.ToDisplayString(),
            reasons[DocumentationId(banned)]
        );
}
