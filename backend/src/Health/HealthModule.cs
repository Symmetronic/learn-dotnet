using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Health;

public static class HealthModule
{
    public static IServiceCollection AddHealth(this IServiceCollection services) =>
        services.AddValidation();

    public static void MapHealth(this IEndpointRouteBuilder endpoints) =>
        endpoints.MapGroup(string.Empty).WithTags(nameof(Health)).MapGetHealth();
}
