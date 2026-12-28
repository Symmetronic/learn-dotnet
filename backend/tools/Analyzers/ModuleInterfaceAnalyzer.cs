using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class ModuleInterfaceAnalyzer : CodingStandardsAnalyzer
{
    private const string DbContext = "Microsoft.EntityFrameworkCore.DbContext";

    private static readonly DiagnosticDescriptor _registrationRule = Rule.CreateForCompilation(
        "STD0006",
        "Register a module through a public type named after it",
        "Declare the public type {0} with the registration of this module, because the host cannot add the module without it, but found: {1}"
    );

    private static readonly DiagnosticDescriptor _dataRule = Rule.CreateForCompilation(
        "STD0015",
        "Keep the DbContext of a module internal",
        "Make {0} internal: a visible DbContext lets other modules read and change the data of this module without going through its interface"
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics =>
        [_registrationRule, _dataRule];

    protected override void RegisterActions(AnalysisContext context) =>
        context.RegisterCompilationAction(ReportInterface);

    private static void ReportInterface(CompilationAnalysisContext context)
    {
        if (!ProjectKind.IsModule(context.Options))
        {
            return;
        }
        var visibleTypes = VisibleTypesIn(context.Compilation.Assembly.GlobalNamespace)
            .ToImmutableArray();
        ReportMissingRegistration(context, visibleTypes);
        foreach (var type in visibleTypes.Where(InheritsFromDbContext))
        {
            context.ReportDiagnostic(
                Diagnostic.Create(_dataRule, type.Locations[0], type.ToDisplayString())
            );
        }
    }

    private static void ReportMissingRegistration(
        CompilationAnalysisContext context,
        ImmutableArray<INamedTypeSymbol> visibleTypes
    )
    {
        var expectedType = $"{context.Compilation.AssemblyName}Module";
        ImmutableArray<string> topLevelTypes =
        [
            .. visibleTypes
                .Where(type => type.ContainingType is null)
                .Select(type => type.Name)
                .OrderBy(name => name, StringComparer.Ordinal),
        ];
        if (topLevelTypes.Contains(expectedType, StringComparer.Ordinal))
        {
            return;
        }
        context.ReportDiagnostic(
            Diagnostic.Create(
                _registrationRule,
                Location.None,
                expectedType,
                PublicTypes.Describe(topLevelTypes)
            )
        );
    }

    private static IEnumerable<INamedTypeSymbol> VisibleTypesIn(INamespaceOrTypeSymbol container) =>
        container
            .GetMembers()
            .OfType<INamespaceOrTypeSymbol>()
            .SelectMany(member =>
                member switch
                {
                    INamespaceSymbol => VisibleTypesIn(member),
                    INamedTypeSymbol type when IsVisibleOutside(type) => VisibleTypesIn(type)
                        .Prepend(type),
                    _ => [],
                }
            );

    private static bool IsVisibleOutside(INamedTypeSymbol type) =>
        type.DeclaredAccessibility
            is Accessibility.Public
                or Accessibility.Protected
                or Accessibility.ProtectedOrInternal;

    private static bool InheritsFromDbContext(INamedTypeSymbol type)
    {
        for (var baseType = type.BaseType; baseType is not null; baseType = baseType.BaseType)
        {
            if (string.Equals(baseType.ToDisplayString(), DbContext, StringComparison.Ordinal))
            {
                return true;
            }
        }
        return false;
    }
}
