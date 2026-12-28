using System.Collections.Immutable;
using System.Runtime.CompilerServices;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;
using Microsoft.CodeAnalysis.Operations;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class ModuleValidationAnalyzer : CodingStandardsAnalyzer
{
    private static readonly DiagnosticDescriptor _rule = Rule.CreateForCompilation(
        "STD0007",
        "Enable validation in each module",
        "Call AddValidation() in this module: the generator covers only types of the assembly that contains the call, and skips validation silently otherwise"
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [_rule];

    protected override void RegisterActions(AnalysisContext context) =>
        context.RegisterCompilationStartAction(FindAddValidation);

    private static void FindAddValidation(CompilationStartAnalysisContext context)
    {
        if (!ProjectKind.IsModule(context.Options))
        {
            return;
        }
        var callFound = new StrongBox<bool>();
        context.RegisterOperationAction(
            operation =>
            {
                if (IsAddValidation(((IInvocationOperation)operation.Operation).TargetMethod))
                {
                    callFound.Value = true;
                }
            },
            OperationKind.Invocation
        );
        context.RegisterCompilationEndAction(end =>
        {
            if (!callFound.Value)
            {
                end.ReportDiagnostic(Diagnostic.Create(_rule, Location.None));
            }
        });
    }

    private static bool IsAddValidation(IMethodSymbol method) =>
        string.Equals(method.Name, "AddValidation", StringComparison.Ordinal)
        && string.Equals(
            method.ContainingNamespace.ToDisplayString(),
            "Microsoft.Extensions.DependencyInjection",
            StringComparison.Ordinal
        );
}
