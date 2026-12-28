using System.Text.Json.Serialization;
using Adapters;
using Health;
using Host;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

builder.Services.TrustReverseProxy(builder.Configuration);
builder.Services.AddProblemDetails();
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.NumberHandling = JsonNumberHandling.Strict
);
builder.Services.AddOpenApi(options =>
{
    options.OpenApiVersion = OpenApiSpecVersion.OpenApi3_1;
    options.CreateSchemaReferenceId = new OpenApiSchemaNames().CreateUniqueName;
});
builder.Services.AddDatabase();
builder.Services.AddHealth();

var app = builder.Build();

app.UseForwardedHeaders();
app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    _ = app.MapOpenApi();
}

app.MapHealth();

await app.RunAsync();
