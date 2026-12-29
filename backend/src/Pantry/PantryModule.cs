using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Pantry;

public static class PantryModule
{
    public static IServiceCollection AddPantry(this IServiceCollection services)
    {
        _ = services
            .AddOptions<PantryOptions>()
            .BindConfiguration(nameof(Pantry))
            .ValidateDataAnnotations()
            .ValidateOnStart();
        return services.AddValidation();
    }

    public static void MapPantry(this IEndpointRouteBuilder endpoints) =>
        ArgumentNullException.ThrowIfNull(endpoints);
}
