using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Pantry;

public static class PantryModule
{
    public static IServiceCollection AddPantry(this IServiceCollection services) =>
        services.AddValidation();

    public static void MapPantry(this IEndpointRouteBuilder endpoints) =>
        ArgumentNullException.ThrowIfNull(endpoints);
}
