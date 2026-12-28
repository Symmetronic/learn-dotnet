namespace Analyzers.Tests;

public sealed class NoNullForgivingAnalyzerTests
{
    [Theory]
    [InlineData("text!.Length")]
    [InlineData("text!.ToString().Length")]
    [InlineData("((string)null!).Length")]
    [InlineData("((string)default!).Length")]
    public async Task Rejects_the_null_forgiving_operator(string expression) =>
        Assert.Equal(["STD0008"], await ReportedRules(expression));

    [Theory]
    [InlineData("text?.Length ?? 0")]
    [InlineData("text != null ? 1 : 0")]
    [InlineData("!(text is null) ? 1 : 0")]
    public async Task Accepts_explicit_null_handling(string expression) =>
        Assert.Empty(await ReportedRules(expression));

    private static Task<IReadOnlyList<string>> ReportedRules(string expression) =>
        AnalyzerRunner.ReportedRules<NoNullForgivingAnalyzer>(
            $$"""public class Sample { public int Run(string? text) => {{expression}}; }"""
        );
}
