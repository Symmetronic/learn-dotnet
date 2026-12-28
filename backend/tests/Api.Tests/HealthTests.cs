using System.Net;

namespace Api.Tests;

public sealed class HealthTests : IClassFixture<DatabaseFixture>
{
    private const string UnusedPort = "Host=localhost;Port=1;Username=postgres;Password=hidden";

    private const string UnknownHost = "Host=unknown.invalid;Username=postgres;Password=hidden";

    [Fact]
    public async Task Reports_healthy_when_the_database_is_reachable()
    {
        var database = await TestContext.Current.GetFixture<DatabaseFixture>();
        Assert.NotNull(database);

        var (statusCode, body) = await GetHealth(database.ConnectionString);

        Assert.Equal(HttpStatusCode.OK, statusCode);
        Assert.Equal("""{"status":"healthy"}""", body);
    }

    [Theory]
    [InlineData(UnusedPort)]
    [InlineData(UnknownHost)]
    public async Task Reports_only_the_status_when_the_database_is_unreachable(
        string connectionString
    )
    {
        var (statusCode, body) = await GetHealth(connectionString);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, statusCode);
        Assert.Equal("""{"status":"unhealthy"}""", body);
    }

    private static async Task<(HttpStatusCode StatusCode, string Body)> GetHealth(
        string connectionString
    )
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        await using var factory = new ApiFactory(connectionString);
        using var client = factory.CreateClient();
        using var response = await client.GetAsync(
            new Uri("/api/health", UriKind.Relative),
            cancellationToken
        );

        return (response.StatusCode, await response.Content.ReadAsStringAsync(cancellationToken));
    }
}
