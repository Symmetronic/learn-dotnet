using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Shopping;

public static class ShoppingModule
{
    public static IServiceCollection AddShopping(this IServiceCollection services) =>
        services.AddValidation();

    public static void MapShopping(this IEndpointRouteBuilder endpoints) =>
        ArgumentNullException.ThrowIfNull(endpoints);
}
