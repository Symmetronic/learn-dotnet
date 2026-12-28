using System.Text.Json.Serialization;
using Adapters;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;

namespace Health;

internal static class GetHealth
{
    public static void MapGetHealth(this IEndpointRouteBuilder endpoints) =>
        endpoints
            .MapGet("/api/health", Handle)
            .WithName("GetHealth")
            .Produces<HealthResponse>(StatusCodes.Status503ServiceUnavailable);

    private static async Task<Results<Ok<HealthResponse>, JsonHttpResult<HealthResponse>>> Handle(
        Database database,
        CancellationToken cancellationToken
    ) =>
        await database.IsReachable(cancellationToken)
            ? TypedResults.Ok(new HealthResponse { Status = HealthStatus.Healthy })
            : TypedResults.Json(
                new HealthResponse { Status = HealthStatus.Unhealthy },
                statusCode: StatusCodes.Status503ServiceUnavailable
            );
}

internal sealed record HealthResponse
{
    public required HealthStatus Status { get; init; }
}

[JsonConverter(typeof(JsonStringEnumConverter<HealthStatus>))]
internal enum HealthStatus
{
    [JsonStringEnumMemberName("healthy")]
    Healthy,

    [JsonStringEnumMemberName("unhealthy")]
    Unhealthy,
}
