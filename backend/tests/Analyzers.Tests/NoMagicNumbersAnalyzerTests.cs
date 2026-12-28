namespace Analyzers.Tests;

public sealed class NoMagicNumbersAnalyzerTests
{
    [Theory]
    [InlineData("public int Value() => 2;")]
    [InlineData("public double Value() => 0.5;")]
    [InlineData("public int Value() => -2;")]
    [InlineData("public int Value(int factor = 3) => factor;")]
    [InlineData("private readonly int _value = 7; public int Value() => _value;")]
    [InlineData("public int Value() { var days = 7; return days; }")]
    [InlineData("public static readonly System.Func<int> Value = () => 7;")]
    public async Task Rejects_unnamed_numbers(string member) =>
        Assert.Equal(["STD0002"], await ReportedRules(member));

    [Theory]
    [InlineData("public int Value() => -1;")]
    [InlineData("public int Value() => 0;")]
    [InlineData("public double Value() => 1.0;")]
    [InlineData("public const int Days = 7;")]
    [InlineData("public static readonly int[] Sizes = new[] { 10, 20 };")]
    [InlineData("public int Value() { const int days = 7; return days; }")]
    [InlineData("public enum Level { Low = 10 }")]
    [InlineData("[System.Obsolete(\"\", UrlFormat = nameof(System)), Size(5)] public int Value;")]
    public async Task Accepts_named_and_self_explanatory_numbers(string member) =>
        Assert.Empty(await ReportedRules(member));

    private static Task<IReadOnlyList<string>> ReportedRules(string member) =>
        AnalyzerRunner.ReportedRules<NoMagicNumbersAnalyzer>(
            $$"""
            public class Sample { {{member}} }
            public class SizeAttribute(int size) : System.Attribute { public int Size => size; }
            """
        );
}
