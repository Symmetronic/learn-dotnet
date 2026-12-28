using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Households;

public static class HouseholdsModule
{
    public static IServiceCollection AddHouseholds(this IServiceCollection services) =>
        services.AddValidation();

    public static void MapHouseholds(this IEndpointRouteBuilder endpoints) =>
        ArgumentNullException.ThrowIfNull(endpoints);
}
