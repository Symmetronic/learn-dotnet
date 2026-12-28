namespace Analyzers.Tests;

public sealed class NoBlockingAwaitersAnalyzerTests
{
    [Theory]
    [InlineData("Task.CompletedTask.GetAwaiter().GetResult()")]
    [InlineData("Task.FromResult(1).GetAwaiter().GetResult()")]
    [InlineData("Task.CompletedTask.ConfigureAwait(false).GetAwaiter().GetResult()")]
    [InlineData("Task.FromResult(1).ConfigureAwait(false).GetAwaiter().GetResult()")]
    [InlineData("ValueTask.CompletedTask.GetAwaiter().GetResult()")]
    [InlineData("ValueTask.FromResult(1).GetAwaiter().GetResult()")]
    [InlineData("ValueTask.CompletedTask.ConfigureAwait(false).GetAwaiter().GetResult()")]
    [InlineData("ValueTask.FromResult(1).ConfigureAwait(false).GetAwaiter().GetResult()")]
    public async Task Rejects_blocking_on_an_awaiter(string expression) =>
        Assert.Equal(["STD0009"], await ReportedRules(expression));

    [Theory]
    [InlineData("await Task.CompletedTask")]
    [InlineData("await Task.FromResult(1).ConfigureAwait(false)")]
    [InlineData("GetResult()")]
    public async Task Accepts_await_and_unrelated_methods(string expression) =>
        Assert.Empty(await ReportedRules(expression));

    private static Task<IReadOnlyList<string>> ReportedRules(string expression) =>
        AnalyzerRunner.ReportedRules<NoBlockingAwaitersAnalyzer>(
            $$"""
            using System.Threading.Tasks;
            public class Sample
            {
                public async Task Run() { {{expression}}; await Task.Yield(); }
                private static int GetResult() => 0;
            }
            """
        );
}
