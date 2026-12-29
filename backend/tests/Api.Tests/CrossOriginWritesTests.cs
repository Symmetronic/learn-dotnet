using System.Net;

namespace Api.Tests;

public sealed class CrossOriginWritesTests
{
    private const string UnusedDatabase = "Host=localhost;Port=1;Username=postgres;Password=hidden";

    [Theory]
    [InlineData("POST", "cross-site")]
    [InlineData("PUT", "cross-site")]
    [InlineData("PATCH", "cross-site")]
    [InlineData("DELETE", "cross-site")]
    [InlineData("POST", "same-site")]
    [InlineData("POST", "unknown")]
    [InlineData("POST", "same-origin, cross-site")]
    public async Task Rejects_writes_from_other_origins(string method, string site)
    {
        var (statusCode, mediaType) = await Send(method, site);

        Assert.Equal(HttpStatusCode.Forbidden, statusCode);
        Assert.Equal("application/problem+json", mediaType);
    }

    [Theory]
    [InlineData("POST", "same-origin")]
    [InlineData("POST", "none")]
    [InlineData("POST", null)]
    [InlineData("GET", "cross-site")]
    [InlineData("HEAD", "cross-site")]
    [InlineData("OPTIONS", "cross-site")]
    [InlineData("QUERY", "cross-site")]
    public async Task Lets_all_other_requests_through(string method, string? site)
    {
        var (statusCode, _) = await Send(method, site);

        Assert.Equal(HttpStatusCode.NotFound, statusCode);
    }

    private static async Task<(HttpStatusCode StatusCode, string? MediaType)> Send(
        string method,
        string? site
    )
    {
        await using var factory = new ApiFactory(UnusedDatabase);
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(
            new HttpMethod(method),
            new Uri("/api/unknown", UriKind.Relative)
        );
        if (site is not null)
        {
            Assert.True(request.Headers.TryAddWithoutValidation("Sec-Fetch-Site", site));
        }
        using var response = await client.SendAsync(request, TestContext.Current.CancellationToken);

        return (response.StatusCode, response.Content.Headers.ContentType?.MediaType);
    }
}
