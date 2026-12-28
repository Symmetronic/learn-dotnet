using System.Collections.Immutable;
using Microsoft.CodeAnalysis;

namespace Analyzers;

internal static class PublicTypes
{
    public static ImmutableArray<string> NamesIn(Compilation compilation) =>
        [
            .. In(compilation.Assembly.GlobalNamespace)
                .Select(type => type.Name)
                .OrderBy(name => name, StringComparer.Ordinal),
        ];

    public static string Describe(ImmutableArray<string> names) =>
        names.IsEmpty ? "no public type" : string.Join(", ", names);

    private static IEnumerable<INamedTypeSymbol> In(INamespaceOrTypeSymbol container) =>
        container
            .GetMembers()
            .OfType<INamespaceOrTypeSymbol>()
            .SelectMany(member =>
                member switch
                {
                    INamespaceSymbol => In(member),
                    INamedTypeSymbol { DeclaredAccessibility: Accessibility.Public } type => In(
                            type
                        )
                        .Prepend(type),
                    _ => [],
                }
            );
}
