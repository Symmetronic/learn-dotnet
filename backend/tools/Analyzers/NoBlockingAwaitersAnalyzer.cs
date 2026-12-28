using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;
using Microsoft.CodeAnalysis.Operations;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class NoBlockingAwaitersAnalyzer : CodingStandardsAnalyzer
{
    private static readonly DiagnosticDescriptor _rule = Rule.Create(
        "STD0009",
        "Do not block on an awaiter",
        "Use await instead of GetResult(), so that no thread blocks"
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [_rule];

    protected override void RegisterActions(AnalysisContext context) =>
        context.RegisterOperationAction(ReportBlockingAwaiter, OperationKind.Invocation);

    private static void ReportBlockingAwaiter(OperationAnalysisContext context)
    {
        if (IsAwaiterResult(((IInvocationOperation)context.Operation).TargetMethod))
        {
            context.ReportDiagnostic(
                Diagnostic.Create(_rule, context.Operation.Syntax.GetLocation())
            );
        }
    }

    private static bool IsAwaiterResult(IMethodSymbol method) =>
        string.Equals(method.Name, "GetResult", StringComparison.Ordinal)
        && method.ContainingType.AllInterfaces.Any(type =>
            string.Equals(
                type.ToDisplayString(),
                "System.Runtime.CompilerServices.INotifyCompletion",
                StringComparison.Ordinal
            )
        );
}
