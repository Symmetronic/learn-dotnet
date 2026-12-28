namespace Analyzers.Tests;

public sealed class RequestAnalyzerTests
{
    [Theory]
    [InlineData("public record CreateOrderRequest(string Name);")]
    [InlineData("public class CreateOrderRequest { public required string Name { get; init; } }")]
    [InlineData("public struct CreateOrderRequest { public required string Name { get; init; } }")]
    [InlineData("public record CreateOrderRequest { public string? Name { get; init; } }")]
    [InlineData("public record CreateOrderRequest { public int Count { get; set; } }")]
    [InlineData("public record struct CreateOrderRequest(string Name);")]
    [InlineData("public class Slice { public record CreateOrderRequest(string Name); }")]
    public async Task Rejects_other_forms_of_requests(string source) =>
        Assert.Equal(["STD0012"], await AnalyzerRunner.ReportedRules<RequestAnalyzer>(source));

    [Theory]
    [InlineData("public record CreateOrderRequest { public required string Name { get; init; } }")]
    [InlineData("public record CreateOrderRequest { public required string? Name { get; init; } }")]
    [InlineData(
        "public record CreateOrderRequest { public required int Count { get; init; } public int Double => Count + Count; }"
    )]
    [InlineData("public record CreateOrderRequest;")]
    [InlineData("public record Order(string Name);")]
    public async Task Accepts_records_with_required_properties_and_other_types(string source) =>
        Assert.Empty(await AnalyzerRunner.ReportedRules<RequestAnalyzer>(source));
}
