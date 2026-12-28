using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace Adapters;

public static class DatabaseAdapter
{
    public static IServiceCollection AddDatabase(this IServiceCollection services) =>
        services.AddSingleton(provider => new Database(
            new NpgsqlDataSourceBuilder(
                provider.GetRequiredService<IConfiguration>().GetConnectionString("Database")
                    ?? throw new InvalidOperationException("ConnectionStrings:Database is not set.")
            )
                .UseLoggerFactory(provider.GetRequiredService<ILoggerFactory>())
                .Build()
        ));
}
