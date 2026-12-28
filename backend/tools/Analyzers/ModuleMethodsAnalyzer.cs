using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class ModuleMethodsAnalyzer : CodingStandardsAnalyzer
{
    private const string ServiceCollection =
        "Microsoft.Extensions.DependencyInjection.IServiceCollection";

    private const string EndpointRouteBuilder =
        "Microsoft.AspNetCore.Routing.IEndpointRouteBuilder";

    private static readonly DiagnosticDescriptor _rule = Rule.CreateForCompilation(
        "STD0011",
        "Name the registration methods of a module after the module",
        "{0} must offer Add{1}(IServiceCollection), and Map{1}(IEndpointRouteBuilder) if it has endpoints, but found: {2}"
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [_rule];

    protected override void RegisterActions(AnalysisContext context) =>
        context.RegisterCompilationAction(ReportMethods);

    private static void ReportMethods(CompilationAnalysisContext context)
    {
        var module = context.Compilation.AssemblyName;
        if (
            !ProjectKind.IsModule(context.Options)
            || FindModuleType(context.Compilation) is not { } type
        )
        {
            return;
        }
        var addMethods = MethodsFor(type, ServiceCollection);
        var mapMethods = MethodsFor(type, EndpointRouteBuilder);
        if (
            !addMethods.IsEmpty
            && addMethods.All(name => IsNamed(name, $"Add{module}"))
            && mapMethods.All(name => IsNamed(name, $"Map{module}"))
        )
        {
            return;
        }
        var methods = addMethods.AddRange(mapMethods);
        context.ReportDiagnostic(
            Diagnostic.Create(
                _rule,
                type.Locations[0],
                type.Name,
                module,
                methods.IsEmpty ? "no registration method" : string.Join(", ", methods)
            )
        );
    }

    private static INamedTypeSymbol? FindModuleType(Compilation compilation) =>
        compilation
            .GetSymbolsWithName($"{compilation.AssemblyName}Module", SymbolFilter.Type)
            .OfType<INamedTypeSymbol>()
            .FirstOrDefault(type => type.DeclaredAccessibility == Accessibility.Public);

    private static ImmutableArray<string> MethodsFor(INamedTypeSymbol type, string receiver) =>
        [
            .. type.GetMembers()
                .OfType<IMethodSymbol>()
                .Where(method =>
                    method.DeclaredAccessibility == Accessibility.Public
                    && method.Parameters.FirstOrDefault() is { } parameter
                    && IsNamed(parameter.Type.ToDisplayString(), receiver)
                )
                .Select(method => method.Name),
        ];

    private static bool IsNamed(string name, string expected) =>
        string.Equals(name, expected, StringComparison.Ordinal);
}
