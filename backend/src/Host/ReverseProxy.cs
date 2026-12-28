using System.Net;
using Microsoft.AspNetCore.HttpOverrides;

namespace Host;

internal static class ReverseProxy
{
    public static void TrustReverseProxy(
        this IServiceCollection services,
        IConfiguration configuration
    )
    {
        if (configuration["ReverseProxy:Address"] is not { } address)
        {
            return;
        }
        _ = services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders =
                ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
            options.KnownProxies.Add(IPAddress.Parse(address));
        });
    }
}
