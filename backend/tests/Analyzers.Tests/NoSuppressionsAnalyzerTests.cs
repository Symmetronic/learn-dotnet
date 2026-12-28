namespace Analyzers.Tests;

public sealed class NoSuppressionsAnalyzerTests
{
    [Theory]
    [InlineData("#pragma warning disable")]
    [InlineData("#pragma warning disable CA1822")]
    [InlineData("#pragma warning disable STD0003")]
    [InlineData("#nullable disable")]
    [InlineData("#nullable disable warnings")]
    [InlineData("[System.Diagnostics.CodeAnalysis.SuppressMessage(\"Usage\", \"CA1822\")]")]
    [InlineData("[System.Diagnostics.CodeAnalysis.SuppressMessage(\"\", \"STD0003\")]")]
    [InlineData("[assembly: System.Diagnostics.CodeAnalysis.SuppressMessage(\"\", \"STD0003\")]")]
    [InlineData(
        "[System.Diagnostics.CodeAnalysis.UnconditionalSuppressMessage(\"Usage\", \"CA1822\")]"
    )]
    public async Task Rejects_suppressions(string suppression)
    {
        var rules = await AnalyzerRunner.ReportedRules<NoSuppressionsAnalyzer>(
            $"{suppression}\npublic class Sample;"
        );

        Assert.Equal(["STD0003"], rules);
    }

    [Theory]
    [InlineData("#pragma warning restore")]
    [InlineData("#nullable enable")]
    [InlineData("[System.Obsolete]")]
    public async Task Accepts_everything_else(string line)
    {
        var rules = await AnalyzerRunner.ReportedRules<NoSuppressionsAnalyzer>(
            $"{line}\npublic class Sample;"
        );

        Assert.Empty(rules);
    }
}
