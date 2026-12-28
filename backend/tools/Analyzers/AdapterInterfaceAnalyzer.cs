using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class AdapterInterfaceAnalyzer : CodingStandardsAnalyzer
{
    private const string ServiceCollection =
        "Microsoft.Extensions.DependencyInjection.IServiceCollection";

    private static readonly DiagnosticDescriptor _typesRule = Rule.CreateForCompilation(
        "STD0013",
        "Expose an adapter through its type and its registration",
        "Make {0} and {0}Adapter the only public types of this adapter and everything else internal, but found: {1}"
    );

    private static readonly DiagnosticDescriptor _registrationRule = Rule.CreateForCompilation(
        "STD0014",
        "Register an adapter with a method named after it",
        "{0}Adapter must offer only Add{0}(IServiceCollection), but found: {1}"
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics =>
        [_typesRule, _registrationRule];

    protected override void RegisterActions(AnalysisContext context) =>
        context.RegisterCompilationAction(ReportInterface);

    private static void ReportInterface(CompilationAnalysisContext context)
    {
        if (!ProjectKind.IsAdapter(context.Options))
        {
            return;
        }
        var adapter = context.Compilation.AssemblyName ?? string.Empty;
        var publicTypes = PublicTypes.NamesIn(context.Compilation);
        if (!publicTypes.SequenceEqual([adapter, $"{adapter}Adapter"], StringComparer.Ordinal))
        {
            context.ReportDiagnostic(
                Diagnostic.Create(
                    _typesRule,
                    Location.None,
                    adapter,
                    PublicTypes.Describe(publicTypes)
                )
            );
        }
        if (FindRegistrationType(context.Compilation, adapter) is { } type)
        {
            ReportRegistration(context, type, adapter);
        }
    }

    private static void ReportRegistration(
        CompilationAnalysisContext context,
        INamedTypeSymbol type,
        string adapter
    )
    {
        var methods = type.GetMembers()
            .OfType<IMethodSymbol>()
            .Where(method =>
                method
                    is {
                        DeclaredAccessibility: Accessibility.Public,
                        MethodKind: MethodKind.Ordinary,
                    }
            )
            .ToImmutableArray();
        if (!methods.IsEmpty && methods.All(method => IsRegistration(method, adapter)))
        {
            return;
        }
        var found = methods.IsEmpty
            ? "no registration method"
            : string.Join(", ", methods.Select(method => method.Name));
        context.ReportDiagnostic(
            Diagnostic.Create(_registrationRule, type.Locations[0], adapter, found)
        );
    }

    private static INamedTypeSymbol? FindRegistrationType(
        Compilation compilation,
        string adapter
    ) =>
        compilation
            .GetSymbolsWithName($"{adapter}Adapter", SymbolFilter.Type)
            .OfType<INamedTypeSymbol>()
            .FirstOrDefault(type => type.DeclaredAccessibility == Accessibility.Public);

    private static bool IsRegistration(IMethodSymbol method, string adapter) =>
        string.Equals(method.Name, $"Add{adapter}", StringComparison.Ordinal)
        && method.Parameters.FirstOrDefault() is { } parameter
        && string.Equals(
            parameter.Type.ToDisplayString(),
            ServiceCollection,
            StringComparison.Ordinal
        );
}
