namespace Host;

internal static class CrossOriginWrites
{
    private const string SecFetchSiteHeaderName = "Sec-Fetch-Site";

    public static void RejectCrossOriginWrites(this IApplicationBuilder app) =>
        app.Use(
            (context, next) =>
            {
                if (!IsWrite(context.Request.Method) || IsAllowedSite(context.Request.Headers))
                {
                    return next(context);
                }

                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                return Task.CompletedTask;
            }
        );

    private static bool IsWrite(string method) =>
        !HttpMethods.IsGet(method)
        && !HttpMethods.IsHead(method)
        && !HttpMethods.IsOptions(method)
        && !HttpMethods.IsTrace(method)
        && !HttpMethods.IsQuery(method);

    private static bool IsAllowedSite(IHeaderDictionary headers) =>
        !headers.TryGetValue(SecFetchSiteHeaderName, out var site)
        || site.ToString() is "same-origin" or "none";
}
