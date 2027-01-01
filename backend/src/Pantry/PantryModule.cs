using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Pantry;

public static class PantryModule
{
    public static IServiceCollection AddPantry(this IServiceCollection services)
    {
        services
            .AddOptions<PantryOptions>()
            .BindConfiguration(nameof(Pantry))
            .ValidateDataAnnotations()
            .ValidateOnStart();
        return services
            .AddValidation()
            .AddDbContext<PantryDbContext>(
                (provider, options) =>
                    options
                        .UseNpgsql(
                            provider
                                .GetRequiredService<IConfiguration>()
                                .GetConnectionString("Database"),
                            postgres => postgres.MigrationsHistoryTable("migrations", "pantry")
                        )
                        .UseSnakeCaseNamingConvention()
            )
            .AddScoped<DbContext>(provider => provider.GetRequiredService<PantryDbContext>());
    }

    public static void MapPantry(this IEndpointRouteBuilder endpoints) =>
        ArgumentNullException.ThrowIfNull(endpoints);
}
