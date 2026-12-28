using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Text;

namespace Analyzers.Tests;

public sealed class NoBannedSymbolsAnalyzerTests
{
    private const string BannedSymbols = """
        T:Banned;Use Allowed.
        P:Sample.Property;Use Allowed.
        F:Sample.Field;Use Allowed.
        E:Sample.Event;Use Allowed.
        M:Sample.Method;Use Allowed.
        M:Sample.Virtual;Use Allowed.
        M:Sample.Generic``1(``0);Use Allowed.
        M:Extensions.Extend(Sample);Use Allowed.
        M:Constructed.#ctor(System.Int32);Use Allowed.
        """;

    private const string Declarations = """
        public class Banned
        {
            public static int Value => 1;
            public static int Compute() => 1;
        }
        public class BannedAttribute : System.Attribute;
        public class Sample
        {
            public int Field = 1;
            public int Property => 1;
            public event System.Action Event { add { } remove { } }
            public int Method() => 1;
            public int Method(int value) => value;
            public virtual int Virtual() => 1;
            public T Generic<T>(T value) => value;
        }
        public class Derived : Sample { public override int Virtual() => 2; }
        public class Constructed
        {
            public Constructed() { }
            public Constructed(int value) { }
        }
        public static class Extensions { public static int Extend(this Sample sample) => 1; }

        """;

    [Theory]
    [InlineData("_ = sample.Property;")]
    [InlineData("_ = sample.Field;")]
    [InlineData("sample.Event += () => { };")]
    [InlineData("sample.Method();")]
    [InlineData("System.Func<int> method = sample.Method;")]
    [InlineData("sample.Generic(1);")]
    [InlineData("sample.Extend();")]
    [InlineData("Extensions.Extend(sample);")]
    [InlineData("new Derived().Virtual();")]
    [InlineData("_ = new Constructed(1);")]
    [InlineData("Constructed value = new(1);")]
    public async Task Rejects_banned_members(string statement) =>
        Assert.Equal(["STD0010"], await ReportedRules(statement));

    [Theory]
    [InlineData("_ = Banned.Value;")]
    [InlineData("Banned.Compute();")]
    [InlineData("_ = new Banned();")]
    [InlineData("_ = typeof(Banned);")]
    [InlineData("_ = nameof(Banned);")]
    [InlineData("_ = new System.Collections.Generic.List<Banned>();")]
    [InlineData("Banned? value = null;")]
    public async Task Rejects_every_use_of_a_banned_type(string statement) =>
        Assert.Equal(["STD0010"], await ReportedRules(statement));

    [Fact]
    public async Task Rejects_static_imports_of_a_banned_type_and_their_use() =>
        Assert.Equal(
            ["STD0010", "STD0010"],
            await ReportedRules("Compute();", "using static Banned;")
        );

    [Theory]
    [InlineData("sample.Method(1);")]
    [InlineData("_ = new Constructed();")]
    public async Task Accepts_other_symbols(string statement) =>
        Assert.Empty(await ReportedRules(statement));

    private static Task<IReadOnlyList<string>> ReportedRules(
        string statement,
        string directives = ""
    ) =>
        AnalyzerRunner.ReportedRules<NoBannedSymbolsAnalyzer>(
            $$"""
            {{directives}}
            {{Declarations}}
            public class Caller { public void Run(Sample sample) { {{statement}} } }
            """,
            additionalFiles: new BannedSymbolsFile()
        );

    private sealed class BannedSymbolsFile : AdditionalText
    {
        public override string Path => "/backend/BannedSymbols.txt";

        public override SourceText GetText(CancellationToken cancellationToken = default) =>
            SourceText.From(BannedSymbols);
    }
}
