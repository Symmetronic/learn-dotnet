namespace Analyzers.Tests;

public sealed class NoCommentsAnalyzerTests
{
    [Theory]
    [InlineData("// A line")]
    [InlineData("/* A block */")]
    [InlineData("/// <summary>Documentation</summary>")]
    [InlineData("/** <summary>Documentation</summary> */")]
    public async Task Rejects_comments(string comment)
    {
        var rules = await AnalyzerRunner.ReportedRules<NoCommentsAnalyzer>(
            $"{comment}\npublic class Sample;"
        );

        Assert.Equal(["STD0001"], rules);
    }

    [Fact]
    public async Task Accepts_comment_markers_in_strings()
    {
        var rules = await AnalyzerRunner.ReportedRules<NoCommentsAnalyzer>(
            """public class Sample { public string Url => "https://localhost"; }"""
        );

        Assert.Empty(rules);
    }

    [Fact]
    public async Task Ignores_generated_code()
    {
        var rules = await AnalyzerRunner.ReportedRules<NoCommentsAnalyzer>(
            "// A line\npublic class Sample;",
            path: "Sample.g.cs"
        );

        Assert.Empty(rules);
    }
}
