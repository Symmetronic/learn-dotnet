namespace Analyzers.Tests;

public sealed class NoNestedTernariesAnalyzerTests
{
    [Theory]
    [InlineData("a ? 1 : b ? 0 : -1")]
    [InlineData("a ? (b ? 1 : 0) : -1")]
    [InlineData("(a ? b : a) ? 1 : 0")]
    public async Task Rejects_nested_ternaries(string expression) =>
        Assert.Equal(["STD0005"], await ReportedRules(expression));

    [Theory]
    [InlineData("a ? 1 : 0")]
    [InlineData("(a ? 1 : 0) + (b ? 1 : 0)")]
    public async Task Accepts_flat_ternaries(string expression) =>
        Assert.Empty(await ReportedRules(expression));

    private static Task<IReadOnlyList<string>> ReportedRules(string expression) =>
        AnalyzerRunner.ReportedRules<NoNestedTernariesAnalyzer>(
            $$"""public class Sample { public int Run(bool a, bool b) => {{expression}}; }"""
        );
}
