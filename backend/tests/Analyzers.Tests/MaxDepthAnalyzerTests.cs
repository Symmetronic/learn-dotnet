namespace Analyzers.Tests;

public sealed class MaxDepthAnalyzerTests
{
    [Theory]
    [InlineData("if (on) { if (on) { if (on) { if (on) { } } } }")]
    [InlineData("while (on) { foreach (var a in \"\") { try { lock (this) { } } finally { } } }")]
    [InlineData("for (;;) { do { switch (on) { default: if (on) { } break; } } while (on); }")]
    public async Task Rejects_four_levels(string body) =>
        Assert.Equal(["STD0004"], await ReportedRules(body));

    [Theory]
    [InlineData("if (on) { if (on) { if (on) { } } }")]
    [InlineData("if (on) { } else if (!on) { } else if (on) { } else if (!on) { }")]
    [InlineData("if (on) { if (on) { if (on) { void Local() { if (on) { } } Local(); } } }")]
    [InlineData(
        "if (on) { if (on) { if (on) { System.Action act = () => { if (on) { } }; act(); } } }"
    )]
    public async Task Accepts_three_levels_per_function(string body) =>
        Assert.Empty(await ReportedRules(body));

    private static Task<IReadOnlyList<string>> ReportedRules(string body) =>
        AnalyzerRunner.ReportedRules<MaxDepthAnalyzer>(
            $$"""public class Sample { public void Run(bool on) { {{body}} } }"""
        );
}
