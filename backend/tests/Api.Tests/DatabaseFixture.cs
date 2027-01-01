using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace Api.Tests;

internal sealed class DatabaseFixture : IAsyncLifetime
{
    private const string ServerVariable = "ConnectionStrings__Database";

    private readonly string _name = $"test_{Guid.NewGuid():N}";

    private readonly string _serverConnectionString = Environment.GetEnvironmentVariable(
        ServerVariable
    ) ?? throw new InvalidOperationException($"{ServerVariable} is not set.");

    public string ConnectionString =>
        new NpgsqlConnectionStringBuilder(_serverConnectionString)
        {
            Database = _name,
        }.ConnectionString;

    public async ValueTask InitializeAsync()
    {
        await ExecuteOnServer($"CREATE DATABASE {_name}");
        await Migrate();
    }

    public async ValueTask DisposeAsync() =>
        await ExecuteOnServer($"DROP DATABASE {_name} WITH (FORCE)");

    private async Task Migrate()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        await using var factory = new ApiFactory(ConnectionString);
        await using var scope = factory.Services.CreateAsyncScope();
        foreach (var context in scope.ServiceProvider.GetServices<DbContext>())
        {
            await context.Database.MigrateAsync(cancellationToken);
        }
    }

    private async Task ExecuteOnServer(string sql)
    {
        await using var server = NpgsqlDataSource.Create(_serverConnectionString);
        await using var command = server.CreateCommand(sql);
        _ = await command.ExecuteNonQueryAsync();
    }
}
